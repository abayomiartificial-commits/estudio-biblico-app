import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data: book } = await supabase.from('bible_books').select('id').eq('name', 'Génesis').single();
    const { data: chap } = await supabase.from('bible_chapters').select('id').eq('book_id', book.id).eq('chapter_number', 1).single();
    const { data: verses } = await supabase.from('bible_verses').select('verse_number, verse_text').eq('chapter_id', chap.id).order('verse_number');

    console.log(`Génesis 1 has ${verses.length} verses.`);
    console.log('Sequence:', verses.map(v => v.verse_number).join(', '));

    // Check for gaps
    for (let i = 1; i <= 31; i++) {
        if (!verses.find(v => v.verse_number === i)) {
            console.log(`MISSING: Verse ${i}`);
        }
    }
}

check().catch(console.error);
