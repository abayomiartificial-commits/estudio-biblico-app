import { useState, useEffect } from 'react';
import { BookList } from '../components/Bible/BookList';
import { ChapterGrid } from '../components/Bible/ChapterGrid';
import { VerseList } from '../components/Bible/VerseList';
import { BibleSearch } from '../components/Bible/BibleSearch';
import { ChevronLeft, Info, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';

export type BibleView = 'books' | 'chapters' | 'verses';

export interface BibleSelection {
    bookId: string;
    bookName: string;
    chapterId: string;
    chapterNumber: number;
    view: BibleView;
}

interface BiblePageProps {
    initialSelection?: BibleSelection | null;
    onSelectionUsed?: () => void;
}

export function BiblePage({ initialSelection, onSelectionUsed }: BiblePageProps) {
    const [view, setView] = useState<BibleView>('books');
    const [selectedBook, setSelectedBook] = useState<{ id: string, name: string } | null>(null);
    const [selectedChapter, setSelectedChapter] = useState<{ id: string, number: number } | null>(null);
    const [chaptersInBook, setChaptersInBook] = useState<{ id: string, number: number }[]>([]);
    const [isSearchOpen, setIsSearchOpen] = useState(false);

    useEffect(() => {
        if (initialSelection) {
            setView(initialSelection.view);
            setSelectedBook({ id: initialSelection.bookId, name: initialSelection.bookName });
            setSelectedChapter({ id: initialSelection.chapterId, number: initialSelection.chapterNumber });
            if (onSelectionUsed) onSelectionUsed();
        }
    }, [initialSelection, onSelectionUsed]);

    useEffect(() => {
        if (selectedBook) {
            async function fetchChapters() {
                const { data } = await supabase
                    .from('bible_chapters')
                    .select('id, chapter_number')
                    .eq('book_id', selectedBook!.id)
                    .order('chapter_number');
                if (data) setChaptersInBook(data.map(c => ({ id: c.id, number: c.chapter_number })));
            }
            fetchChapters();
        }
    }, [selectedBook]);

    const handleBookSelect = (book: { id: string, name: string }) => {
        setSelectedBook(book);
        setView('chapters');
    };

    const handleChapterSelect = (chapter: { id: string, number: number }) => {
        setSelectedChapter(chapter);
        setView('verses');
    };

    const handleNextChapter = () => {
        if (!selectedChapter) return;
        const currentIndex = chaptersInBook.findIndex(c => c.id === selectedChapter.id);
        if (currentIndex < chaptersInBook.length - 1) {
            setSelectedChapter(chaptersInBook[currentIndex + 1]);
        }
    };

    const handlePrevChapter = () => {
        if (!selectedChapter) return;
        const currentIndex = chaptersInBook.findIndex(c => c.id === selectedChapter.id);
        if (currentIndex > 0) {
            setSelectedChapter(chaptersInBook[currentIndex - 1]);
        }
    };

    const goBack = () => {
        if (view === 'verses') setView('chapters');
        else if (view === 'chapters') setView('books');
    };

    return (
        <div className="max-w-lg mx-auto pb-24 min-h-screen flex flex-col">
            <header className="sticky top-0 bg-brand-cream/80 backdrop-blur-xl z-20 px-5 py-4 border-b border-brand-gold/10">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        {view !== 'books' && (
                            <button onClick={goBack} className="p-2 -ml-2 text-brand-sepia/70 hover:bg-brand-gold/10 rounded-full transition-colors">
                                <ChevronLeft size={24} />
                            </button>
                        )}
                        <div>
                            <h1 className="text-xl font-bold font-serif italic text-brand-sepia leading-tight">
                                {view === 'books' ? 'Santa Biblia' : selectedBook?.name}
                            </h1>
                            {view === 'verses' && selectedChapter && (
                                <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-brand-gold -mt-0.5">
                                    Capítulo {selectedChapter.number}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => setIsSearchOpen(true)}
                            className="p-2 text-brand-sepia/50 hover:bg-brand-gold/10 rounded-full transition-colors"
                        >
                            <Search size={22} />
                        </button>
                        {view === 'books' && (
                            <button className="p-2 text-brand-sepia/30">
                                <Info size={20} />
                            </button>
                        )}
                    </div>
                </div>
            </header>

            <div className="flex-1 px-5 py-6">
                {view === 'books' && <BookList onSelect={handleBookSelect} />}
                {view === 'chapters' && selectedBook && (
                    <ChapterGrid bookId={selectedBook.id} onSelect={handleChapterSelect} />
                )}
                {view === 'verses' && selectedChapter && (
                    <VerseList
                        chapterId={selectedChapter.id}
                        onNextChapter={handleNextChapter}
                        onPrevChapter={handlePrevChapter}
                    />
                )}
            </div>

            <BibleSearch
                isOpen={isSearchOpen}
                onClose={() => setIsSearchOpen(false)}
                onSelectVerse={(selection) => {
                    setView(selection.view);
                    setSelectedBook({ id: selection.bookId, name: selection.bookName });
                    setSelectedChapter({ id: selection.chapterId, number: selection.chapterNumber });
                    setIsSearchOpen(false);
                }}
            />
        </div>
    );
}
