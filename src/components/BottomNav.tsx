import { Home, BookOpen, Calendar, Heart, Settings } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

interface BottomNavProps {
    activeTab: string;
    onTabChange: (tab: string) => void;
}

const tabs = [
    { id: 'home', icon: Home, label: 'Inicio' },
    { id: 'plan', icon: Calendar, label: 'Plan' },
    { id: 'bible', icon: BookOpen, label: 'Biblia' },
    { id: 'favorites', icon: Heart, label: 'Favoritos' },
    { id: 'settings', icon: Settings, label: 'Ajustes' },
];

export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
    return (
        <nav className="fixed bottom-0 left-0 right-0 bg-brand-beige border-t border-brand-gold/30 px-2 pb-safe pt-2">
            <div className="flex justify-around items-center max-w-lg mx-auto">
                {tabs.map(({ id, icon: Icon, label }) => (
                    <button
                        key={id}
                        onClick={() => onTabChange(id)}
                        className={cn(
                            "flex flex-col items-center gap-1 p-2 rounded-xl transition-all",
                            activeTab === id
                                ? "text-brand-sepia scale-110"
                                : "text-brand-sepia/50 hover:text-brand-sepia/80"
                        )}
                    >
                        <Icon size={24} strokeWidth={activeTab === id ? 2.5 : 2} />
                        <span className="text-[10px] font-medium uppercase tracking-wider">{label}</span>
                    </button>
                ))}
            </div>
        </nav>
    );
}
