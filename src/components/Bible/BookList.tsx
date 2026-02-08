import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

interface Book {
    id: string;
    name: string;
    testament: 'Old' | 'New';
}

interface BookListProps {
    onSelect: (book: { id: string, name: string }) => void;
}

export function BookList({ onSelect }: BookListProps) {
    const [books, setBooks] = useState<Book[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchBooks() {
            const { data, error } = await supabase
                .from('bible_books')
                .select('id, name, testament')
                .order('order_index');

            if (!error && data) {
                setBooks(data);
            }
            setLoading(false);
        }
        fetchBooks();
    }, []);

    if (loading) return <div className="text-center py-10 opacity-50">Cargando libros...</div>;

    const oldTestament = books.filter(b => b.testament === 'Old');
    const newTestament = books.filter(b => b.testament === 'New');

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <section>
                <h2 className="text-xs uppercase tracking-[0.2em] text-brand-gold font-bold mb-4">Antiguo Testamento</h2>
                <div className="grid grid-cols-1 gap-2">
                    {oldTestament.map(book => (
                        <button
                            key={book.id}
                            onClick={() => onSelect({ id: book.id, name: book.name })}
                            className="text-left p-4 rounded-2xl bg-white/40 border border-brand-gold/10 hover:bg-white/60 transition-colors font-medium text-brand-sepia"
                        >
                            {book.name}
                        </button>
                    ))}
                </div>
            </section>

            <section>
                <h2 className="text-xs uppercase tracking-[0.2em] text-brand-gold font-bold mb-4">Nuevo Testamento</h2>
                <div className="grid grid-cols-1 gap-2">
                    {newTestament.map(book => (
                        <button
                            key={book.id}
                            onClick={() => onSelect({ id: book.id, name: book.name })}
                            className="text-left p-4 rounded-2xl bg-white/40 border border-brand-gold/10 hover:bg-white/60 transition-colors font-medium text-brand-sepia"
                        >
                            {book.name}
                        </button>
                    ))}
                </div>
            </section>
        </div>
    );
}
