import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5NjYwNjIsImV4cCI6MjA4NTU0MjA2Mn0.RCcMahD-S0hdGNWuiZLfwV-Gwp5D53jizeovCsJiSpg';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function check() {
    console.log('--- Database Status Check ---');

    const { count: bookCount } = await supabase.from('bible_books').select('*', { count: 'exact', head: true });
    console.log(`Books: ${bookCount}`);

    const { count: chapterCount } = await supabase.from('bible_chapters').select('*', { count: 'exact', head: true });
    console.log(`Chapters: ${chapterCount}`);

    const { count: verseCount } = await supabase.from('bible_verses').select('*', { count: 'exact', head: true });
    console.log(`Verses: ${verseCount}`);

    const { count: devCount } = await supabase.from('devotionals').select('*', { count: 'exact', head: true });
    console.log(`Devotionals: ${devCount}`);
}

check().catch(console.error);
