import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6ImFub24iLCJpYXQiOjE3Njk5NjYwNjIsImV4cCI6MjA4NTU0MjA2Mn0.RCcMahD-S0hdGNWuiZLfwV-Gwp5D53jizeovCsJiSpg';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function check() {
    const { data: books } = await supabase.from('bible_books').select('id, name');

    for (const bookName of ['Génesis', 'Éxodo']) {
        const book = books.find(b => b.name === bookName);
        if (!book) continue;

        console.log(`\n--- ${bookName} ---`);
        const { data: chapters } = await supabase.from('bible_chapters').select('id, chapter_number').eq('book_id', book.id).order('chapter_number');

        for (const chap of chapters.slice(0, 3)) {
            const { count } = await supabase.from('bible_verses').select('id', { count: 'exact', head: true }).eq('chapter_id', chap.id);
            console.log(`Chapter ${chap.chapter_number}: ${count} verses`);
        }
    }
}

check().catch(console.error);
