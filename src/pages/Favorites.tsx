import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Heart } from 'lucide-react';

interface FavoriteVerse {
    id: string; // favorite record id
    verse_id: string;
    text: string;
    book: string;
    chapter: number;
    verse: number;
}

export function FavoritesPage() {
    const [favorites, setFavorites] = useState<FavoriteVerse[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchFavorites();
    }, []);

    const fetchFavorites = async () => {
        setLoading(true);
        const { data: favs, error: favsError } = await supabase
            .from('favorites')
            .select('*')
            .eq('type', 'verse')
            .order('created_at', { ascending: false });

        if (!favsError && favs && favs.length > 0) {
            const verseIds = favs.map(f => f.reference_id);
            const { data: verses, error: versesError } = await supabase
                .from('bible_verses')
                .select(`
                    id,
                    verse_text,
                    verse_number,
                    bible_chapters (
                        chapter_number,
                        bible_books (
                            name
                        )
                    )
                `)
                .in('id', verseIds);

            if (!versesError && verses) {
                const formatted = favs.map(f => {
                    const verse = (verses as any[]).find(v => v.id === f.reference_id);
                    if (!verse) return null;
                    return {
                        id: f.id,
                        verse_id: verse.id,
                        text: verse.verse_text,
                        book: verse.bible_chapters.bible_books.name,
                        chapter: verse.bible_chapters.chapter_number,
                        verse: verse.verse_number
                    };
                }).filter(f => f !== null) as FavoriteVerse[];
                setFavorites(formatted);
            }
        } else if (favs && favs.length === 0) {
            setFavorites([]);
        }
        setLoading(false);
    };

    const removeFavorite = async (favId: string) => {
        // Optimistic update
        const removedFav = favorites.find(f => f.id === favId);
        setFavorites(prev => prev.filter(f => f.id !== favId));

        const { error } = await supabase
            .from('favorites')
            .delete()
            .eq('id', favId);

        if (error) {
            // Revert if error
            if (removedFav) setFavorites(prev => [removedFav, ...prev]);
            console.error('Error removing favorite:', error);
        }
    };

    return (
        <div className="max-w-lg mx-auto pb-24 min-h-screen flex flex-col px-5 animate-in fade-in duration-700">
            <header className="py-8">
                <h1 className="text-3xl font-bold font-serif italic text-brand-sepia">Mis Favoritos</h1>
                <p className="text-sm text-brand-sepia/50 mt-2">Versículos que has guardado para meditar</p>
            </header>

            {loading ? (
                <div className="space-y-6 animate-pulse">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-32 bg-brand-gold/10 rounded-[2rem] w-full"></div>
                    ))}
                </div>
            ) : favorites.length > 0 ? (
                <div className="space-y-4">
                    {favorites.map(fav => (
                        <div key={fav.id} className="bg-white/50 p-6 rounded-[2rem] border border-brand-gold/20 shadow-sm group hover:shadow-md transition-shadow">
                            <div className="flex justify-between items-start gap-4 mb-3">
                                <span className="text-[10px] uppercase tracking-widest font-bold text-brand-gold">
                                    {fav.book} {fav.chapter}:{fav.verse}
                                </span>
                                <button
                                    onClick={() => removeFavorite(fav.id)}
                                    className="p-1 text-brand-gold hover:text-brand-sepia transition-colors"
                                    title="Quitar de favoritos"
                                >
                                    <Heart size={18} fill="currentColor" />
                                </button>
                            </div>
                            <p className="text-brand-sepia font-serif italic leading-relaxed text-lg">
                                "{fav.text}"
                            </p>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center py-20 opacity-30 text-center">
                    <Heart size={48} className="mb-4" />
                    <p className="font-serif italic text-lg">Aún no tienes versículos favoritos.</p>
                    <p className="text-sm mt-2">Explora la Biblia y marca los que te inspiren.</p>
                </div>
            )}
        </div>
    );
}
