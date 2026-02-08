import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://eiehsflnkqlafnpqrbfa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpZWhzZmxua3FsYWZucHFyYmZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5NjYwNjIsImV4cCI6MjA4NTU0MjA2Mn0.RCcMahD-S0hdGNWuiZLfwV-Gwp5D53jizeovCsJiSpg';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const devotionals = [
    {
        publish_date: '2026-02-03',
        title: 'Caminando en la Luz',
        content: 'En un mundo que a menudo se siente oscuro y confuso, la Palabra de Dios es una lámpara para nuestros pies. Hoy recordamos que no estamos solos; el Espíritu Santo nos guía a toda verdad si estamos dispuestos a escuchar.',
        applications: [
            'Dedica 10 minutos de silencio absoluto hoy para escuchar la voz de Dios.',
            'Identifica un área de tu vida donde necesites claridad y pide guía específica.'
        ]
    },
    {
        publish_date: '2026-02-04',
        title: 'El Poder de la Gracia',
        content: 'La gracia no es solo el perdón por nuestros errores pasados, sino el poder para vivir una vida nueva hoy. Dios no te pide que seas perfecto por tu cuenta, sino que dependas de Su fuerza infinita.',
        applications: [
            'Perdónate a ti mismo por un error reciente y entrégaselo a Dios.',
            'Extiende gracia a alguien que te haya molestado hoy, recordando cuánto se te ha perdonado.'
        ]
    },
    {
        publish_date: '2026-02-05',
        title: 'Construyendo sobre la Roca',
        content: 'Nuestra fe se pone a prueba cuando llegan las tormentas de la vida. Si nuestra base está en las promesas inmutables de Dios, no seremos conmovidos. La constancia en la oración es el cemento que fortalece nuestra estructura espiritual.',
        applications: [
            'Lee Salmo 62 y medita en Dios como tu Roca.',
            'Refuerza tu hábito de oración matutina antes de revisar redes sociales.'
        ]
    }
];

async function seed() {
    console.log('--- Starting Devotional Seeding ---');

    for (const dev of devotionals) {
        console.log(`Inserting: ${dev.title} (${dev.publish_date})...`);

        // Insert Devotional
        const { data: insertedDev, error: devError } = await supabase
            .from('devotionals')
            .insert([{
                publish_date: dev.publish_date,
                title: dev.title,
                content: dev.content
            }])
            .select()
            .single();

        if (devError) {
            console.error(`Error inserting devotional ${dev.title}:`, devError.message);
            continue;
        }

        console.log(`Successfully inserted devotional: ${insertedDev.id}`);

        // Insert Practical Applications
        const apps = dev.applications.map(text => ({
            devotional_id: insertedDev.id,
            instruction_text: text
        }));

        const { error: appError } = await supabase
            .from('practical_applications')
            .insert(apps);

        if (appError) {
            console.error(`Error inserting applications for ${dev.title}:`, appError.message);
        } else {
            console.log(`Successfully inserted ${apps.length} applications.`);
        }
    }

    console.log('--- Seeding Completed ---');
}

seed().catch(console.error);
