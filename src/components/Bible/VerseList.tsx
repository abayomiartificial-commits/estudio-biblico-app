import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Heart, Share2, Bookmark } from 'lucide-react';

interface Verse {
    id: string;
    verse_number: number;
    verse_text: string;
}

interface VerseListProps {
    chapterId: string;
    onNextChapter?: () => void;
    onPrevChapter?: () => void;
}

export function VerseList({ chapterId, onNextChapter, onPrevChapter }: VerseListProps) {
    const [verses, setVerses] = useState<Verse[]>([]);
    const [favorites, setFavorites] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(true);
    const [fontSize, setFontSize] = useState(() => localStorage.getItem('bible-font-size') || 'text-xl');

    useEffect(() => {
        const handleFontSizeChange = () => {
            setFontSize(localStorage.getItem('bible-font-size') || 'text-xl');
        };
        window.addEventListener('font-size-changed', handleFontSizeChange);
        return () => window.removeEventListener('font-size-changed', handleFontSizeChange);
    }, []);

    useEffect(() => {
        async function fetchData() {
            setLoading(true);

            // Fetch verses
            const { data: versesData, error: versesError } = await supabase
                .from('bible_verses')
                .select('id, verse_number, verse_text')
                .eq('chapter_id', chapterId)
                .order('verse_number');

            if (!versesError && versesData) {
                setVerses(versesData);

                // Fetch favorites for these verses
                const verseIds = versesData.map(v => v.id);
                const { data: favsData } = await supabase
                    .from('favorites')
                    .select('reference_id')
                    .eq('type', 'verse')
                    .in('reference_id', verseIds);

                if (favsData) {
                    setFavorites(new Set(favsData.map(f => f.reference_id)));
                }
            }
            setLoading(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        fetchData();
    }, [chapterId]);

    const toggleFavorite = async (verseId: string) => {
        const isFavorite = favorites.has(verseId);

        if (isFavorite) {
            const { error } = await supabase
                .from('favorites')
                .delete()
                .eq('type', 'verse')
                .eq('reference_id', verseId);

            if (!error) {
                const newFavs = new Set(favorites);
                newFavs.delete(verseId);
                setFavorites(newFavs);
            }
        } else {
            const { error } = await supabase
                .from('favorites')
                .insert([{ type: 'verse', reference_id: verseId }]);

            if (!error) {
                const newFavs = new Set(favorites);
                newFavs.add(verseId);
                setFavorites(newFavs);
            }
        }
    };

    if (loading) return (
        <div className="space-y-6 animate-pulse p-2">
            {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="h-4 bg-brand-gold/10 rounded w-full"></div>
            ))}
        </div>
    );

    return (
        <div className="space-y-8 pb-32 animate-in fade-in slide-in-from-bottom-2 duration-700">
            <div className="space-y-6">
                {verses.map(verse => (
                    <div key={verse.id} className="group relative">
                        <div className="flex gap-4">
                            <span className="shrink-0 font-bold text-xs mt-1.5 opacity-30 select-none tabular-nums">
                                {verse.verse_number}
                            </span>
                            <p className={`text-brand-sepia leading-[1.8] font-serif ${fontSize}`}>
                                {verse.verse_text}
                            </p>
                        </div>
                        <div className="flex gap-3 mt-3 opacity-0 group-hover:opacity-100 transition-opacity pl-8">
                            <button
                                onClick={() => toggleFavorite(verse.id)}
                                className={`p-1.5 transition-colors ${favorites.has(verse.id) ? 'text-brand-gold' : 'text-brand-sepia/40 hover:text-brand-gold'}`}
                            >
                                <Heart size={16} fill={favorites.has(verse.id) ? "currentColor" : "none"} />
                            </button>
                            <button className="p-1.5 text-brand-sepia/40 hover:text-brand-gold transition-colors">
                                <Bookmark size={16} />
                            </button>
                            <button className="p-1.5 text-brand-sepia/40 hover:text-brand-gold transition-colors">
                                <Share2 size={16} />
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {verses.length > 0 && (
                <div className="flex justify-between items-center pt-12 border-t border-brand-gold/10">
                    <button
                        onClick={onPrevChapter}
                        className="text-xs uppercase tracking-widest font-bold text-brand-sepia/40 hover:text-brand-gold transition-colors disabled:opacity-0"
                        disabled={!onPrevChapter}
                    >
                        ← Capítulo Anterior
                    </button>
                    <button
                        onClick={onNextChapter}
                        className="text-xs uppercase tracking-widest font-bold text-brand-sepia/40 hover:text-brand-gold transition-colors disabled:opacity-0"
                        disabled={!onNextChapter}
                    >
                        Siguiente Capítulo →
                    </button>
                </div>
            )}

            {verses.length === 0 && (
                <div className="text-center py-20 opacity-30">
                    <p className="font-serif italic text-lg">Este capítulo aún no ha sido cargado.</p>
                </div>
            )}
        </div>
    );
}
