import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data: books } = await supabase.from('bible_books').select('id, name');
    const genId = books.find(b => b.name === 'Génesis')?.id;

    if (!genId) {
        console.log('Book Génesis not found');
        return;
    }

    const { data: chapters } = await supabase.from('bible_chapters')
        .select('id, chapter_number')
        .eq('book_id', genId)
        .order('chapter_number');

    console.log(`Found ${chapters.length} chapters for Genesis`);
    console.log('Chapter numbers:', chapters.map(c => c.chapter_number).join(', '));

    const chap1 = chapters.find(c => c.chapter_number === 1);
    if (!chap1) {
        console.log('Genesis Chapter 1 not found in DB');
    } else {
        const { data: verses } = await supabase.from('bible_verses')
            .select('verse_number, verse_text')
            .eq('chapter_id', chap1.id)
            .order('verse_number');

        console.log(`Found ${verses.length} verses for Genesis 1`);
        if (verses.length > 0) {
            console.log('Genesis 1:1:', verses[0].verse_text);
        }
    }
}

check().catch(console.error);
