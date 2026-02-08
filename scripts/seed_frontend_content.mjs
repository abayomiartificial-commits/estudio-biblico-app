import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2OTk2NjA2MiwiZXhwIjoyMDg1NTQyMDYyfQ.mOhrGnqGeO2yiT2KHemJbLWJFSvqmiiRKALMjMXycqA';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function seed() {
    console.log('--- SEEDING FRONT-END CONTENT ---');

    // 1. Get some Chapters for the Reading Plan
    const { data: gospels } = await supabase
        .from('bible_books')
        .select('id, name')
        .in('name', ['Mateo', 'Marcos', 'Lucas', 'Juan'])
        .order('order_index');

    if (!gospels || gospels.length === 0) {
        console.error('Gospels not found. Ensure Bible is ingested.');
        return;
    }

    const { data: allGospelChapters } = await supabase
        .from('bible_chapters')
        .select('id, chapter_number, book_id')
        .in('book_id', gospels.map(g => g.id))
        .order('book_id')
        .order('chapter_number');

    if (!allGospelChapters || allGospelChapters.length === 0) {
        console.error('Gospel chapters not found.');
        return;
    }

    // 2. Create Reading Plan: "Los 4 Evangelios"
    console.log('Seeding Reading Plan...');
    try {
        const { data: plan, error: planErr } = await supabase
            .from('reading_plans')
            .upsert({
                name: 'Los 4 Evangelios',
                description: 'Un recorrido de 30 días por la vida y enseñanzas de Jesús.',
                total_days: 30
            }, { onConflict: 'name' })
            .select()
            .single();

        if (planErr) {
            console.warn('Plan Error (likely table missing):', planErr.message);
        } else if (plan) {
            // Clear existing days/chapters for this plan if any (to keep it clean)
            await supabase.from('reading_plan_days').delete().eq('plan_id', plan.id);

            // Map chapters to 30 days
            const chaptersPerDay = Math.ceil(allGospelChapters.length / 30);
            for (let day = 1; day <= 30; day++) {
                const { data: dayObj } = await supabase
                    .from('reading_plan_days')
                    .insert({ plan_id: plan.id, day_number: day })
                    .select()
                    .single();

                if (dayObj) {
                    const startIdx = (day - 1) * chaptersPerDay;
                    const endIdx = Math.min(startIdx + chaptersPerDay, allGospelChapters.length);
                    const dayChapters = allGospelChapters.slice(startIdx, endIdx);

                    if (dayChapters.length > 0) {
                        await supabase.from('reading_plan_chapters').insert(
                            dayChapters.map(c => ({ day_id: dayObj.id, chapter_id: c.id }))
                        );
                    }
                }
            }
            console.log('Reading Plan seeded.');
        }
    } catch (e) {
        console.warn('Reading Plan seeding failed:', e.message);
    }

    // 3. Seed Devotionals
    console.log('Seeding Devotionals...');
    // Find specific verses for devotionals
    const { data: v1 } = await supabase.from('bible_verses').select('id, verse_text, bible_chapters(chapter_number, bible_books(name))').eq('verse_number', 16).eq('bible_chapters.chapter_number', 3).eq('bible_chapters.bible_books.name', 'Juan').limit(1).single();
    const { data: v2 } = await supabase.from('bible_verses').select('id, verse_text').eq('verse_number', 3).eq('bible_chapters.chapter_number', 5).eq('bible_chapters.bible_books.name', 'Mateo').limit(1).single();
    const { data: v3 } = await supabase.from('bible_verses').select('id, verse_text').eq('verse_number', 9).eq('bible_chapters.chapter_number', 1).eq('bible_chapters.bible_books.name', 'Josu\u00E9').limit(1).single();

    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const dayAfter = new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];

    const sampleDevos = [
        {
            publish_date: today,
            title: 'El Sacrificio de Amor',
            content: 'La profundidad del amor de Dios se revela en Su entrega completa por nosotros. No hay mayor prueba de afecto que dar lo que m\u00E1s se valora por el bien de otros. Hoy meditamos en c\u00F3mo este sacrificio transforma nuestra perspectiva del valor personal.',
            primary_verse_id: v1?.id
        },
        {
            publish_date: tomorrow,
            title: 'El Reino de los Cielos',
            content: 'Jes\u00FAs nos ense\u00F1a que la verdadera riqueza comienza con un esp\u00EDritu humilde. Al reconocer nuestra necesidad de Dios, las puertas de Su Reino se abren de par en par. La humildad no es debilidad, sino la base de la verdadera fortaleza espiritual.',
            primary_verse_id: v2?.id
        },
        {
            publish_date: dayAfter,
            title: 'Valent\u00EDa en la Fe',
            content: 'Dios nos llama a ser valientes no porque seamos fuertes por nosotros mismos, sino porque \u00C9l est\u00E1 con nosotros. El miedo retrocede ante la presencia del Todopoderoso. Avanza hoy con la certeza de que no caminas solo.',
            primary_verse_id: v3?.id
        }
    ];

    for (const devo of sampleDevos) {
        const { data: devoObj, error: devoErr } = await supabase
            .from('devotionals')
            .upsert(devo, { onConflict: 'publish_date' })
            .select()
            .single();

        if (devoObj) {
            // Clear existing to avoid duplicates/conflict
            await supabase.from('practical_applications').delete().eq('devotional_id', devoObj.id);

            // Add practical apps
            await supabase.from('practical_applications').insert([
                { devotional_id: devoObj.id, instruction_text: 'Dedica 5 minutos hoy a agradecer por una bendici\u00F3n inesperada.' },
                { devotional_id: devoObj.id, instruction_text: 'Comparte una palabra de aliento con alguien que est\u00E9 pasando por un momento dif\u00EDcil.' }
            ]);
        }
    }
    console.log('Devotionals seeded.');

    console.log('--- SEEDING COMPLETE ---');
}

seed();
