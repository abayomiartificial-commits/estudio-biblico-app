import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const TARGET_TOTAL_VERSES = 2000;

async function ingest() {
    console.log('Loading JSON...');
    const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

    // Get current counts
    const { count: currentCount } = await supabase.from('bible_verses').select('*', { count: 'exact', head: true });
    console.log(`Current verses in DB: ${currentCount}`);

    if (currentCount >= TARGET_TOTAL_VERSES) {
        console.log('Target already reached or exceeded. Skipping ingestion.');
        return;
    }

    const versesToIngest = TARGET_TOTAL_VERSES - currentCount;
    console.log(`Targeting ${versesToIngest} more verses...`);

    // Get book UUIDs
    const { data: dbBooks } = await supabase.from('bible_books').select('id, name').order('order_index');
    const bookMap = new Map(dbBooks.map(b => [b.name.toUpperCase(), b.id]));

    let currentBookId = null;
    let currentChapterId = null;
    let chapterCache = new Map(); // bookId:chapterNumber -> chapterId
    let totalAddedThisRun = 0;

    console.log(`Processing pages...`);

    for (const page of data.pages) {
        if (page.page < 5) continue; // Skip cover/intro
        if (totalAddedThisRun >= versesToIngest) break;

        let content = page.content;

        // Attempt to identify current book from page header/footer
        const headerMatch = content.match(/(\d+)\s+([A-ZÁÉÍÓÚÑ123 ]+)\s+(\d+):/);
        if (headerMatch) {
            const bookName = headerMatch[2].trim().replace(/\s+/g, ' ');
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId) {
                currentBookId = bookId;
            }
        }

        if (!currentBookId) continue;

        // Split content into lines and try to find verses
        // Verses usually start with a number followed by space at start of line or after a newline
        const lines = content.split('\n');

        for (let line of lines) {
            if (totalAddedThisRun >= versesToIngest) break;

            // Check for chapter markers like "CAPÍTULO 1"
            const capMatch = line.match(/^CAPÍTULO\s+(\d+)/i);
            if (capMatch) {
                const chapterNum = parseInt(capMatch[1]);
                const cacheKey = `${currentBookId}:${chapterNum}`;

                if (!chapterCache.has(cacheKey)) {
                    const { data: newChapter, error: capError } = await supabase
                        .from('bible_chapters')
                        .upsert({ book_id: currentBookId, chapter_number: chapterNum }, { onConflict: 'book_id, chapter_number' })
                        .select()
                        .single();
                    if (newChapter) {
                        chapterCache.set(cacheKey, newChapter.id);
                    } else if (capError) {
                        // Already exists?
                        const { data: existing } = await supabase
                            .from('bible_chapters')
                            .select('id')
                            .eq('book_id', currentBookId)
                            .eq('chapter_number', chapterNum)
                            .single();
                        if (existing) chapterCache.set(cacheKey, existing.id);
                    }
                }
                currentChapterId = chapterCache.get(cacheKey);
                continue;
            }

            // Check for verse: starts with number
            const verseMatch = line.match(/^(\d+)\s+(.+)/);
            if (verseMatch && currentChapterId) {
                const verseNum = parseInt(verseMatch[1]);
                let verseText = verseMatch[2]
                    .replace(/\w\s+GEE.*/g, '') // Remove GEE references
                    .replace(/\s+/g, ' ')
                    .trim();

                if (verseText.length < 5) continue;

                const { data: existingVerse } = await supabase
                    .from('bible_verses')
                    .select('id')
                    .eq('chapter_id', currentChapterId)
                    .eq('verse_number', verseNum)
                    .maybeSingle();

                if (!existingVerse) {
                    const { error: insertError } = await supabase.from('bible_verses').insert({
                        chapter_id: currentChapterId,
                        verse_number: verseNum,
                        verse_text: verseText
                    });

                    if (!insertError) {
                        totalAddedThisRun++;
                        if (totalAddedThisRun % 100 === 0) {
                            console.log(`Added ${totalAddedThisRun} verses...`);
                        }
                    }
                }
            }
        }
    }

    console.log(`Ingestion complete! Added ${totalAddedThisRun} verses.`);
}

ingest().catch(console.error);
