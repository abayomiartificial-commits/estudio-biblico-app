import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6ImFub24iLCJpYXQiOjE3Njk5NjYwNjIsImV4cCI6MjA4NTU0MjA2Mn0.RCcMahD-S0hdGNWuiZLfwV-Gwp5D53jizeovCsJiSpg';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function validate() {
    console.log('--- Final Validation ---');

    const { data: book } = await supabase.from('bible_books').select('id').eq('name', 'Génesis').single();
    
    // Check Gen 1:28
    const { data: chap1 } = await supabase.from('bible_chapters').select('id').eq('book_id', book.id).eq('chapter_number', 1).single();
    const { data: v1_28 } = await supabase.from('bible_verses').select('verse_text').eq('chapter_id', chap1.id).eq('verse_number', 28).single();
    console.log('\nGénesis 1:28:');
    console.log(v1_28.verse_text);

    // Check Gen 2:25
    const { data: chap2 } = await supabase.from('bible_chapters').select('id').eq('book_id', book.id).eq('chapter_number', 2).single();
    const { data: v2_25 } = await supabase.from('bible_verses').select('verse_text').eq('chapter_id', chap2.id).eq('verse_number', 25).single();
    console.log('\nGénesis 2:25:');
    console.log(v2_25.verse_text);
    
    console.log('\n--- End of Validation ---');
}

validate().catch(console.error);
