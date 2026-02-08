import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

interface Chapter {
    id: string;
    chapter_number: number;
}

interface ChapterGridProps {
    bookId: string;
    onSelect: (chapter: { id: string, number: number }) => void;
}

export function ChapterGrid({ bookId, onSelect }: ChapterGridProps) {
    const [chapters, setChapters] = useState<Chapter[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchChapters() {
            const { data, error } = await supabase
                .from('bible_chapters')
                .select('id, chapter_number')
                .eq('book_id', bookId)
                .order('chapter_number');

            if (!error && data) {
                setChapters(data);
            }
            setLoading(false);
        }
        fetchChapters();
    }, [bookId]);

    if (loading) return <div className="text-center py-10 opacity-50">Cargando capítulos...</div>;

    return (
        <div className="grid grid-cols-5 gap-3 animate-in fade-in zoom-in-95 duration-500">
            {chapters.map(chapter => (
                <button
                    key={chapter.id}
                    onClick={() => onSelect({ id: chapter.id, number: chapter.chapter_number })}
                    className="aspect-square flex items-center justify-center rounded-2xl bg-white/40 border border-brand-gold/10 hover:bg-brand-gold/10 transition-colors font-bold text-brand-sepia"
                >
                    {chapter.chapter_number}
                </button>
            ))}
        </div>
    );
}
