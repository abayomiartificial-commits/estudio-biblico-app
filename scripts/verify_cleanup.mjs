import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6ImFub24iLCJpYXQiOjE3Njk5NjYwNjIsImV4cCI6MjA4NTU0MjA2Mn0.RCcMahD-S0hdGNWuiZLfwV-Gwp5D53jizeovCsJiSpg';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function verify() {
    console.log('--- Verification Report ---');

    // 1. Check total counts
    const { count: totalVerses } = await supabase.from('bible_verses').select('*', { count: 'exact', head: true });
    console.log(`Total verses in DB: ${totalVerses}`);

    // 2. Check specific "dirty" verses from user images
    // Genesis 1:28, Genesis 2:25
    const { data: b } = await supabase.from('bible_books').select('id').eq('name', 'Génesis').single();
    if (b) {
        const { data: c1 } = await supabase.from('bible_chapters').select('id').eq('book_id', b.id).eq('chapter_number', 1).single();
        if (c1) {
            const { data: v1_28 } = await supabase.from('bible_verses').select('verse_text').eq('chapter_id', c1.id).eq('verse_number', 28).single();
            console.log('\nGénesis 1:28:');
            console.log(v1_28 ? v1_28.verse_text : 'NOT FOUND');
        }

        const { data: c2 } = await supabase.from('bible_chapters').select('id').eq('book_id', b.id).eq('chapter_number', 2).single();
        if (c2) {
            const { data: v2_25 } = await supabase.from('bible_verses').select('verse_text').eq('chapter_id', c2.id).eq('verse_number', 25).single();
            console.log('\nGénesis 2:25:');
            console.log(v2_25 ? v2_25.verse_text : 'NOT FOUND');
        }
    }

    // 3. Check some other random verses to ensure quality
    const { data: someVerses } = await supabase.from('bible_verses').select('verse_text').limit(3);
    console.log('\nRandom Samples:');
    someVerses.forEach(v => console.log(`- ${v.verse_text}`));
}

verify().catch(console.error);
