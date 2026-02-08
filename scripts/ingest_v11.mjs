import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const TARGET_TOTAL_VERSES = 32000;

async function ingest() {
    console.log('--- STARTING INGESTION V11 (FULL BIBLE) ---');

    console.log('Cleaning database (verses)...');
    const { error: delErr } = await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (delErr) console.log('Delete error (verses):', delErr.message);

    const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));
    const { data: dbBooks } = await supabase.from('bible_books').select('id, name').order('order_index');
    const bookMap = new Map(dbBooks.map(b => [b.name.toUpperCase(), b.id]));
    const bookNames = dbBooks.map(b => b.name.toUpperCase());

    let currentBookId = null;
    let currentChapterId = null;
    let currentChapterNum = 0;

    let verseBuffer = { num: 0, text: '' };
    let totalAdded = 0;
    let chapterCache = new Map();
    let waitingForVerse1 = false;
    let inFootnoteSection = false;

    async function flushVerse() {
        if (verseBuffer.num > 0 && currentChapterId && verseBuffer.text.trim().length > 0) {
            let cleanText = verseBuffer.text.trim()
                .replace(/-\s+/g, '')
                .replace(/\s+/g, ' ')
                .replace(/\b[b-z]\s+/g, '')
                .replace(/\w\s+GEE.*/g, '')
                .trim();

            if (cleanText.length > 2) {
                const { error: upsertError } = await supabase.from('bible_verses').upsert({
                    chapter_id: currentChapterId,
                    verse_number: verseBuffer.num,
                    verse_text: cleanText
                }, { onConflict: 'chapter_id, verse_number' });

                if (!upsertError) {
                    totalAdded++;
                    if (totalAdded % 500 === 0) console.log(`Processed ${totalAdded} verses...`);
                } else {
                    console.error('Upsert error:', upsertError.message);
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

        // 1. Formal Book Title Detector (Highest Priority)
        const formalMatch = content.match(/LLAMADO\s+([\s\n]*)([A-ZÁ\u00CDÉÓÚÑ ]+)/);
        if (formalMatch) {
            const bookName = formalMatch[2].trim().split('\n')[0].trim();
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId && currentBookId !== bookId) {
                await flushVerse();
                currentBookId = bookId;
                currentChapterId = null;
                inFootnoteSection = false;
                console.log(`[PAGE ${page.page}] DETECTED NEW BOOK (TITLE): ${bookName}`);
            }
        }

        // 2. Header Splitter (Handles "GENESIS 50:22 - EXODO 1:1")
        // We look for any known book name in the first few lines
        const topText = rawLines.slice(0, 5).join(' ').toUpperCase();
        for (const bName of bookNames) {
            // Check if book name appears after a dash or transition marker in header
            const transitionRegex = new RegExp(`[–-]\\s*${bName}\\s+\\d+:`, 'i');
            if (transitionRegex.test(topText)) {
                const bookId = bookMap.get(bName);
                if (bookId && currentBookId !== bookId) {
                    await flushVerse();
                    currentBookId = bookId;
                    currentChapterId = null;
                    inFootnoteSection = false;
                    console.log(`[PAGE ${page.page}] DETECTED NEW BOOK (TRANSITION): ${bName}`);
                    break;
                }
            }
        }

        if (!currentBookId) continue;

        for (let line of rawLines) {
            let trimmed = line.trim();
            if (!trimmed) continue;

            // Chapter Detection
            const capMatch = trimmed.match(/^CAP[\u00CDI]TULO\s+(\d+)/i);
            if (capMatch) {
                await flushVerse();
                currentChapterNum = parseInt(capMatch[1]);
                inFootnoteSection = false;

                const cacheKey = `${currentBookId}:${currentChapterNum}`;
                if (!chapterCache.has(cacheKey)) {
                    const { data: chap } = await supabase
                        .from('bible_chapters')
                        .upsert({ book_id: currentBookId, chapter_number: currentChapterNum }, { onConflict: 'book_id, chapter_number' })
                        .select()
                        .single();
                    if (chap) {
                        chapterCache.set(cacheKey, chap.id);
                        // console.log(`[PAGE ${page.page}] Created Chapter ${currentChapterNum}`);
                    }
                }
                currentChapterId = chapterCache.get(cacheKey);
                waitingForVerse1 = true;
                continue;
            }

            // Footnote avoidance (\d+ \d+ [a-z] style)
            if (trimmed.match(/^\d+\s+\d+\s+[a-z]/) || trimmed.match(/^\d+\s+[a-z]/)) continue;

            // Verse Detection
            const verseMatch = trimmed.match(/^(\d+)\s+(.+)/);
            if (currentChapterId && verseMatch) {
                const verseNum = parseInt(verseMatch[1]);

                // Extra sanity check for footnotes: if a verse number is significantly out of order and small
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

            if (currentChapterId && !inFootnoteSection) {
                // Skip lines that look like headers/footers mid-verse
                if (trimmed.match(/^\d+\s+[A-ZÁ\u00CDÉÓÚÑ123 ]+\s+\d+:/)) continue;
                if (trimmed.match(/^\d+$/)) continue;

                // Handle unnumbered Verse 1 (common in this PDF after Chapter heading)
                if (waitingForVerse1 && !verseBuffer.num) {
                    if (trimmed.includes('—')) continue; // Book summary skip
                    if (trimmed.length < 5) continue;
                    if (trimmed.toUpperCase() === trimmed && trimmed.length > 10) continue; // Likely a label

                    verseBuffer.num = 1;
                    verseBuffer.text = trimmed;
                    waitingForVerse1 = false;
                    continue;
                }

                // Append to current verse buffer
                if (verseBuffer.num > 0) {
                    verseBuffer.text += ' ' + trimmed;
                }
            }
        }
    }
    await flushVerse();
    console.log(`--- Ingestion complete! Total added: ${totalAdded} ---`);
}

ingest().catch(console.error);
