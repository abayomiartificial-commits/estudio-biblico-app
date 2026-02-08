import { useState, useEffect } from 'react';
import { Settings, Moon, Sun, Type, Trash2, Info } from 'lucide-react';

export function SettingsPage() {
    const [fontSize, setFontSize] = useState(() => localStorage.getItem('bible-font-size') || 'text-xl');

    useEffect(() => {
        localStorage.setItem('bible-font-size', fontSize);
        // Dispatch event so Bible reader can update
        window.dispatchEvent(new Event('font-size-changed'));
    }, [fontSize]);

    const resetProgress = () => {
        if (confirm('¿Estás seguro de que quieres borrar todo tu progreso y favoritos?')) {
            // Logic to clear localStorage or call Supabase deletes
            localStorage.clear();
            window.location.reload();
        }
    };

    return (
        <div className="max-w-lg mx-auto pb-24 px-5 py-8 animate-in fade-in duration-500">
            <header className="mb-10">
                <h1 className="text-3xl font-bold font-serif italic text-brand-sepia">Ajustes</h1>
                <p className="text-sm text-brand-sepia/50 mt-2">Personaliza tu experiencia de lectura</p>
            </header>

            <div className="space-y-6">
                {/* Font Size Section */}
                <section className="bg-white/60 p-6 rounded-[2rem] border border-brand-gold/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-4">
                        <Type className="text-brand-gold" size={20} />
                        <h2 className="font-bold text-sm uppercase tracking-widest text-brand-sepia/70">Tamaño de Fuente</h2>
                    </div>
                    <div className="flex gap-2">
                        {['text-sm', 'text-base', 'text-lg', 'text-xl', 'text-2xl'].map((size) => (
                            <button
                                key={size}
                                onClick={() => setFontSize(size)}
                                className={`flex-1 py-3 rounded-2xl border transition-all ${fontSize === size
                                        ? 'bg-brand-sepia text-brand-cream border-brand-sepia'
                                        : 'bg-white border-brand-gold/20 text-brand-sepia/50 hover:border-brand-gold'
                                    }`}
                            >
                                <span className={size}>A</span>
                            </button>
                        ))}
                    </div>
                </section>

                {/* Appearance Section */}
                <section className="bg-white/60 p-6 rounded-[2rem] border border-brand-gold/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-4">
                        <Sun className="text-brand-gold" size={20} />
                        <h2 className="font-bold text-sm uppercase tracking-widest text-brand-sepia/70">Vibras del Día</h2>
                    </div>
                    <div className="p-4 bg-brand-cream/50 rounded-2xl text-center italic text-brand-sepia/40 text-sm">
                        Modo Oscuro automático según sistema próximamente.
                    </div>
                </section>

                {/* Data Management Section */}
                <section className="bg-white/60 p-6 rounded-[2rem] border border-brand-gold/10 shadow-sm">
                    <div className="flex items-center gap-3 mb-4">
                        <Trash2 className="text-red-400" size={20} />
                        <h2 className="font-bold text-sm uppercase tracking-widest text-brand-sepia/70">Datos y Progreso</h2>
                    </div>
                    <button
                        onClick={resetProgress}
                        className="w-full py-4 bg-red-50 text-red-500 rounded-2xl font-bold text-sm hover:bg-red-100 transition-colors"
                    >
                        Borrar Datos Locales
                    </button>
                </section>

                {/* Info Section */}
                <section className="bg-brand-sepia text-brand-cream p-8 rounded-[2.5rem] shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                        <Info size={100} />
                    </div>
                    <div className="relative z-10">
                        <h3 className="text-xl font-serif italic mb-2">Estudio Bíblico</h3>
                        <p className="text-xs text-brand-cream/60 leading-relaxed uppercase tracking-tighter">Versión 1.0.2 - Premium Experience</p>
                        <div className="mt-6 pt-6 border-t border-white/10 flex justify-between items-center text-[10px] uppercase tracking-widest text-brand-gold font-bold">
                            <span>Reina Valera 1960</span>
                            <span>© 2026</span>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
