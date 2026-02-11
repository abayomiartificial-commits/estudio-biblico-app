import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function normalize(str) {
    if (!str) return "";
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
}

async function upsertBatch(table, batch) {
    if (batch.length === 0) return true;
    const uniqueBatch = [];
    const seenKeys = new Set();
    for (let i = batch.length - 1; i >= 0; i--) {
        const item = batch[i];
        const key = table === 'bible_verses' ? `${item.chapter_id}:${item.verse_number}` : `${item.book_id}:${item.chapter_number}`;
        if (!seenKeys.has(key)) { uniqueBatch.unshift(item); seenKeys.add(key); }
    }
    const { error } = await supabase.from(table).upsert(uniqueBatch, { onConflict: table === 'bible_verses' ? 'chapter_id, verse_number' : 'book_id, chapter_number' });
    if (error) { console.error(`Batch upsert error in ${table}:`, error.message); return false; }
    return true;
}

async function run() {
    const { data: books, error: bookError } = await supabase.from('bible_books').select('id, name').order('order_index');
    if (bookError) { console.error('Error fetching books:', bookError.message); return; }
    console.log(`Working with ${books.length} books.`);

    if (process.argv.includes('--clean')) {
        console.log('Cleaning database...');
        await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('bible_chapters').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        console.log('Cleanup done.');
    }

    if (process.argv.includes('--ingest')) {
        console.log('--- STARTING INGESTION V21 (Fix Números) ---');
        const data = JSON.parse(fs.readFileSync('reina_valera_1960_mobile.json', 'utf8'));
        const bookMap = new Map();
        for (const b of books) bookMap.set(normalize(b.name), b.id);

        let currentBookId = null;
        let currentChapterId = null;
        let currentChapterNum = 0;
        let totalAdded = 0;
        let verseBatch = [];
        const BATCH_SIZE = 100;
        let chapterCache = new Map();
        let waitingForVerse1 = false;
        let cVerseNum = 0;
        let cVerseText = '';

        function isNote(vNum, text) {
            if (!text) return true;
            const trimmed = text.trim();
            // Pattern for footnote markers: lowercase letter (except y, o, e) followed by space
            if (trimmed.match(/^[a-np-rt-v-xz]\s/)) return true;
            if (trimmed.startsWith('GEE') || trimmed.startsWith('HEB') || trimmed.startsWith('TJS')) return true;
            const nonBiblical = ['Abr.', 'Moisé', 'Moisés', 'DyC', 'Ne.', 'Alma', 'Moro.', 'Éter', 'Mos.'];
            if (nonBiblical.some(book => trimmed.startsWith(book))) return true;
            return false;
        }

        function cleanVerseText(text) {
            if (!text) return "";
            // Remove lowercase footnote markers mid-sentence EXCEPT Spanish conjunctions/prepositions
            // y, o, e, a are common words. We only remove others like b, c, d, f...
            let cleaned = text.replace(/\s+[b-df-np-rt-v-xz]\s+/g, ' ');

            const studyPatterns = [
                /GEE\s+[^;.]+?([;. ]|$)/g,
                /Abr\.\s+\d+:\d+([-–]\d+)?/g,
                /Moisé(s)?\s+\d+:\d+([-–]\d+)?/g,
                /DyC\s+\d+:\d+([-–]\d+)?/g,
                /\d+\s+Ne\.\s+\d+:\d+([-–]\d+)?/g,
                /Alma\s+\d+:\d+([-–]\d+)?/g,
                /Moro\.\s+\d+:\d+([-–]\d+)?/g,
                /Éter\s+\d+:\d+([-–]\d+)?/g,
                /Mos\.\s+\d+:\d+([-–]\d+)?/g,
                /HEB\s+[^;.]+?([;. ]|$)/g,
                /TJS\s+[^;.]+?([;. ]|$)/g,
                /\s+\d+:\d+([-–]\d+)?/g
            ];
            studyPatterns.forEach(p => cleaned = cleaned.replace(p, ' '));
            return cleaned.replace(/\s+/g, ' ').replace(/[;:,]\s*$/g, '').trim();
        }

        async function flush() {
            if (cVerseNum > 0 && currentChapterId && cVerseText.trim().length > 0) {
                if (!isNote(cVerseNum, cVerseText)) {
                    let cleanText = cleanVerseText(cVerseText);
                    if (cleanText.length > 3) {
                        verseBatch.push({ chapter_id: currentChapterId, verse_number: cVerseNum, verse_text: cleanText });
                        if (verseBatch.length >= BATCH_SIZE) {
                            if (await upsertBatch('bible_verses', verseBatch)) {
                                totalAdded += verseBatch.length;
                                if (totalAdded % 1000 === 0) console.log(`Processed ${totalAdded} verses...`);
                            }
                            verseBatch = [];
                        }
                    }
                }
            }
            cVerseNum = 0; cVerseText = '';
        }

        // Updated TOKEN_REGEX to allow multiline bracketed titles
        const TOKEN_REGEX = /(\[[\s\S]+?\]|(?:CAPITU?LO|CAP\u00CDTULO|SALMO)\s+\d+)/gi;

        for (const page of data.pages) {
            let inPageNotes = false;
            const parts = page.content.split(TOKEN_REGEX);
            for (let part of parts) {
                if (!part.trim()) continue;
                const normPart = normalize(part);

                if (part.startsWith('[') && part.endsWith(']')) {
                    const candidate = normalize(part.replace(/[\[\]]/g, ''));
                    const bid = bookMap.get(candidate);
                    if (bid && currentBookId !== bid) {
                        await flush();
                        await upsertBatch('bible_verses', verseBatch); totalAdded += verseBatch.length; verseBatch = [];
                        currentBookId = bid;
                        currentChapterId = null;
                        chapterCache.clear();
                        console.log(`[PAGE ${page.page}] BOOK: ${candidate}`);
                    }
                    continue;
                }

                if (normPart.startsWith('CAPITULO') || normPart.startsWith('SALMO')) {
                    const capMatch = normPart.match(/^(?:CAPITU?LO|SALMO)\s+(\d+)$/);
                    if (capMatch) {
                        await flush();
                        await upsertBatch('bible_verses', verseBatch); totalAdded += verseBatch.length; verseBatch = [];
                        currentChapterNum = parseInt(capMatch[1]);
                        currentChapterId = null;
                        waitingForVerse1 = true;
                        continue;
                    }
                }

                if (!currentBookId) continue;
                if (currentChapterNum > 0 && !currentChapterId) {
                    const cacheKey = `${currentBookId}:${currentChapterNum}`;
                    if (!chapterCache.has(cacheKey)) {
                        const { data: chapObj, error: chapErr } = await supabase.from('bible_chapters').upsert({ book_id: currentBookId, chapter_number: currentChapterNum }, { onConflict: 'book_id, chapter_number' }).select().single();
                        if (!chapErr && chapObj) chapterCache.set(cacheKey, chapObj.id);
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

                        // Detect footnotes section on the page
                        if (cVerseNum > 0 && vNum <= cVerseNum && line.startsWith(' ')) {
                            inPageNotes = true;
                        }

                        if (!inPageNotes) {
                            await flush();
                            cVerseNum = vNum;
                            cVerseText = verseMatch[2];
                            waitingForVerse1 = false;
                            continue;
                        }
                    }

                    if (inPageNotes) continue;

                    if (trimmed.match(/^\d+\s+[A-ZÁ\u00CDÉÓÚÑ123 ]+\s+\d+:/) || trimmed.match(/^\d+$/) || trimmed.match(/^\d+\s+\d+\s+[a-z]/) || trimmed.match(/^\d+\s+[a-z]/)) continue;

                    if (waitingForVerse1 && !cVerseNum) {
                        if (trimmed.includes('—') || trimmed.length < 5 || (trimmed.toUpperCase() === trimmed && trimmed.length > 8 && !trimmed.includes(' '))) continue;
                        cVerseNum = 1; cVerseText = trimmed; waitingForVerse1 = false; continue;
                    }

                    if (cVerseNum > 0) {
                        // Also detect footnotes without verse numbers at start (GEE, HEB etc)
                        if (line.startsWith(' ') && (trimmed.startsWith('GEE') || trimmed.startsWith('HEB') || trimmed.startsWith('TJS'))) {
                            inPageNotes = true;
                            continue;
                        }
                        cVerseText += ' ' + trimmed;
                    }
                }
            }
        }
        await flush();
        await upsertBatch('bible_verses', verseBatch); totalAdded += verseBatch.length;
        console.log(`--- Ingestion complete! Total: ${totalAdded} ---`);
    }

    if (process.argv.includes('--check')) {
        console.log('--- Verification ---');
        const { count } = await supabase.from('bible_verses').select('id', { count: 'exact', head: true });
        console.log('Total verses:', count);
    }
}

run().catch(console.error);
