import { Menu, Plus } from 'lucide-react';
import type { LibraryFilter } from '../types/prompt';

interface HeaderProps {
  activeFilter: LibraryFilter;
  onSelectFilter: (filter: LibraryFilter) => void;
  onNewPrompt: () => void;
  onOpenCategories: () => void;
  onToggleMobileSidebar: () => void;
}

export function Header({
  activeFilter,
  onSelectFilter,
  onNewPrompt,
  onOpenCategories,
  onToggleMobileSidebar,
}: HeaderProps) {
  const navItems: { label: string; isActive: boolean; onClick: () => void }[] = [
    {
      label: 'All Prompts',
      isActive: activeFilter.type === 'all',
      onClick: () => onSelectFilter({ type: 'all' }),
    },
    {
      label: 'Favorites',
      isActive: activeFilter.type === 'favorites',
      onClick: () => onSelectFilter({ type: 'favorites' }),
    },
    {
      label: 'Shared Links',
      isActive: activeFilter.type === 'shared',
      onClick: () => onSelectFilter({ type: 'shared' }),
    },
    {
      label: 'Categories',
      isActive: activeFilter.type === 'category',
      onClick: onOpenCategories,
    },
  ];

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-8 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95 lg:px-6">
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          aria-label="Open navigation sidebar"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onSelectFilter({ type: 'all' });
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
        >
          PromptShelf
        </a>
      </div>

      <nav className="hidden md:flex items-center gap-6">
        {navItems.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className={`whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors border-b-2 focus-visible:outline-2 focus-visible:outline-indigo-600 ${
              item.isActive
                ? 'border-indigo-600 text-slate-900 dark:border-indigo-400 dark:text-slate-100'
                : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onNewPrompt}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap shrink-0 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:text-slate-950"
        >
          <Plus className="h-3.5 w-3.5" />
          New Prompt
        </button>
      </div>
    </header>
  );
}
