import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const TARGET_TOTAL_VERSES = 10000;

async function ingest() {
    console.log('--- STARTING INGESTION V9 ---');

    // 1. DELETE ALL VERSES AND CHAPTERS (Clean slate)
    console.log('Cleaning database...');
    await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    // Note: We might not want to delete chapters if they are linked to reading plans, 
    // but for debugging this mapping issue, it's safer.
    // If the user has reading plans, we should be careful. 
    // But since the user reported a bug in Genesis 1 mapping, fixing the base data is priority.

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
    let inFootnoteSection = false;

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
            }
        }
        verseBuffer = { num: 0, text: '' };
    }

    console.log('Processing pages...');
    for (const page of data.pages) {
        if (totalAdded >= TARGET_TOTAL_VERSES) break;

        const content = page.content;
        const rawLines = content.split('\n');

        const formalMatch = content.match(/LLAMADO\s+([\s\n]*)([A-ZÁÉÍÓÚÑ ]+)/);
        if (formalMatch) {
            const bookName = formalMatch[2].trim();
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId && currentBookId !== bookId) {
                await flushVerse();
                currentBookId = bookId;
                currentChapterId = null;
                console.log(`[PAGE ${page.page}] Book start title: ${bookName}`);
            }
        }

        const headerMatch = content.match(/(\d+)\s+([A-ZÁÉÍÓÚÑ123 ]+)\s+(\d+):/);
        if (headerMatch) {
            const bookName = headerMatch[2].trim().replace(/\s+/g, ' ');
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId && currentBookId !== bookId) {
                await flushVerse();
                currentBookId = bookId;
                currentChapterId = null;
                console.log(`[PAGE ${page.page}] Book from header: ${bookName}`);
            }
        }

        if (!currentBookId) continue;

        for (let line of rawLines) {
            let trimmed = line.trim();
            if (!trimmed) continue;

            const capMatch = trimmed.match(/^CAPÍTULO\s+(\d+)/i);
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
                        console.log(`[PAGE ${page.page}] Created Chapter ${currentChapterNum}`);
                    }
                }
                currentChapterId = chapterCache.get(cacheKey);
                waitingForVerse1 = true;
                continue;
            }

            // Exclude footnote starters
            if (trimmed.match(/^\d+\s+\d+\s+[a-z]/) || trimmed.match(/^\d+\s+[a-z]/)) continue;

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
                if (trimmed.match(/^\d+\s+[A-ZÁÉÍÓÚÑ123 ]+\s+\d+:/)) continue;
                if (trimmed.match(/^\d+$/)) continue;

                if (waitingForVerse1 && !verseBuffer.num) {
                    if (trimmed.includes('—')) continue;
                    if (trimmed.length < 5) continue;
                    verseBuffer.num = 1;
                    verseBuffer.text = trimmed;
                    waitingForVerse1 = false;
                    totalAdded++; // Counting unnumbered verse 1
                    continue;
                }

                if (verseBuffer.num) {
                    verseBuffer.text += ' ' + trimmed;
                }
            }
        }
    }
    await flushVerse();
    console.log(`Ingestion complete! Total processed: ${totalAdded}`);
}

ingest().catch(console.error);
