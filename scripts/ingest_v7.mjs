import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const TARGET_TOTAL_VERSES = 10000;

async function ingest() {
    console.log('Loading JSON...');
    const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

    const { data: dbBooks } = await supabase.from('bible_books').select('id, name').order('order_index');
    const bookMap = new Map(dbBooks.map(b => [b.name.toUpperCase(), b.id]));

    let currentBookId = null;
    let currentChapterId = null;
    let currentChapterNum = 0;

    let verseBuffer = { num: 0, text: '' };
    let totalAdded = 0;
    let chapterCache = new Map();
    let waitingForVerse1 = false;

    async function flushVerse() {
        if (verseBuffer.num > 0 && currentChapterId && verseBuffer.text.trim().length > 0) {
            let cleanText = verseBuffer.text.trim()
                .replace(/-\s+/g, '')
                .replace(/\s+/g, ' ')
                .replace(/\b[b-z]\s+/g, '')
                .replace(/\w\s+GEE.*/g, '')
                .trim();

            if (cleanText.length > 3) {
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
        if (totalAdded >= TARGET_TOTAL_VERSES) break;

        const content = page.content;
        const rawLines = content.split('\n');

        const formalMatch = content.match(/LLAMADO\s+([\s\n]*)([A-ZÁÉÍÓÚÑ]+)/);
        if (formalMatch) {
            const bookName = formalMatch[2].trim();
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId && currentBookId !== bookId) {
                await flushVerse();
                currentBookId = bookId;
                console.log(`[PAGE ${page.page}] Detected book start title: ${bookName}`);
            }
        }

        const headerMatch = content.match(/(\d+)\s+([A-ZÁÉÍÓÚÑ123 ]+)\s+(\d+):/);
        if (headerMatch) {
            const bookName = headerMatch[2].trim().replace(/\s+/g, ' ');
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId && currentBookId !== bookId) {
                await flushVerse();
                currentBookId = bookId;
                console.log(`[PAGE ${page.page}] Detected book from header: ${bookName}`);
            }
        }

        if (!currentBookId) continue;

        let inFootnoteSection = false;

        for (let line of rawLines) {
            let trimmed = line.trim();
            if (!trimmed) continue;

            // CAPÍTULO DETECTION
            const capMatch = trimmed.match(/^CAPÍTULO\s+(\d+)/i);
            if (capMatch) {
                await flushVerse();
                currentChapterNum = parseInt(capMatch[1]);
                inFootnoteSection = false;

                const cacheKey = `${currentBookId}:${currentChapterNum}`;
                if (!chapterCache.has(cacheKey)) {
                    console.log(`Creating Chapter ${currentChapterNum} for Book ${currentBookId}...`);
                    const { data: chap, error: chapErr } = await supabase
                        .from('bible_chapters')
                        .upsert({ book_id: currentBookId, chapter_number: currentChapterNum }, { onConflict: 'book_id, chapter_number' })
                        .select()
                        .single();
                    if (chapErr) {
                        console.error('Chapter upsert error:', chapErr);
                        continue;
                    }
                    if (chap) chapterCache.set(cacheKey, chap.id);
                }
                currentChapterId = chapterCache.get(cacheKey);
                waitingForVerse1 = true;
                continue;
            }

            // VERSE START
            const verseMatch = trimmed.match(/^(\d+)\s+(.+)/);
            if (verseMatch && currentChapterId) {
                const verseNum = parseInt(verseMatch[1]);
                // Heuristic for footnote section: verse number is small, line has leading space, 
                // and we already processed higher verse numbers.
                // In this JSON, footnotes often repeat verse numbers.
                if (line.startsWith(' ') && verseNum < 30 && verseBuffer.num > verseNum) {
                    inFootnoteSection = true;
                }

                if (!inFootnoteSection) {
                    await flushVerse();
                    verseBuffer.num = verseNum;
                    verseBuffer.text = verseMatch[2];
                    waitingForVerse1 = false;
                }
                continue;
            }

            // UNNUMBERED VERSE 1 OR CONTINUATION
            if (currentChapterId && !inFootnoteSection) {
                // If it's a known header/footer line, skip
                if (trimmed.match(/^\d+\s+[A-ZÁÉÍÓÚÑ123 ]+\s+\d+:/)) continue;
                if (trimmed.match(/^\d+$/)) continue;

                if (waitingForVerse1 && verseBuffer.num === 0) {
                    // Skip summaries
                    if (trimmed.includes('—')) continue;
                    // Skip very short lines or artifacts
                    if (trimmed.length < 5) continue;

                    // This is likely Verse 1
                    verseBuffer.num = 1;
                    verseBuffer.text = trimmed;
                    waitingForVerse1 = false;
                    console.log(`Detected Verse 1: ${trimmed.substring(0, 30)}...`);
                    continue;
                }

                if (verseBuffer.num > 0) {
                    verseBuffer.text += ' ' + trimmed;
                }
            }
        }
    }
    await flushVerse();
    console.log(`--- Ingestion complete! Total processed: ${totalAdded} ---`);
}

ingest().catch(console.error);
