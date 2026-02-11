import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function purge() {
    console.log('--- Purging Database ---');

    console.log('Deleting verses...');
    const { error: vErr } = await supabase.from('bible_verses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (vErr) console.error('Error deleting verses:', vErr.message);
    else console.log('Verses deleted.');

    console.log('Deleting chapters...');
    const { error: cErr } = await supabase.from('bible_chapters').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (cErr) console.error('Error deleting chapters:', cErr.message);
    else console.log('Chapters deleted.');

    console.log('Purge complete.');
}

purge().catch(console.error);
