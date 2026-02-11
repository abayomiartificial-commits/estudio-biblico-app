import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function totalPurge() {
    console.log('--- Total Purge ---');

    console.log('Deleting practical_applications...');
    await supabase.from('practical_applications').delete().neq('id', '00000000-0000-0000-0000-000000000000');

    console.log('Deleting devotionals...');
    await supabase.from('devotionals').delete().neq('id', '00000000-0000-0000-0000-000000000000');

    console.log('Deleting favorites...');
    await supabase.from('favorites').delete().neq('id', '00000000-0000-0000-0000-000000000000');

    console.log('Deleting bible_verses...');
    await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');

    console.log('Deleting bible_chapters...');
    await supabase.from('bible_chapters').delete().neq('id', '00000000-0000-0000-0000-000000000000');

    console.log('Total purge complete.');
}

totalPurge().catch(console.error);
