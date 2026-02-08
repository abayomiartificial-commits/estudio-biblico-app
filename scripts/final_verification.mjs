import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function audit() {
    console.log('--- FINAL BIBLE AUDIT ---');

    const { data: books, error: bookError } = await supabase.from('bible_books').select('id, name').order('order_index');
    if (bookError) { console.error('Error:', bookError.message); return; }

    let grandTotal = 0;
    for (const book of books) {
        const { count, error } = await supabase
            .from('bible_verses')
            .select('id, bible_chapters!inner(book_id)', { count: 'exact', head: true })
            .eq('bible_chapters.book_id', book.id);

        if (error) {
            console.error(`Error counting ${book.name}:`, error.message);
        } else {
            console.log(`${book.name}: ${count || 0}`);
            grandTotal += (count || 0);
        }
    }

    console.log(`\nGRAND TOTAL: ${grandTotal}`);

    // Check first and last verses
    const { data: first } = await supabase.from('bible_verses').select('verse_text, bible_chapters!inner(chapter_number, bible_books!inner(name))').eq('bible_chapters.chapter_number', 1).eq('bible_chapters.bible_books.name', 'Génesis').eq('verse_number', 1).single();
    if (first) console.log(`\nFirst verse (Gen 1:1): ${first.verse_text}`);

    const { data: last } = await supabase.from('bible_verses').select('verse_text, bible_chapters!inner(chapter_number, bible_books!inner(name))').eq('bible_chapters.chapter_number', 22).eq('bible_chapters.bible_books.name', 'Apocalipsis').eq('verse_number', 21).single();
    if (last) console.log(`Last verse (Rev 22:21): ${last.verse_text}`);
}

audit();
