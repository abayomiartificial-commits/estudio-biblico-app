import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function verify() {
    console.log('--- CRITICAL TRANSITION VERIFICATION ---');

    const checkVerse = async (book, chap, verse) => {
        const { data, error } = await supabase
            .from('bible_verses')
            .select('*, bible_chapters!inner(*, bible_books!inner(*))')
            .eq('verse_number', verse)
            .eq('bible_chapters.chapter_number', chap)
            .eq('bible_chapters.bible_books.name', book)
            .order('verse_number') // Added order by verse_number
            .maybeSingle(); // Use maybeSingle to avoid error on missing

        if (data) {
            console.log(`[OK] ${book} ${chap}:${verse} - "${data.verse_text.substring(0, 50)}..."`);
            return true;
        } else {
            console.log(`[MISSING] ${book} ${chap}:${verse}`);
            if (error) console.log(` Error: ${error.message}`);
            return false;
        }
    };

    await checkVerse('Génesis', 50, 26);
    await checkVerse('Éxodo', 1, 1);
    await checkVerse('Josué', 1, 1);
    await checkVerse('Mateo', 1, 1);
    await checkVerse('Apocalipsis', 22, 21);

    const { data: gen50 } = await supabase
        .from('bible_verses')
        .select('verse_number')
        .select('*, bible_chapters!inner(*, bible_books!inner(*))')
        .eq('bible_chapters.chapter_number', 50)
        .eq('bible_chapters.bible_books.name', 'Génesis')
        .order('verse_number');

    if (gen50) {
        console.log(`\nGenesis 50 verses found: ${gen50.length}`);
        console.log(`Verse numbers: ${gen50.map(v => v.verse_number).join(', ')}`);
    }

    const { count } = await supabase.from('bible_verses').select('*', { count: 'exact', head: true });
    console.log(`\nTotal Verses in DB: ${count}`);

    if (count > 31000) {
        console.log('--- FINAL STATUS: SUCCESS ---');
    } else {
        console.log('--- FINAL STATUS: IN PROGRESS ---');
    }
}

verify().catch(console.error);
