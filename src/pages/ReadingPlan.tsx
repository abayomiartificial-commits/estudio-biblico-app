import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { CheckCircle2, Circle, ChevronRight, BookOpen } from 'lucide-react';

interface ReadingPlan {
    id: string;
    name: string;
    description: string;
    total_days: number;
}

interface DailyReading {
    day_number: number;
    book_name: string;
    chapter_number: number;
    chapter_id: string;
    book_id: string;
    is_completed: boolean;
}

interface ReadingPlanPageProps {
    onNavigateToBible: (params: any) => void;
}

export function ReadingPlanPage({ onNavigateToBible }: ReadingPlanPageProps) {
    const [plans, setPlans] = useState<ReadingPlan[]>([]);
    const [selectedPlan, setSelectedPlan] = useState<ReadingPlan | null>(null);
    const [dailyReadings, setDailyReadings] = useState<DailyReading[]>([]);
    const [loading, setLoading] = useState(true);
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        fetchPlans();
    }, []);

    useEffect(() => {
        if (selectedPlan) {
            fetchDailyReadings(selectedPlan.id);
        }
    }, [selectedPlan]);

    async function fetchPlans() {
        setLoading(true);
        const { data } = await supabase.from('reading_plans').select('*');
        if (data && data.length > 0) {
            setPlans(data);
            setSelectedPlan(data[0]);
        }
        setLoading(false);
    }

    async function fetchDailyReadings(planId: string) {
        setLoading(true);
        // This query fetches days, their chapters, and checks progress
        const { data } = await supabase
            .from('reading_plan_days')
            .select(`
                day_number,
                reading_plan_chapters (
                    bible_chapters (
                        id,
                        chapter_number,
                        bible_books (
                            id,
                            name
                        )
                    )
                )
            `)
            .eq('plan_id', planId)
            .order('day_number');

        if (data) {
            // Check user progress
            const { data: progressData } = await supabase
                .from('user_plan_progress')
                .select('chapter_id');

            const completedChapterIds = new Set(progressData?.map(p => p.chapter_id) || []);

            const formatted: DailyReading[] = data.flatMap(day =>
                day.reading_plan_chapters.map((rpc: any) => ({
                    day_number: day.day_number,
                    book_name: rpc.bible_chapters.bible_books.name,
                    chapter_number: rpc.bible_chapters.chapter_number,
                    chapter_id: rpc.bible_chapters.id,
                    book_id: rpc.bible_chapters.bible_books.id,
                    is_completed: completedChapterIds.has(rpc.bible_chapters.id)
                }))
            );

            setDailyReadings(formatted);

            // Calculate progress
            const completed = formatted.filter(r => r.is_completed).length;
            const total = formatted.length;
            setProgress(total > 0 ? Math.round((completed / total) * 100) : 0);
        }
        setLoading(false);
    }

    async function toggleProgress(reading: DailyReading) {
        if (reading.is_completed) {
            await supabase
                .from('user_plan_progress')
                .delete()
                .eq('chapter_id', reading.chapter_id);
        } else {
            await supabase
                .from('user_plan_progress')
                .insert([{ chapter_id: reading.chapter_id }]);
        }
        if (selectedPlan) fetchDailyReadings(selectedPlan.id);
    }

    if (loading && dailyReadings.length === 0) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-gold"></div>
            </div>
        );
    }

    return (
        <div className="max-w-lg mx-auto pb-24 px-5 py-8 animate-in fade-in duration-500">
            <header className="mb-10 text-center">
                <h1 className="text-3xl font-bold italic font-serif text-brand-sepia mb-2">Mi Plan</h1>
                {selectedPlan && (
                    <p className="text-brand-sepia/50 text-sm">{selectedPlan.name}</p>
                )}
            </header>

            {/* Progress Card */}
            <div className="bg-brand-sepia text-brand-cream p-8 rounded-[2.5rem] shadow-xl mb-10 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <BookOpen size={100} />
                </div>
                <div className="relative z-10">
                    <div className="flex justify-between items-end mb-4">
                        <div>
                            <span className="text-4xl font-bold font-serif italic">{progress}%</span>
                            <p className="text-[10px] uppercase tracking-widest text-brand-gold font-bold mt-1">PROGRESO TOTAL</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-brand-cream/60">Lecturas completadas</p>
                            <p className="font-bold text-brand-gold">
                                {dailyReadings.filter(r => r.is_completed).length} / {dailyReadings.length}
                            </p>
                        </div>
                    </div>
                    <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-brand-gold transition-all duration-1000 ease-out"
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                </div>
            </div>

            {/* Daily Schedule */}
            <div className="space-y-4">
                <h2 className="text-[10px] uppercase tracking-[0.3em] text-brand-gold font-bold mb-6 flex items-center gap-2">
                    <span className="w-1 h-1 rounded-full bg-brand-gold"></span>
                    Cronograma Diario
                </h2>

                {dailyReadings.length === 0 ? (
                    <div className="text-center py-10 opacity-40 italic">
                        No hay lecturas asignadas aún.
                    </div>
                ) : (
                    dailyReadings.map((reading, idx) => (
                        <div
                            key={`${reading.chapter_id}-${idx}`}
                            className={`group flex items-center justify-between p-5 rounded-3xl border transition-all ${reading.is_completed
                                ? 'bg-white/30 border-brand-gold/10'
                                : 'bg-white/60 border-brand-gold/20 hover:border-brand-gold/40 shadow-sm'
                                }`}
                        >
                            <div className="flex items-center gap-4">
                                <button
                                    onClick={() => toggleProgress(reading)}
                                    className={`transition-colors ${reading.is_completed ? 'text-brand-gold' : 'text-brand-sepia/20 hover:text-brand-sepia/40'}`}
                                >
                                    {reading.is_completed ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                                </button>
                                <div>
                                    <p className={`text-xs ${reading.is_completed ? 'text-brand-sepia/40' : 'text-brand-gold font-bold uppercase tracking-widest'}`}>
                                        DÍA {reading.day_number}
                                    </p>
                                    <h3 className={`font-serif text-lg ${reading.is_completed ? 'text-brand-sepia/30 line-through' : 'text-brand-sepia font-bold'}`}>
                                        {reading.book_name} {reading.chapter_number}
                                    </h3>
                                </div>
                            </div>
                            <button
                                onClick={() => onNavigateToBible({
                                    bookId: reading.book_id,
                                    bookName: reading.book_name,
                                    chapterId: reading.chapter_id,
                                    chapterNumber: reading.chapter_number,
                                    view: 'verses'
                                })}
                                className="p-3 bg-brand-cream rounded-2xl text-brand-sepia/40 group-hover:text-brand-gold transition-all group-hover:scale-110"
                            >
                                <ChevronRight size={20} />
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
