import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const TARGET_TOTAL_VERSES = 3000;

async function ingest() {
    console.log('Loading JSON...');
    const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

    console.log('Cleaning existing verses (be patient)...');
    // Using a more robust way to delete all rows
    const { error: delErr } = await supabase.from('bible_verses').delete().neq('chapter_id', '00000000-0000-0000-0000-000000000000');
    if (delErr) console.log('Delete error (might be timeout, continuing with upsert):', delErr.message);

    const { data: dbBooks } = await supabase.from('bible_books').select('id, name').order('order_index');
    const bookMap = new Map(dbBooks.map(b => [b.name.toUpperCase(), b.id]));

    let currentBookId = null;
    let currentChapterId = null;
    let currentChapterNum = 0;

    let verseBuffer = { num: 0, text: '' };
    let totalAdded = 0;
    let chapterCache = new Map();

    async function flushVerse() {
        if (verseBuffer.num > 0 && currentChapterId && verseBuffer.text.trim().length > 0) {
            // Aggressive cleaning
            let cleanText = verseBuffer.text
                .replace(/-\s+/g, '') // Remove word-split hyphens "her- mosas" -> "hermosas"
                .replace(/\s+/g, ' ') // Collapse multiple spaces
                .replace(/\b[a-z]\s+/g, '') // Remove footnote letters like "a ", "b ", etc.
                .replace(/\b[a-z]\b/g, '') // Remove single letters remaining
                .replace(/\w\s+GEE.*/g, '') // Remove GEE references
                .trim();

            if (cleanText.length > 2) {
                const { error: upsertError } = await supabase.from('bible_verses').upsert({
                    chapter_id: currentChapterId,
                    verse_number: verseBuffer.num,
                    verse_text: cleanText
                }, { onConflict: 'chapter_id, verse_number' });

                if (!upsertError) {
                    totalAdded++;
                    if (totalAdded % 100 === 0) console.log(`Processed ${totalAdded} verses...`);
                }
            }
        }
        verseBuffer = { num: 0, text: '' };
    }

    console.log('Processing pages...');
    for (const page of data.pages) {
        if (page.page < 5) continue;
        if (totalAdded >= TARGET_TOTAL_VERSES) break;

        const content = page.content;
        const lines = content.split('\n');

        const headerMatch = content.match(/(\d+)\s+([A-ZÁÉÍÓÚÑ123 ]+)\s+(\d+):/);
        if (headerMatch) {
            const bookName = headerMatch[2].trim().replace(/\s+/g, ' ');
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId) currentBookId = bookId;
        }

        if (!currentBookId) continue;

        for (let line of lines) {
            line = line.trim();
            if (!line) continue;

            const capMatch = line.match(/^CAPÍTULO\s+(\d+)/i);
            if (capMatch) {
                await flushVerse();
                currentChapterNum = parseInt(capMatch[1]);
                const cacheKey = `${currentBookId}:${currentChapterNum}`;
                if (!chapterCache.has(cacheKey)) {
                    const { data: chap } = await supabase
                        .from('bible_chapters')
                        .upsert({ book_id: currentBookId, chapter_number: currentChapterNum }, { onConflict: 'book_id, chapter_number' })
                        .select()
                        .single();
                    if (chap) chapterCache.set(cacheKey, chap.id);
                }
                currentChapterId = chapterCache.get(cacheKey);
                continue;
            }

            const verseMatch = line.match(/^(\d+)\s+(.+)/);
            if (verseMatch && currentChapterId) {
                await flushVerse();
                verseBuffer.num = parseInt(verseMatch[1]);
                verseBuffer.text = verseMatch[2];
            } else if (verseBuffer.num > 0) {
                // Continuation line
                if (line.match(/^\d+\s+[A-ZÁÉÍÓÚÑ123 ]+\s+\d+:/)) continue;
                if (line.match(/^\d+$/)) continue;

                verseBuffer.text += ' ' + line;
            }
        }
    }
    await flushVerse();
    console.log(`--- Ingestion complete! Total processed: ${totalAdded} ---`);
}

ingest().catch(console.error);
