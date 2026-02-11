import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function purge() {
    console.log('--- Purge Retry ---');

    console.log('Counting verses...');
    const { count: beforeCount } = await supabase.from('bible_verses').select('*', { count: 'exact', head: true });
    console.log(`Verses before: ${beforeCount}`);

    console.log('Attempting delete verses...');
    // Try a different predicate
    const { error: vErr } = await supabase.from('bible_verses').delete().gt('verse_number', -1);
    if (vErr) {
        console.error('FAILED to delete verses:', vErr);
    } else {
        console.log('Verses deleted successfully.');
    }

    console.log('Attempting delete chapters...');
    const { error: cErr } = await supabase.from('bible_chapters').delete().gt('chapter_number', -1);
    if (cErr) {
        console.error('FAILED to delete chapters:', cErr);
    } else {
        console.log('Chapters deleted successfully.');
    }

    const { count: afterCount } = await supabase.from('bible_verses').select('*', { count: 'exact', head: true });
    console.log(`Verses after: ${afterCount}`);
}

purge().catch(console.error);
