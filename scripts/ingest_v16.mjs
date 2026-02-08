import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function normalize(str) {
    if (!str) return "";
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
}

async function upsertWithRetry(table, data, matchFields, retries = 5) {
    for (let i = 0; i < retries; i++) {
        try {
            const { data: resData, error } = await supabase.from(table).upsert(data, { onConflict: matchFields }).select().single();
            if (!error && resData) return resData;
            if (error) console.error(`Upsert error in ${table} (${matchFields}) (attempt ${i + 1}):`, error.message);
        } catch (e) {
            console.error(`Fetch error in ${table} (attempt ${i + 1}):`, e.message);
        }
        await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
    return null;
}

async function ingest(startPage = 0, endPage = 9999) {
    console.log(`--- STARTING INGESTION V16 (Pages ${startPage}-${endPage}) ---`);

    if (startPage === 0) {
        console.log('Cleaning database (verses)...');
        await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    }

    const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));
    const { data: dbBooks } = await supabase.from('bible_books').select('id, name').order('order_index');

    const bookMap = new Map();
    for (const b of dbBooks) {
        bookMap.set(normalize(b.name), b.id);
    }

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

            if (cleanText.length > 2) {
                const res = await upsertWithRetry('bible_verses', {
                    chapter_id: currentChapterId,
                    verse_number: verseBuffer.num,
                    verse_text: cleanText
                }, 'chapter_id, verse_number');

                if (res) {
                    totalAdded++;
                    if (totalAdded % 1000 === 0) console.log(`Processed ${totalAdded} verses...`);
                }
            }
        }
        verseBuffer = { num: 0, text: '' };
    }

    for (const page of data.pages) {
        if (page.page < startPage) continue;
        if (page.page > endPage) break;

        const rawLines = page.content.split('\n');

        // Book detection (Bracketed title [NAME])
        const bracketMatch = page.content.match(/\[([A-ZÁ\u00CDÉÓÚÑ123 ]+)\]/);
        if (bracketMatch) {
            const bName = normalize(bracketMatch[1]);
            const bid = bookMap.get(bName);
            if (bid && currentBookId !== bid) {
                await flushVerse();
                currentBookId = bid;
                currentChapterId = null;
                chapterCache.clear();
                console.log(`[PAGE ${page.page}] BOOK DETECTED: ${bracketMatch[1].trim()}`);
            }
        }

        if (!currentBookId) continue;

        for (let i = 0; i < rawLines.length; i++) {
            let line = rawLines[i];
            let trimmed = line.trim();
            if (!trimmed) continue;

            const normLine = normalize(trimmed);

            // Chapter Detection (CAPITULO or SALMO)
            // Use normalized line for detection to avoid accent issues
            if (normLine.startsWith('CAPITULO') || normLine.startsWith('SALMO')) {
                const capMatch = normLine.match(/^(?:CAPITULO|SALMO)\s+(\d+)/);
                if (capMatch) {
                    await flushVerse();
                    currentChapterNum = parseInt(capMatch[1]);
                    const cacheKey = `${currentBookId}:${currentChapterNum}`;
                    if (!chapterCache.has(cacheKey)) {
                        const chap = await upsertWithRetry('bible_chapters', {
                            book_id: currentBookId,
                            chapter_number: currentChapterNum
                        }, 'book_id, chapter_number');
                        if (chap) chapterCache.set(cacheKey, chap.id);
                    }
                    currentChapterId = chapterCache.get(cacheKey);
                    waitingForVerse1 = true;
                    continue;
                }
            }

            // Verse Detection (Line starts with number)
            const verseMatch = trimmed.match(/^(\d+)\s+(.+)/);
            if (currentChapterId && verseMatch) {
                const verseNum = parseInt(verseMatch[1]);
                const isFootnote = (line.startsWith(' ') && verseNum < 50 && verseBuffer.num > verseNum);

                if (!isFootnote) {
                    await flushVerse();
                    verseBuffer.num = verseNum;
                    verseBuffer.text = verseMatch[2];
                    waitingForVerse1 = false;
                    continue;
                } else {
                    continue; // Skip footnote
                }
            }

            if (currentChapterId) {
                // Skip headers/footers and explicit footnote patterns
                if (trimmed.match(/^\d+\s+[A-ZÁ\u00CDÉÓÚÑ123 ]+\s+\d+:/)) continue;
                if (trimmed.match(/^\d+$/)) continue;
                if (trimmed.match(/^\d+\s+\d+\s+[a-z]/) || trimmed.match(/^\d+\s+[a-z]/)) continue;

                if (waitingForVerse1 && !verseBuffer.num) {
                    if (trimmed.includes('—')) continue;
                    if (trimmed.length < 5) continue;
                    if (trimmed.toUpperCase() === trimmed && trimmed.length > 8 && !trimmed.includes(' ')) continue;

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
