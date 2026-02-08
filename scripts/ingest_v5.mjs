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
    const bookAbbreviations = ['Gén', 'Éx', 'Lev', 'Núm', 'Deut', 'Jos', 'Jue', 'Rut', '1 Sam', '2 Sam', '1 Rey', '2 Rey', 'Isa', 'Jer', 'Lam', 'Eze', 'Dan', 'Os', 'Jl', 'Am', 'Abd', 'Jon', 'Miq', 'Nah', 'Hab', 'Sof', 'Ag', 'Zac', 'Mal', 'Mat', 'Mar', 'Luc', 'Jn', 'Hech', 'Rom', '1 Cor', '2 Cor', 'Gál', 'Efes', 'Fil', 'Col', '1 Tes', '2 Tes', '1 Tim', '2 Tim', 'Tit', 'Filem', 'Heb', 'Sant', '1 Pe', '2 Pe', '1 Jn', '2 Jn', '3 Jn', 'Jds', 'Apoc'];

    let currentBookId = null;
    let currentChapterId = null;
    let currentChapterNum = 0;

    let verseBuffer = { num: 0, text: '' };
    let totalAdded = 0;
    let chapterCache = new Map();
    let waitingForVerse1 = false;

    async function flushVerse() {
        if (verseBuffer.num > 0 && currentChapterId && verseBuffer.text.trim().length > 0) {
            let text = verseBuffer.text.trim();

            if (text.includes('GEE ')) return;
            const startsWithRef = bookAbbreviations.some(abbr => text.startsWith(abbr));
            if (startsWithRef && text.length < 100) return;
            if (text.match(/^[\d:,\s–-]+$/)) return;

            let cleanText = text
                .replace(/-\s+/g, '') // word-split
                .replace(/\s+/g, ' ')
                .replace(/\b[b-z]\s+/g, '')
                .replace(/\w\s+GEE.*/g, '')
                .trim();

            if (cleanText.length > 5) {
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

        const formalMatch = content.match(/LLAMADO\s+([A-ZÁÉÍÓÚÑ]+)/);
        if (formalMatch) {
            const bookName = formalMatch[1].trim();
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId) {
                if (currentBookId !== bookId) {
                    await flushVerse();
                    currentBookId = bookId;
                    console.log(`Switched to book: ${bookName}`);
                }
            }
        }

        const headerMatch = content.match(/(\d+)\s+([A-ZÁÉÍÓÚÑ123 ]+)\s+(\d+):/);
        if (headerMatch) {
            const bookName = headerMatch[2].trim().replace(/\s+/g, ' ');
            const bookId = bookMap.get(bookName.toUpperCase());
            if (bookId) currentBookId = bookId;
        }

        if (!currentBookId) continue;

        let inFootnoteSection = false;

        for (let line of rawLines) {
            let hasLeadingSpace = line.startsWith(' ');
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
                    if (chap) chapterCache.set(cacheKey, chap.id);
                }
                currentChapterId = chapterCache.get(cacheKey);
                waitingForVerse1 = true; // Most books start with unnumbered verse 1
                continue;
            }

            const verseMatch = trimmed.match(/^(\d+)\s+(.+)/);
            if (verseMatch && currentChapterId) {
                const verseNum = parseInt(verseMatch[1]);

                if (hasLeadingSpace && (verseNum < 50 || inFootnoteSection)) {
                    inFootnoteSection = true;
                }

                if (!inFootnoteSection) {
                    await flushVerse();
                    verseBuffer.num = verseNum;
                    verseBuffer.text = verseMatch[2];
                    waitingForVerse1 = false;
                }
            } else if (currentChapterId && !inFootnoteSection) {
                // Potential Verse 1 or continuation
                if (trimmed.includes('CAPÍTULO')) continue;
                if (trimmed.match(/^\d+\s+[A-ZÁÉÍÓÚÑ123 ]+\s+\d+:/)) continue;
                if (trimmed.match(/^\d+$/)) continue;

                // HEURISTIC: In this PDF, the chapter summary is often a single line or 
                // formatted differently. The real verse 1 starts after the summary.
                // If we are waiting for Verse 1, and the current text doesn't look like a summary...
                if (waitingForVerse1 && verseBuffer.num === 0) {
                    // Check if it's likely a summary (usually contains " — " or long narrative about the chapter)
                    // If it contains " — ", it's a summary.
                    if (trimmed.includes('—')) continue;

                    // If it starts with a letter and it's substantial, it's Verse 1
                    if (trimmed.length > 5 && verseBuffer.num === 0) {
                        verseBuffer.num = 1;
                        verseBuffer.text = trimmed;
                        waitingForVerse1 = false;
                        continue;
                    }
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
