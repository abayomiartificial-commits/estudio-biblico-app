import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { Search, X, ChevronRight, BookOpen } from 'lucide-react';

interface SearchResult {
    verse_text: string;
    verse_number: number;
    book_name: string;
    book_id: string;
    chapter_number: number;
    chapter_id: string;
}

interface BibleSearchProps {
    isOpen: boolean;
    onClose: () => void;
    onSelectVerse: (selection: any) => void;
}

export function BibleSearch({ isOpen, onClose, onSelectVerse }: BibleSearchProps) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [loading, setLoading] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            if (query.length >= 3) {
                handleSearch();
            } else {
                setResults([]);
            }
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [query]);

    async function handleSearch() {
        setLoading(true);
        const { data } = await supabase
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
            .ilike('verse_text', `%${query}%`)
            .limit(20);

        if (data) {
            const formatted: SearchResult[] = data.map((v: any) => ({
                verse_text: v.verse_text,
                verse_number: v.verse_number,
                book_name: v.bible_chapters.bible_books.name,
                book_id: v.bible_chapters.bible_books.id,
                chapter_number: v.bible_chapters.chapter_number,
                chapter_id: v.bible_chapters.id
            }));
            setResults(formatted);
        }
        setLoading(false);
    }

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-brand-cream z-[100] flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Search Header */}
            <div className="px-5 py-4 border-b border-brand-gold/10 flex items-center gap-4 bg-white/80 backdrop-blur-xl">
                <div className="flex-1 relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-gold" size={20} />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar palabras o frases..."
                        className="w-full bg-brand-cream/50 border-none rounded-2xl py-3.5 pl-12 pr-4 text-brand-sepia placeholder:text-brand-sepia/30 focus:ring-2 focus:ring-brand-gold/20 transition-all font-serif italic"
                    />
                </div>
                <button
                    onClick={onClose}
                    className="p-3 text-brand-sepia/50 hover:bg-brand-gold/10 rounded-2xl transition-colors"
                >
                    <X size={24} />
                </button>
            </div>

            {/* Results Area */}
            <div className="flex-1 overflow-y-auto px-5 py-6">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 opacity-30">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-gold mb-4"></div>
                        <p className="text-sm">Buscando en las Escrituras...</p>
                    </div>
                ) : query.length > 0 && query.length < 3 ? (
                    <div className="text-center py-10 opacity-30 italic text-sm">
                        Escribe al menos 3 letras para buscar
                    </div>
                ) : results.length > 0 ? (
                    <div className="space-y-4">
                        <h2 className="text-[10px] uppercase tracking-[0.3em] text-brand-gold font-bold mb-6 flex items-center gap-2">
                            <span className="w-1 h-1 rounded-full bg-brand-gold"></span>
                            Resultados ({results.length})
                        </h2>
                        {results.map((result, idx) => (
                            <div
                                key={idx}
                                onClick={() => onSelectVerse({
                                    bookId: result.book_id,
                                    bookName: result.book_name,
                                    chapterId: result.chapter_id,
                                    chapterNumber: result.chapter_number,
                                    view: 'verses'
                                })}
                                className="bg-white p-5 rounded-3xl border border-brand-gold/10 shadow-sm hover:shadow-md hover:border-brand-gold/30 transition-all cursor-pointer group active:scale-[0.98]"
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <p className="text-[10px] uppercase font-bold tracking-widest text-brand-gold">
                                        {result.book_name} {result.chapter_number}:{result.verse_number}
                                    </p>
                                    <ChevronRight size={16} className="text-brand-gold/30 group-hover:translate-x-1 transition-transform" />
                                </div>
                                <p className="text-brand-sepia leading-relaxed font-serif italic line-clamp-2">
                                    "{result.verse_text}"
                                </p>
                            </div>
                        ))}
                    </div>
                ) : query.length >= 3 ? (
                    <div className="text-center py-20 opacity-30">
                        <BookOpen size={48} className="mx-auto mb-4 opacity-10" />
                        <p className="text-sm italic">No se encontraron versículos con "{query}"</p>
                    </div>
                ) : (
                    <div className="text-center py-20 opacity-20">
                        <Search size={48} className="mx-auto mb-4 opacity-10" />
                        <p className="text-sm">Escribe una palabra para empezar tu búsqueda</p>
                    </div>
                )}
            </div>
        </div>
    );
}
