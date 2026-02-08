import { useState, useEffect } from 'react';
import { BottomNav } from './components/BottomNav';
import { BiblePage, type BibleSelection } from './pages/Bible';
import { FavoritesPage } from './pages/Favorites';
import { ReadingPlanPage } from './pages/ReadingPlan';
import { SettingsPage } from './pages/Settings';
import { DevotionalModal } from './components/DevotionalModal';
import { supabase } from './lib/supabase';

interface VerseOfDay {
  text: string;
  reference: string;
  bookId: string;
  bookName: string;
  chapterId: string;
  chapterNumber: number;
}

interface Devotional {
  id: string;
  title: string;
  content: string;
  primary_verse?: {
    bible_chapters: {
      id: string;
      chapter_number: number;
      bible_books: {
        id: string;
        name: string;
      }
    }
  };
  practical_applications?: { id: string; instruction_text: string }[];
}

const FALLBACK_DEVOTIONAL: Devotional = {
  id: 'fallback',
  title: 'La Fidelidad en lo Poco',
  content: 'Hoy meditamos en cómo Dios valora nuestra constancia en las pequeñas tareas diarias. No es la magnitud de lo que hacemos, sino el amor con el que lo realizamos. Cuando somos fieles en lo poco, Dios nos prepara para mayores responsabilidades en Su Reino.',
  practical_applications: [
    { id: 'p1', instruction_text: 'Identifica una tarea pequeña que suelas postergar y hazla hoy con excelencia.' },
    { id: 'p2', instruction_text: 'Agradece a Dios por las oportunidades de servicio que tienes en tu entorno inmediato.' }
  ]
};

function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [verseOfDay, setVerseOfDay] = useState<VerseOfDay | null>(null);
  const [todayDevotional, setTodayDevotional] = useState<Devotional | null>(null);
  const [bibleNavParams, setBibleNavParams] = useState<BibleSelection | null>(null);
  const [isDevotionalModalOpen, setIsDevotionalModalOpen] = useState(false);
  const [loading, setLoading] = useState({ verse: true, devotional: true });

  useEffect(() => {
    async function fetchVerseOfDay() {
      try {
        setLoading(prev => ({ ...prev, verse: true }));
        const { count, error: countError } = await supabase
          .from('bible_verses')
          .select('*', { count: 'exact', head: true });

        if (countError || !count) throw countError;

        const randomOffset = Math.floor(Math.random() * count);

        const { data, error: fetchError } = await supabase
          .from('bible_verses')
          .select(`
            verse_text,
            verse_number,
            bible_chapters (
              id,
              chapter_number,
              bible_books (
                id,
                name
              )
            )
          `)
          .range(randomOffset, randomOffset)
          .single();

        if (fetchError || !data) throw fetchError;

        const v = data as any;
        setVerseOfDay({
          text: v.verse_text,
          reference: `${v.bible_chapters.bible_books.name} ${v.bible_chapters.chapter_number}:${v.verse_number}`,
          bookId: v.bible_chapters.bible_books.id,
          bookName: v.bible_chapters.bible_books.name,
          chapterId: v.bible_chapters.id,
          chapterNumber: v.bible_chapters.chapter_number
        });
      } catch (err) {
        console.error('Error fetching verse of the day:', err);
      } finally {
        setLoading(prev => ({ ...prev, verse: false }));
      }
    }

    async function fetchTodayDevotional() {
      try {
        setLoading(prev => ({ ...prev, devotional: true }));
        const today = new Date().toISOString().split('T')[0];

        const { data, error } = await supabase
          .from('devotionals')
          .select(`
            id,
            title,
            content,
            primary_verse_id,
            bible_verses (
              bible_chapters (
                id,
                chapter_number,
                bible_books (
                  id,
                  name
                )
              )
            ),
            practical_applications (
              id,
              instruction_text
            )
          `)
          .eq('publish_date', today)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          const d = data as any;
          setTodayDevotional({
            id: d.id,
            title: d.title,
            content: d.content,
            primary_verse: d.bible_verses,
            practical_applications: d.practical_applications
          });
        } else {
          setTodayDevotional(FALLBACK_DEVOTIONAL);
        }
      } catch (err) {
        console.error('Error fetching devotional:', err);
        setTodayDevotional(FALLBACK_DEVOTIONAL);
      } finally {
        setLoading(prev => ({ ...prev, devotional: false }));
      }
    }

    if (activeTab === 'home') {
      fetchVerseOfDay();
      fetchTodayDevotional();
    }
  }, [activeTab]);

  const navigateToBible = (selection: BibleSelection) => {
    setBibleNavParams(selection);
    setActiveTab('bible');
  };

  return (
    <div className="min-h-screen bg-brand-cream text-brand-sepia pb-24 selection:bg-brand-gold/20">
      <main>
        {activeTab === 'home' && (
          <div className="max-w-lg mx-auto px-5 py-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <header className="text-center mb-10">
              <h1 className="text-3xl font-bold italic font-serif opacity-90">Reina Valera 1960</h1>
            </header>

            <section
              onClick={() => verseOfDay && navigateToBible({
                bookId: verseOfDay.bookId,
                bookName: verseOfDay.bookName,
                chapterId: verseOfDay.chapterId,
                chapterNumber: verseOfDay.chapterNumber,
                view: 'verses'
              })}
              className="bg-white/50 p-7 rounded-[2rem] border border-brand-gold/20 shadow-sm relative overflow-hidden group hover:shadow-md transition-all cursor-pointer active:scale-[0.98]"
            >
              <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                <div className="w-32 h-32 bg-brand-gold rounded-full blur-3xl"></div>
              </div>
              <h2 className="text-[10px] uppercase tracking-[0.3em] text-brand-gold font-bold mb-5 flex items-center gap-2">
                <span className="w-1 h-1 rounded-full bg-brand-gold"></span>
                Versículo del Día
              </h2>
              {loading.verse ? (
                <div className="animate-pulse space-y-3">
                  <div className="h-4 bg-brand-gold/10 rounded w-3/4"></div>
                  <div className="h-4 bg-brand-gold/10 rounded w-full"></div>
                  <div className="h-4 bg-brand-gold/10 rounded w-1/2"></div>
                </div>
              ) : verseOfDay ? (
                <>
                  <p className="text-2xl font-serif italic leading-relaxed text-brand-sepia">
                    "{verseOfDay.text}"
                  </p>
                  <p className="mt-5 text-sm font-semibold text-brand-sepia/50 flex items-center justify-between">
                    {verseOfDay.reference}
                    <span className="bg-brand-gold/10 text-brand-gold px-2 py-0.5 rounded text-[10px] uppercase tracking-tighter">Leer Capítulo →</span>
                  </p>
                </>
              ) : (
                <p className="text-sm italic opacity-50">No se pudo cargar el versículo del día.</p>
              )}
            </section>

            <section className="bg-brand-sepia text-brand-cream p-7 rounded-[2rem] shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                <div className="w-40 h-40 bg-brand-gold rounded-full blur-3xl"></div>
              </div>
              <h2 className="text-[10px] uppercase tracking-[0.3em] text-brand-gold font-bold mb-5 flex items-center gap-2">
                <span className="w-1 h-1 rounded-full bg-brand-gold"></span>
                Devocional de Hoy
              </h2>
              {loading.devotional ? (
                <div className="animate-pulse space-y-3">
                  <div className="h-6 bg-brand-gold/20 rounded w-2/3"></div>
                  <div className="h-4 bg-brand-gold/10 rounded w-full"></div>
                  <div className="h-4 bg-brand-gold/10 rounded w-full"></div>
                </div>
              ) : todayDevotional ? (
                <>
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="text-xl font-bold mb-3 font-serif italic">{todayDevotional.title}</h3>
                    {todayDevotional.primary_verse && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const pv = todayDevotional.primary_verse!.bible_chapters;
                          navigateToBible({
                            bookId: pv.bible_books.id,
                            bookName: pv.bible_books.name,
                            chapterId: pv.id,
                            chapterNumber: pv.chapter_number,
                            view: 'verses'
                          });
                        }}
                        className="text-[10px] text-brand-gold border border-brand-gold/30 px-2 py-1 rounded-full hover:bg-brand-gold hover:text-brand-sepia transition-colors"
                      >
                        Referencia →
                      </button>
                    )}
                  </div>
                  <p className="text-brand-cream/80 leading-relaxed mb-6 line-clamp-3">
                    {todayDevotional.content}
                  </p>
                  <button
                    onClick={() => setIsDevotionalModalOpen(true)}
                    className="w-full py-4 bg-brand-gold text-brand-sepia font-bold rounded-2xl hover:bg-white transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg flex items-center justify-center gap-2"
                  >
                    Iniciar Aplicación Práctica
                  </button>
                </>
              ) : (
                <p className="text-sm italic opacity-50">No hay devocionales disponibles para hoy.</p>
              )}
            </section>
          </div>
        )}

        {activeTab === 'bible' && (
          <BiblePage
            initialSelection={bibleNavParams}
            onSelectionUsed={() => setBibleNavParams(null)}
          />
        )}
        {activeTab === 'favorites' && <FavoritesPage />}
        {activeTab === 'plan' && <ReadingPlanPage onNavigateToBible={navigateToBible} />}
        {activeTab === 'settings' && <SettingsPage />}
      </main>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

      {todayDevotional && (
        <DevotionalModal
          devotional={todayDevotional}
          isOpen={isDevotionalModalOpen}
          onClose={() => setIsDevotionalModalOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
