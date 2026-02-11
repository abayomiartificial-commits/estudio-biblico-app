import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6ImFub24iLCJpYXQiOjE3Njk5NjYwNjIsImV4cCI6MjA4NTU0MjA2Mn0.RCcMahD-S0hdGNWuiZLfwV-Gwp5D53jizeovCsJiSpg';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function list() {
    const { data, error } = await supabase.from('bible_books').select('name').order('order_index');
    if (error) console.error(error);
    else data.forEach(b => console.log(b.name));
}

list().catch(console.error);
