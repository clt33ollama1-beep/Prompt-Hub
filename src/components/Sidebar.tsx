import {
  Download,
  Folder,
  Globe,
  Hash,
  Layers,
  Moon,
  Settings2,
  Star,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useRef } from 'react';
import type { Category, LibraryFilter, TagSummary } from '../types/prompt';

interface SidebarProps {
  categories: Category[];
  tags: TagSummary[];
  totalPromptCount: number;
  favoriteCount: number;
  sharedCount: number;
  activeFilter: LibraryFilter;
  activeTag: string | null;
  theme: 'light' | 'dark';
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectFilter: (filter: LibraryFilter) => void;
  onSelectTag: (tag: string | null) => void;
  onOpenCategoryManager: () => void;
  onToggleTheme: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
}

export function Sidebar({
  categories,
  tags,
  totalPromptCount,
  favoriteCount,
  sharedCount,
  activeFilter,
  activeTag,
  theme,
  mobileOpen,
  onCloseMobile,
  onSelectFilter,
  onSelectTag,
  onOpenCategoryManager,
  onToggleTheme,
  onExport,
  onImportFile,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-950">
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        <div className="flex items-center justify-between lg:hidden pb-2 border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Browse Library
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-900 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Views */}
        <div>
          <h2 className="px-2 pb-2 text-xs font-semibold tracking-tight text-slate-500 dark:text-slate-400">
            Library Views
          </h2>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectFilter({ type: 'all' });
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors whitespace-nowrap ${
                activeFilter.type === 'all'
                  ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Layers className="h-4 w-4 shrink-0" />
                <span>All Prompts</span>
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {totalPromptCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectFilter({ type: 'favorites' });
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors whitespace-nowrap ${
                activeFilter.type === 'favorites'
                  ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Star className="h-4 w-4 shrink-0" />
                <span>Favorites</span>
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {favoriteCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectFilter({ type: 'shared' });
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors whitespace-nowrap ${
                activeFilter.type === 'shared'
                  ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Globe className="h-4 w-4 shrink-0" />
                <span>Shared Links</span>
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {sharedCount}
              </span>
            </button>
          </div>
        </div>

        {/* Categories */}
        <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="flex items-center justify-between px-2 pb-2">
            <h2 className="text-xs font-semibold tracking-tight text-slate-500 dark:text-slate-400">
              Categories
            </h2>
            <button
              type="button"
              onClick={onOpenCategoryManager}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 whitespace-nowrap"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Manage
            </button>
          </div>
          <div className="space-y-0.5">
            {categories.map((cat) => {
              const isSelected = activeFilter.type === 'category' && activeFilter.categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectFilter({ type: 'category', categoryId: cat.id });
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                    isSelected
                      ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Folder className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    <span className="truncate">{cat.name}</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {cat.promptCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tags */}
        <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="flex items-center justify-between px-2 pb-2">
            <h2 className="text-xs font-semibold tracking-tight text-slate-500 dark:text-slate-400">
              Tags
            </h2>
            {activeTag && (
              <button
                type="button"
                onClick={() => onSelectTag(null)}
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Clear
              </button>
            )}
          </div>
          {tags.length === 0 ? (
            <p className="px-2 text-xs text-slate-400 dark:text-slate-500">No tags yet.</p>
          ) : (
            <div className="space-y-0.5">
              {tags.map((item) => {
                const isSelected = activeTag === item.tag;
                return (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => {
                      onSelectTag(isSelected ? null : item.tag);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      isSelected
                        ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-mono min-w-0">
                      <Hash className="h-3 w-3 shrink-0 opacity-65" />
                      <span className="truncate">{item.tag}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Utilities */}
      <div className="border-t border-slate-200 p-4 space-y-2 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExport}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportFile(file);
                e.target.value = '';
              }
            }}
          />
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
          {theme === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:flex-col lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:self-start w-[228px] xl:w-[252px] shrink-0 border-r border-slate-200 dark:border-slate-800 min-h-0 overflow-hidden">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-950">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
