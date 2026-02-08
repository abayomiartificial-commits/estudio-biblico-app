import { X } from 'lucide-react';

interface PracticalApplication {
    id: string;
    instruction_text: string;
}

interface Devotional {
    id: string;
    title: string;
    content: string;
    practical_applications?: PracticalApplication[];
}

interface DevotionalModalProps {
    devotional: Devotional;
    isOpen: boolean;
    onClose: () => void;
}

export function DevotionalModal({ devotional, isOpen, onClose }: DevotionalModalProps) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-brand-sepia/40 backdrop-blur-sm animate-in fade-in duration-300">
            <div
                className="bg-brand-cream w-full max-w-lg max-h-[90vh] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 slide-in-from-bottom-10 duration-500"
            >
                <header className="px-8 pt-8 pb-4 flex justify-between items-start">
                    <div>
                        <h2 className="text-[10px] uppercase tracking-[0.3em] text-brand-gold font-bold mb-2">Devocional</h2>
                        <h3 className="text-2xl font-bold font-serif italic text-brand-sepia">{devotional.title}</h3>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-brand-gold/10 rounded-full transition-colors text-brand-sepia/50 hover:text-brand-sepia"
                    >
                        <X size={24} />
                    </button>
                </header>

                <div className="flex-1 overflow-y-auto px-8 py-4 space-y-8 scrollbar-hide">
                    <section>
                        <p className="text-brand-sepia/80 leading-relaxed font-serif text-lg whitespace-pre-wrap">
                            {devotional.content}
                        </p>
                    </section>

                    {devotional.practical_applications && devotional.practical_applications.length > 0 && (
                        <section className="bg-brand-sepia text-brand-cream p-7 rounded-[2rem] shadow-lg relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                                <div className="w-32 h-32 bg-brand-gold rounded-full blur-3xl"></div>
                            </div>
                            <h4 className="text-[10px] uppercase tracking-[0.3em] text-brand-gold font-bold mb-6 flex items-center gap-2">
                                <span className="w-1 h-1 rounded-full bg-brand-gold"></span>
                                Aplicación Práctica
                            </h4>
                            <ul className="space-y-4">
                                {devotional.practical_applications.map((app, index) => (
                                    <li key={app.id} className="flex gap-4">
                                        <span className="shrink-0 w-6 h-6 rounded-full bg-brand-gold/20 flex items-center justify-center text-[10px] font-bold text-brand-gold">
                                            {index + 1}
                                        </span>
                                        <p className="text-sm leading-relaxed opacity-90">{app.instruction_text}</p>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>

                <footer className="p-8 bg-brand-cream border-t border-brand-gold/10">
                    <button
                        onClick={onClose}
                        className="w-full py-4 bg-brand-sepia text-brand-cream font-bold rounded-2xl hover:bg-brand-gold hover:text-brand-sepia transition-all shadow-lg"
                    >
                        Entendido, Amén
                    </button>
                </footer>
            </div>
        </div>
    );
}
