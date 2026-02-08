import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function normalize(str) {
    if (!str) return "";
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
}

async function upsertBatch(table, batch) {
    if (batch.length === 0) return true;
    const { error } = await supabase.from(table).upsert(batch, { onConflict: table === 'bible_verses' ? 'chapter_id, verse_number' : 'book_id, chapter_number' });
    if (error) {
        console.error(`Batch upsert error in ${table}:`, error.message);
        return false;
    }
    return true;
}

async function run() {
    console.log('--- STARTING INGESTION V19 (Batch-based) ---');

    // 1. Clean DB
    console.log('Cleaning database...');
    await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('bible_chapters').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    console.log('Cleanup done.');

    // 2. Setup Books
    const { data: books, error: bookErr } = await supabase.from('bible_books').select('id, name').order('order_index');
    if (bookErr) { console.error('Error fetching books:', bookErr.message); return; }

    const bookMap = new Map();
    for (const b of books) bookMap.set(normalize(b.name), b.id);

    const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));

    let currentBookId = null;
    let currentChapterId = null;
    let currentChapterNum = 0;

    let totalAdded = 0;
    let verseBatch = [];
    const BATCH_SIZE = 100;

    let chapterCache = new Map();
    let waitingForVerse1 = false;
    let currentVerseNum = 0;
    let currentVerseText = '';

    async function flushVerse() {
        if (currentVerseNum > 0 && currentChapterId && currentVerseText.trim().length > 0) {
            let cleanText = currentVerseText.trim().replace(/-\s+/g, '').replace(/\s+/g, ' ').replace(/\b[b-z]\s+/g, '').replace(/\w\s+GEE.*/g, '').trim();
            if (cleanText.length > 1) {
                verseBatch.push({
                    chapter_id: currentChapterId,
                    verse_number: currentVerseNum,
                    verse_text: cleanText
                });

                if (verseBatch.length >= BATCH_SIZE) {
                    if (await upsertBatch('bible_verses', verseBatch)) {
                        totalAdded += verseBatch.length;
                        if (totalAdded % 1000 === 0 || totalAdded % BATCH_SIZE === 0) console.log(`Processed ${totalAdded} verses...`);
                    }
                    verseBatch = [];
                }
            }
        }
        currentVerseNum = 0;
        currentVerseText = '';
    }

    // Matches [BOOK] or CAPITULO/CAPÍTULO/SALMO #
    const TOKEN_REGEX = /(\[[A-ZÁ\u00CDÉÓÚÑ123 ]+\]|(?:CAPITULO|CAP\u00CDTULO|SALMO)\s+\d+)/gi;

    for (const page of data.pages) {
        const parts = page.content.split(TOKEN_REGEX);

        for (let part of parts) {
            if (!part.trim()) continue;

            const normPart = normalize(part);

            // Book Marker
            const bookMatch = part.match(/^\[([A-ZÁ\u00CDÉÓÚÑ123 ]+)\]$/);
            if (bookMatch) {
                const bName = normalize(bookMatch[1]);
                const bid = bookMap.get(bName);
                if (bid && currentBookId !== bid) {
                    await flushVerse();
                    await upsertBatch('bible_verses', verseBatch); totalAdded += verseBatch.length; verseBatch = [];
                    currentBookId = bid;
                    currentChapterId = null;
                    chapterCache.clear();
                    console.log(`[PAGE ${page.page}] BOOK: ${bookMatch[1].trim()}`);
                }
                continue;
            }

            // Chapter Marker (Normalized to catch CAPITULO and CAPÍTULO)
            if (normPart.startsWith('CAPITULO') || normPart.startsWith('SALMO')) {
                const capMatch = normPart.match(/^(?:CAPITULO|SALMO)\s+(\d+)$/);
                if (capMatch) {
                    await flushVerse();
                    await upsertBatch('bible_verses', verseBatch); totalAdded += verseBatch.length; verseBatch = [];
                    currentChapterNum = parseInt(capMatch[1]);
                    currentChapterId = null;
                    waitingForVerse1 = true;
                    continue;
                }
            }

            // Content
            if (!currentBookId) continue;

            if (currentChapterNum > 0 && !currentChapterId) {
                const cacheKey = `${currentBookId}:${currentChapterNum}`;
                if (!chapterCache.has(cacheKey)) {
                    const { data: chapObj, error: chapErr } = await supabase.from('bible_chapters').upsert({ book_id: currentBookId, chapter_number: currentChapterNum }, { onConflict: 'book_id, chapter_number' }).select().single();
                    if (!chapErr && chapObj) {
                        chapterCache.set(cacheKey, chapObj.id);
                    } else {
                        console.error(`Chapter upsert failed: ${chapErr?.message}`);
                    }
                }
                currentChapterId = chapterCache.get(cacheKey);
            }

            if (!currentChapterId) continue;

            const lines = part.split('\n');
            for (let line of lines) {
                let trimmed = line.trim();
                if (!trimmed) continue;

                const verseMatch = trimmed.match(/^(\d+)\s+(.+)/);
                if (verseMatch) {
                    const vNum = parseInt(verseMatch[1]);
                    const isFootnote = (line.startsWith(' ') && vNum < 50 && currentVerseNum > vNum);
                    if (!isFootnote) {
                        await flushVerse();
                        currentVerseNum = vNum;
                        currentVerseText = verseMatch[2];
                        waitingForVerse1 = false;
                        continue;
                    } else continue;
                }

                // Metadata skip
                if (trimmed.match(/^\d+\s+[A-ZÁ\u00CDÉÓÚÑ123 ]+\s+\d+:/) || trimmed.match(/^\d+$/) || trimmed.match(/^\d+\s+\d+\s+[a-z]/) || trimmed.match(/^\d+\s+[a-z]/)) continue;

                if (waitingForVerse1 && !currentVerseNum) {
                    if (trimmed.includes('—') || trimmed.length < 5 || (trimmed.toUpperCase() === trimmed && trimmed.length > 8 && !trimmed.includes(' '))) continue;
                    currentVerseNum = 1; currentVerseText = trimmed; waitingForVerse1 = false; continue;
                }
                if (currentVerseNum > 0) currentVerseText += ' ' + trimmed;
            }
        }
    }
    await flushVerse();
    await upsertBatch('bible_verses', verseBatch); totalAdded += verseBatch.length;
    console.log(`--- Ingestion complete! Total: ${totalAdded} ---`);
}

run().catch(console.error);
