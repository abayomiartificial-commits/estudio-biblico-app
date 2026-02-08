import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const BIBLE_BOOKS = [
    "Génesis", "Éxodo", "Levítico", "Números", "Deuteronomio", "Josué", "Jueces", "Rut",
    "1 Samuel", "2 Samuel", "1 Reyes", "2 Reyes", "1 Crónicas", "2 Crónicas", "Esdras",
    "Nehemías", "Ester", "Job", "Salmos", "Proverbios", "Eclesiastés", "Cantares",
    "Isaías", "Jeremías", "Lamentaciones", "Ezequiel", "Daniel", "Oseas", "Joel", "Amós",
    "Abdías", "Jonás", "Miqueas", "Nahúm", "Habacuc", "Sofonías", "Hageo", "Zacarías",
    "Malaquías", "Mateo", "Marcos", "Lucas", "Juan", "Hechos", "Romanos", "1 Corintios",
    "2 Corintios", "Gálatas", "Efesios", "Filipenses", "Colosenses", "1 Tesalonicenses",
    "2 Tesalonicenses", "1 Timoteo", "2 Timoteo", "Tito", "Filemón", "Hebreos",
    "Santiago", "1 Pedro", "2 Pedro", "1 Juan", "2 Juan", "3 Juan", "Judas", "Apocalipsis"
];

async function ingest() {
    console.log('Loading JSON...');
    const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

    // Get book UUIDs
    const { data: dbBooks } = await supabase.from('bible_books').select('id, name').order('order_index');
    const bookMap = new Map(dbBooks.map(b => [b.name.toUpperCase(), b.id]));

    let currentBookId = null;
    let currentChapterId = null;
    let chapterCache = new Map(); // bookId:chapterNumber -> chapterId

    console.log(`Processing ${data.pages.length} pages...`);

    for (const page of data.pages) {
        if (page.page < 5) continue; // Skip cover/intro

        let content = page.content;

        // Attempt to identify current book from page header/footer
        const headerMatch = content.match(/(\d+)\s+([A-ZÁÉÍÓÚÑ123 ]+)\s+(\d+):/);
        if (headerMatch) {
            const bookName = headerMatch[2].trim();
            const bookId = bookMap.get(bookName);
            if (bookId) {
                currentBookId = bookId;
            }
        }

        if (!currentBookId) continue;

        // Split content into verses
        const verseParts = content.split(/\n(?=\d+\s+)/);

        for (const part of verseParts) {
            const verseMatch = part.match(/^(\d+)\s+(.+)/s);
            if (!verseMatch) continue;

            const verseNum = parseInt(verseMatch[1]);
            let verseText = verseMatch[2]
                .replace(/\d+\s+\w\s+GEE.*/g, '') // Remove GEE references
                .replace(/\n/g, ' ') // Clean newlines
                .replace(/\s+/g, ' ') // Clean multiple spaces
                .replace(/([a-zñáéíóú])-\s+([a-zñáéíóú])/gi, '$1$2') // Fix hyphenated words at line breaks
                .trim();

            if (verseText.includes('GEE') && verseText.length < 50) continue;

            const chapterMatch = content.match(/([A-ZÁÉÍÓÚÑ123 ]+)\s+(\d+):/);
            if (chapterMatch) {
                const chapterNum = parseInt(chapterMatch[2]);
                const cacheKey = `${currentBookId}:${chapterNum}`;

                if (!chapterCache.has(cacheKey)) {
                    console.log(`Creating/Checking Chapter ${chapterNum} for ${chapterMatch[1]}`);
                    const { data: newChapter } = await supabase
                        .from('bible_chapters')
                        .upsert({ book_id: currentBookId, chapter_number: chapterNum }, { onConflict: 'book_id, chapter_number' })
                        .select()
                        .single();
                    if (newChapter) chapterCache.set(cacheKey, newChapter.id);
                }
                currentChapterId = chapterCache.get(cacheKey);
            }

            if (currentChapterId && verseText.length > 5) {
                // Simple log to show progress
                if (verseNum === 1) console.log(`Ingesting ${headerMatch ? headerMatch[2] : 'Book'} Chapter ${currentChapterId.substring(0, 4)}...`);

                await supabase.from('bible_verses').upsert({
                    chapter_id: currentChapterId,
                    verse_number: verseNum,
                    verse_text: verseText
                }, { onConflict: 'chapter_id, verse_number' });
            }
        }
    }

    console.log('Ingestion complete!');
}

ingest().catch(console.error);
