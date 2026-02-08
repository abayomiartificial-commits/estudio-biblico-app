import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const TARGET_TOTAL_VERSES = 32000;

async function upsertWithRetry(table, data, matchFields, retries = 3) {
    for (let i = 0; i < retries; i++) {
        try {
            const { error } = await supabase.from(table).upsert(data, { onConflict: matchFields });
            if (!error) return true;
            console.error(`Upsert error (attempt ${i + 1}):`, error.message);
        } catch (e) {
            console.error(`Fetch error (attempt ${i + 1}):`, e.message);
        }
        await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
    return false;
}

async function ingest() {
    console.log('--- STARTING INGESTION V12 (FULL BIBLE) ---');

    console.log('Cleaning database (verses)...');
    await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');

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
                const success = await upsertWithRetry('bible_verses', {
                    chapter_id: currentChapterId,
                    verse_number: verseBuffer.num,
                    verse_text: cleanText
                }, 'chapter_id, verse_number');

                if (success) {
                    totalAdded++;
                    if (totalAdded % 500 === 0) console.log(`Processed ${totalAdded} verses...`);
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

        // Header Detection (Only for top of page book changes)
        const topText = rawLines.slice(0, 3).join(' ').toUpperCase();
        for (const bName of bookNames) {
            const transitionRegex = new RegExp(`[–-]\\s*${bName}\\s+\\d+:`, 'i');
            if (transitionRegex.test(topText)) {
                const bookId = bookMap.get(bName);
                if (bookId && currentBookId !== bookId) {
                    await flushVerse();
                    currentBookId = bookId;
                    currentChapterId = null;
                    inFootnoteSection = false;
                    console.log(`[PAGE ${page.page}] DETECTED NEW BOOK (HEADER): ${bName}`);
                    break;
                }
            }
        }

        for (let i = 0; i < rawLines.length; i++) {
            let line = rawLines[i];
            let trimmed = line.trim();
            if (!trimmed) continue;

            // Formal Title Detector (LLAMADO [BOOK])
            if (trimmed.includes('LLAMADO')) {
                let nextLines = rawLines.slice(i + 1, i + 4).join(' ').toUpperCase();
                for (const bName of bookNames) {
                    if (nextLines.includes(bName)) {
                        await flushVerse();
                        currentBookId = bookMap.get(bName);
                        currentChapterId = null;
                        inFootnoteSection = false;
                        console.log(`[PAGE ${page.page}] DETECTED NEW BOOK (TITLE): ${bName}`);
                        break;
                    }
                }
            }

            // Chapter Detection
            const capMatch = trimmed.match(/^CAP[\u00CDI]TULO\s+(\d+)/i);
            if (capMatch) {
                await flushVerse();
                currentChapterNum = parseInt(capMatch[1]);
                inFootnoteSection = false;

                if (!currentBookId) continue;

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
                waitingForVerse1 = true;
                continue;
            }

            // Footnote avoidance
            if (trimmed.match(/^\d+\s+\d+\s+[a-z]/) || trimmed.match(/^\d+\s+[a-z]/)) continue;

            // Verse Detection
            const verseMatch = trimmed.match(/^(\d+)\s+(.+)/);
            if (currentChapterId && verseMatch) {
                const verseNum = parseInt(verseMatch[1]);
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
                if (trimmed.match(/^\d+\s+[A-ZÁ\u00CDÉÓÚÑ123 ]+\s+\d+:/)) continue;
                if (trimmed.match(/^\d+$/)) continue;

                if (waitingForVerse1 && !verseBuffer.num) {
                    if (trimmed.includes('—')) continue;
                    if (trimmed.length < 5) continue;
                    if (trimmed.toUpperCase() === trimmed && trimmed.length > 5) continue;

                    verseBuffer.num = 1;
                    verseBuffer.text = trimmed;
                    waitingForVerse1 = false;
                    continue;
                }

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
