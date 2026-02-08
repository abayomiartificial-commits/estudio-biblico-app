import { createClient } from '@supabase/supabase-js';

const supabase = createClient('https://eiehsflnkqlafnpqrbfa.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA');

async function verify() {
    const chapterId = 'd002b9cb-ae63-4162-be5b-a65cb2b6c25c'; // Genesis 24
    const { data, error } = await supabase
        .from('bible_verses')
        .select('verse_number, verse_text')
        .eq('chapter_id', chapterId)
        .in('verse_number', [14, 15, 16])
        .order('verse_number');

    if (error) {
        console.error('Error fetching verses:', error);
        return;
    }

    console.log('--- VERIFICATION RESULTS (GENESIS 24) ---');
    console.log(JSON.stringify(data, null, 2));
}

verify();
