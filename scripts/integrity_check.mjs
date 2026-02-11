import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function check() {
    const { data: books } = await supabase.from('bible_books').select('id, name').order('order_index');

    console.log('--- Bible Integrity Check ---');
    console.log('| Book | Chapters | Verses | Expected Verses (approx) |');
    console.log('|------|----------|--------|--------------------------|');

    const expected = {
        'Génesis': 1533, 'Éxodo': 1213, 'Levítico': 859, 'Números': 1288, 'Deuteronomio': 959
    };

    for (const book of books) {
        const { count: chapters } = await supabase.from('bible_chapters').select('id', { count: 'exact', head: true }).eq('book_id', book.id);
        const { count: verses } = await supabase.from('bible_verses').select('id', { count: 'exact', head: true }).in('chapter_id',
            (await supabase.from('bible_chapters').select('id').eq('book_id', book.id)).data.map(c => c.id)
        );

        console.log(`| ${book.name} | ${chapters} | ${verses} | ${expected[book.name] || '-'} |`);
    }
}

check().catch(console.error);
