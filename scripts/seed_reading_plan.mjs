import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5NjYwNjIsImV4cCI6MjA4NTU0MjA2Mn0.RCcMahD-S0hdGNWuiZLfwV-Gwp5D53jizeovCsJiSpg';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function seed() {
    console.log('--- Starting Reading Plan Seeding ---');

    // 1. Create a Plan
    const { data: plan, error: planError } = await supabase
        .from('reading_plans')
        .insert([{
            name: 'Nuevo Testamento en 30 Días',
            description: 'Un recorrido intensivo por los Evangelios, Hechos y las Epístolas.',
            total_days: 30
        }])
        .select()
        .single();

    if (planError) {
        console.error('Error creating plan:', planError.message);
        return;
    }

    console.log('Created Plan:', plan.name);

    // 2. Fetch some chapters for the first few days
    // We'll map Matthew (Mateo) chapters 1-5 to days 1-5
    const { data: book } = await supabase
        .from('bible_books')
        .select('id, name')
        .eq('name', 'Mateo')
        .single();

    if (!book) {
        console.error('Mateo not found in database.');
        return;
    }

    const { data: chapters } = await supabase
        .from('bible_chapters')
        .select('id, chapter_number')
        .eq('book_id', book.id)
        .order('chapter_number')
        .limit(5);

    if (!chapters || chapters.length === 0) {
        console.error('No chapters found for Mateo.');
        return;
    }

    // 3. Create Days and Chapters
    for (let i = 0; i < chapters.length; i++) {
        const dayNumber = i + 1;
        const chapter = chapters[i];

        const { data: day, error: dayError } = await supabase
            .from('reading_plan_days')
            .insert([{ plan_id: plan.id, day_number: dayNumber }])
            .select()
            .single();

        if (dayError) {
            console.error(`Error creating day ${dayNumber}:`, dayError.message);
            continue;
        }

        const { error: linkError } = await supabase
            .from('reading_plan_chapters')
            .insert([{ day_id: day.id, chapter_id: chapter.id }]);

        if (linkError) {
            console.error(`Error linking chapter ${chapter.chapter_number} to day ${dayNumber}:`, linkError.message);
        } else {
            console.log(`Day ${dayNumber}: Mateo ${chapter.chapter_number} linked.`);
        }
    }

    console.log('--- Reading Plan Seeding Completed ---');
}

seed().catch(console.error);
