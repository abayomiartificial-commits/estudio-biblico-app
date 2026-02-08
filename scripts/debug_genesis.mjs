import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function debug() {
    console.log('--- Genesis Debug ---');

    // 1. Find Genesis Book ID
    const { data: book } = await supabase.from('bible_books').select('id').eq('name', 'Génesis').single();
    if (!book) { console.log('Genesis book not found'); return; }
    console.log('Genesis Book ID:', book.id);

    // 2. List all Chapters for Genesis
    const { data: chapters } = await supabase.from('bible_chapters').select('id, chapter_number').eq('book_id', book.id).order('chapter_number');
    console.log('Chapters found:', chapters.length);
    console.log(chapters.map(c => c.chapter_number).join(', '));

    // 3. Check verses for Chapter 1 and Chapter 2
    for (const cn of [1, 2]) {
        const chap = chapters.find(c => c.chapter_number === cn);
        if (chap) {
            const { data: verses } = await supabase.from('bible_verses').select('verse_number, verse_text').eq('chapter_id', chap.id).order('verse_number');
            console.log(`\nChapter ${cn} Verses:`, verses.length);
            verses.slice(0, 5).forEach(v => console.log(`${v.verse_number}: ${v.verse_text.substring(0, 100)}...`));
        } else {
            console.log(`\nChapter ${cn} not found in database`);
        }
    }

    // 4. Check "weird" chapters
    const weird = chapters.filter(c => c.chapter_number > 50);
    if (weird.length > 0) {
        console.log('\n--- Inspecting Weird Chapters ---');
        for (const chap of weird.slice(0, 3)) {
            const { data: verses } = await supabase.from('bible_verses').select('verse_number, verse_text').eq('chapter_id', chap.id).order('verse_number');
            console.log(`\nChapter ${chap.chapter_number} Verses:`, verses.length);
            verses.slice(0, 3).forEach(v => console.log(`${v.verse_number}: ${v.verse_text.substring(0, 100)}...`));
        }
    }
}

debug();
