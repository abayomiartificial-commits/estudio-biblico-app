import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function normalize(str) {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
}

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

async function ingest(startPage = 0, endPage = 9999) {
    console.log(`--- STARTING INGESTION V13 (Pages ${startPage}-${endPage}) ---`);

    if (startPage === 0) {
        console.log('Cleaning database (verses)...');
        const { error: delErr } = await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        if (delErr) console.log('Delete error (verses):', delErr.message);
    }
    const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));
    const { data: dbBooks } = await supabase.from('bible_books').select('id, name').order('order_index');

    // Create normalized maps
    const bookMap = new Map();
    const normalizedBookNames = [];
    for (const b of dbBooks) {
        const norm = normalize(b.name);
        bookMap.set(norm, b.id);
        normalizedBookNames.push(norm);
    }

    let currentBookId = null;
    let currentBookName = null;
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
    for (let pIdx = 0; pIdx < data.pages.length; pIdx++) {
        const page = data.pages[pIdx];
        if (page.page < startPage) continue;
        if (page.page > endPage) break;

        const content = page.content;
        const rawLines = content.split('\n');

        // --- BOOK DETECTION ---
        // 1. Bracketed marker: [JOSUÉ ]
        const bracketMatch = content.match(/\[([A-ZÁ\u00CDÉÓÚÑ123 ]+)\]/);
        if (bracketMatch) {
            const bName = normalize(bracketMatch[1]);
            const bid = bookMap.get(bName);
            if (bid && currentBookId !== bid) {
                await flushVerse();
                currentBookId = bid;
                currentBookName = bName;
                currentChapterId = null;
                inFootnoteSection = false;
                console.log(`[PAGE ${page.page}] DETECTED NEW BOOK (BRACKET): ${bName}`);
            }
        }

        // 2. Formal "LLAMADO [BOOK]"
        const llamMatch = content.match(/LLAMADO\s+([\s\n]*)([A-ZÁ\u00CDÉÓÚÑ ]+)/);
        if (llamMatch) {
            const bName = normalize(llamMatch[2].split('\n')[0]);
            const bid = bookMap.get(bName);
            if (bid && currentBookId !== bid) {
                await flushVerse();
                currentBookId = bid;
                currentBookName = bName;
                currentChapterId = null;
                inFootnoteSection = false;
                console.log(`[PAGE ${page.page}] DETECTED NEW BOOK (TITLE): ${bName}`);
            }
        }

        // 3. Header/Footer Transition
        for (const bName of normalizedBookNames) {
            const transitionRegex = new RegExp(`[–-]\\s*${bName}\\s+\\d+:`, 'i');
            if (transitionRegex.test(content)) {
                const bid = bookMap.get(bName);
                if (bid && currentBookId !== bid) {
                    await flushVerse();
                    currentBookId = bid;
                    currentBookName = bName;
                    currentChapterId = null;
                    inFootnoteSection = false;
                    console.log(`[PAGE ${page.page}] DETECTED NEW BOOK (TRANSITION): ${bName}`);
                    break;
                }
            }
        }

        if (!currentBookId) continue;

        for (let i = 0; i < rawLines.length; i++) {
            let line = rawLines[i];
            let trimmed = line.trim();
            if (!trimmed) continue;

            // 4. Line is JUST a book name, and next line is CAPÍTULO 1
            const normLine = normalize(trimmed);
            if (bookMap.has(normLine)) {
                const nextLines = rawLines.slice(i + 1, i + 5).join(' ').toUpperCase();
                if (nextLines.includes('CAPITULO 1') || nextLines.includes('CAPÍTULO 1')) {
                    const bid = bookMap.get(normLine);
                    if (bid && currentBookId !== bid) {
                        await flushVerse();
                        currentBookId = bid;
                        currentBookName = normLine;
                        currentChapterId = null;
                        inFootnoteSection = false;
                        console.log(`[PAGE ${page.page}] DETECTED NEW BOOK (LINE-CAP1): ${normLine}`);
                    }
                }
            }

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

// Check for command line args for test mode
const args = process.argv.slice(2);
if (args[0] === 'test') {
    ingest(370, 380).catch(console.error);
} else {
    // In full mode, we SHOULD clean the DB first, but let's just run it.
    ingest().catch(console.error);
}
