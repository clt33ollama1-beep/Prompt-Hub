import { ArrowUpDown, Hash, Images, LayoutGrid, Plus, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { Header } from './components/Header';
import { ImageLightboxModal } from './components/ImageLightboxModal';
import { PromptCard } from './components/PromptCard';
import { PromptEditorModal } from './components/PromptEditorModal';
import { PromptGalleryTile } from './components/PromptGalleryTile';
import { PromptInspector } from './components/PromptInspector';
import { SharedPromptView } from './components/SharedPromptView';
import { Sidebar } from './components/Sidebar';
import {
  createCategoryApi,
  createPromptApi,
  deleteCategoryApi,
  deletePromptApi,
  exportLibraryApi,
  fetchCategories,
  fetchPrompts,
  fetchTags,
  importLibraryApi,
  recordPromptCopyApi,
  togglePromptShareApi,
  updateCategoryApi,
  updatePromptApi,
} from './lib/api';
import {
  buildRelativeUrlFromPageState,
  persistPageStateToStorage,
  readPageStateFromUrl,
  type PersistedPageState,
} from './lib/pageState';
import { copyTextToClipboard } from './lib/clipboard';
import { getShareUrl } from './lib/template';
import type { Category, LibraryFilter, PromptInput, PromptItem, SortOption, TagSummary } from './types/prompt';

const SCROLL_STORAGE_KEY = 'prompthub-scroll-y';

function getGalleryColumnCount(): number {
  if (typeof window === 'undefined') return 6;
  if (window.innerWidth >= 1024) return 6;
  if (window.innerWidth >= 768) return 4;
  if (window.innerWidth >= 640) return 3;
  return 2;
}

export default function App() {
  const [initialPageState] = useState<PersistedPageState>(() => readPageStateFromUrl(true));

  const [shareSlug, setShareSlug] = useState<string | null>(initialPageState.shareSlug);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('prompthub-theme') ?? localStorage.getItem('promptshelf-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [allPrompts, setAllPrompts] = useState<PromptItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<TagSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState(initialPageState.searchQuery);
  const [activeFilter, setActiveFilter] = useState<LibraryFilter>(initialPageState.activeFilter);
  const [activeTag, setActiveTag] = useState<string | null>(initialPageState.activeTag);
  const [sortBy, setSortBy] = useState<SortOption>(initialPageState.sortBy);
  const [viewMode, setViewMode] = useState<'cards' | 'gallery'>(initialPageState.viewMode);
  const [galleryColCount, setGalleryColCount] = useState<number>(() => getGalleryColumnCount());

  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(initialPageState.selectedPromptId);
  const [inspectorOpen, setInspectorOpen] = useState(initialPageState.inspectorOpen);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [editorOpen, setEditorOpen] = useState(initialPageState.editorOpen);
  const [editingPromptId, setEditingPromptId] = useState<string | null>(initialPageState.editingPromptId);
  const [categoryModalOpen, setCategoryModalOpen] = useState(initialPageState.categoryModalOpen);

  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(
    initialPageState.lightboxImage
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const hasSyncedInitialRef = useRef(false);
  const fromPopStateRef = useRef(false);
  const prevNavSignatureRef = useRef<string | null>(null);
  const hasRestoredScrollRef = useRef(false);

  const editingPrompt = useMemo(
    () => (editingPromptId ? allPrompts.find((p) => p.id === editingPromptId) ?? null : null),
    [allPrompts, editingPromptId]
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('prompthub-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onResize = () => {
      setGalleryColCount(getGalleryColumnCount());
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const pageState: PersistedPageState = {
      shareSlug,
      activeFilter,
      activeTag,
      searchQuery,
      sortBy,
      viewMode,
      selectedPromptId,
      inspectorOpen,
      categoryModalOpen,
      editorOpen,
      editingPromptId,
      lightboxImage,
    };
    persistPageStateToStorage(pageState);

    const nextUrl = buildRelativeUrlFromPageState(pageState);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const navSignature = JSON.stringify({
      shareSlug,
      activeFilter,
      activeTag,
      viewMode,
      selectedPromptId: inspectorOpen ? selectedPromptId : null,
      inspectorOpen,
      categoryModalOpen,
      editorOpen,
      editingPromptId,
    });

    if (fromPopStateRef.current) {
      fromPopStateRef.current = false;
      prevNavSignatureRef.current = navSignature;
      return;
    }

    if (!hasSyncedInitialRef.current) {
      hasSyncedInitialRef.current = true;
      prevNavSignatureRef.current = navSignature;
      if (nextUrl !== currentUrl) {
        window.history.replaceState(null, '', nextUrl);
      }
      return;
    }

    if (nextUrl !== currentUrl) {
      if (navSignature !== prevNavSignatureRef.current) {
        window.history.pushState(null, '', nextUrl);
      } else {
        window.history.replaceState(null, '', nextUrl);
      }
    }
    prevNavSignatureRef.current = navSignature;
  }, [
    shareSlug,
    activeFilter,
    activeTag,
    searchQuery,
    sortBy,
    viewMode,
    selectedPromptId,
    inspectorOpen,
    categoryModalOpen,
    editorOpen,
    editingPromptId,
    lightboxImage,
  ]);

  useEffect(() => {
    const onPopState = () => {
      const next = readPageStateFromUrl(false);
      fromPopStateRef.current = true;
      setShareSlug(next.shareSlug);
      setActiveFilter(next.activeFilter);
      setActiveTag(next.activeTag);
      setSearchQuery(next.searchQuery);
      setSortBy(next.sortBy);
      setViewMode(next.viewMode);
      setSelectedPromptId(next.selectedPromptId);
      setInspectorOpen(next.inspectorOpen);
      setCategoryModalOpen(next.categoryModalOpen);
      setEditorOpen(next.editorOpen);
      setEditingPromptId(next.editingPromptId);
      setLightboxImage(next.lightboxImage);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const saveScroll = () => {
      try {
        sessionStorage.setItem(SCROLL_STORAGE_KEY, String(window.scrollY));
      } catch {
        // Ignore storage errors
      }
    };
    window.addEventListener('scroll', saveScroll, { passive: true });
    window.addEventListener('beforeunload', saveScroll);
    return () => {
      window.removeEventListener('scroll', saveScroll);
      window.removeEventListener('beforeunload', saveScroll);
    };
  }, []);

  useEffect(() => {
    if (loading || shareSlug || hasRestoredScrollRef.current) return;
    hasRestoredScrollRef.current = true;
    try {
      const raw = sessionStorage.getItem(SCROLL_STORAGE_KEY);
      const y = raw ? Number(raw) : 0;
      if (Number.isFinite(y) && y > 0) {
        window.requestAnimationFrame(() => {
          window.scrollTo(0, y);
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, [loading, shareSlug]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const refreshLibrary = useCallback(async () => {
    try {
      setError(null);
      const [promptsData, categoriesData, tagsData] = await Promise.all([
        fetchPrompts({}),
        fetchCategories(),
        fetchTags(),
      ]);
      setAllPrompts(promptsData);
      setCategories(categoriesData);
      setTags(tagsData);
      setActiveFilter((prev) => {
        if (prev.type === 'category' && !categoriesData.some((c) => c.id === prev.categoryId)) {
          return { type: 'all' };
        }
        return prev;
      });
      setSelectedPromptId((prev) => {
        if (prev && promptsData.some((p) => p.id === prev)) return prev;
        setInspectorOpen(false);
        return promptsData[0]?.id ?? null;
      });
      setEditingPromptId((prev) => {
        if (prev && !promptsData.some((p) => p.id === prev)) {
          setEditorOpen(false);
          return null;
        }
        return prev;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load prompt library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!shareSlug) {
      refreshLibrary();
    }
  }, [shareSlug, refreshLibrary]);

  const filteredPrompts = useMemo(() => {
    const q = searchQuery.normalize('NFC').trim().toLowerCase();
    const normalizedActiveTag = activeTag ? activeTag.normalize('NFC') : null;
    const list = allPrompts.filter((p) => {
      if (activeFilter.type === 'favorites' && !p.isFavorite) return false;
      if (activeFilter.type === 'shared' && !p.isShared) return false;
      if (activeFilter.type === 'category' && p.categoryId !== activeFilter.categoryId) return false;
      if (normalizedActiveTag && !p.tags.some((t) => t.normalize('NFC') === normalizedActiveTag)) return false;
      if (q) {
        const haystack = [
          p.title,
          p.description,
          p.content,
          p.systemPrompt,
          p.categoryName,
          p.targetModel,
          ...p.tags,
          ...p.tags.map((t) => `#${t}`),
        ]
          .join('\n')
          .normalize('NFC')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'copies') {
      sorted.sort((a, b) => b.copyCount - a.copyCount || b.updatedAt.localeCompare(a.updatedAt));
    } else if (sortBy === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return sorted;
  }, [allPrompts, activeFilter, activeTag, searchQuery, sortBy]);

  const galleryPrompts = useMemo(
    () => filteredPrompts.filter((p) => Boolean(p.imageUrl && p.imageUrl.trim())),
    [filteredPrompts]
  );

  const galleryColumns = useMemo(() => {
    const cols: PromptItem[][] = Array.from({ length: galleryColCount }, () => []);
    galleryPrompts.forEach((prompt, index) => {
      cols[index % galleryColCount].push(prompt);
    });
    return cols;
  }, [galleryPrompts, galleryColCount]);

  const selectedPrompt = useMemo(
    () =>
      filteredPrompts.find((p) => p.id === selectedPromptId) ??
      allPrompts.find((p) => p.id === selectedPromptId) ??
      null,
    [filteredPrompts, allPrompts, selectedPromptId]
  );

  const favoriteCount = useMemo(() => allPrompts.filter((p) => p.isFavorite).length, [allPrompts]);
  const sharedCount = useMemo(() => allPrompts.filter((p) => p.isShared).length, [allPrompts]);

  const activeCategoryName = useMemo(() => {
    if (activeFilter.type !== 'category') return null;
    return categories.find((c) => c.id === activeFilter.categoryId)?.name ?? null;
  }, [activeFilter, categories]);

  const viewTitle = useMemo(() => {
    if (activeFilter.type === 'favorites') return 'Favorites';
    if (activeFilter.type === 'shared') return 'Shared Links';
    if (activeFilter.type === 'category') return activeCategoryName ?? 'Category';
    return 'All Prompts';
  }, [activeFilter, activeCategoryName]);

  const openNewPromptPopup = () => {
    setEditingPromptId(null);
    setEditorOpen(true);
  };

  const openEditPromptPopup = (prompt: PromptItem) => {
    setInspectorOpen(false);
    setSelectedPromptId(prompt.id);
    setEditingPromptId(prompt.id);
    setEditorOpen(true);
  };

  const handleCopyPromptText = async (text: string, promptId: string): Promise<boolean> => {
    const copied = await copyTextToClipboard(text);
    if (!copied) {
      showToast('Unable to access clipboard automatically');
      return false;
    }
    setCopiedCardId(promptId);
    window.setTimeout(() => {
      setCopiedCardId((prev) => (prev === promptId ? null : prev));
    }, 1800);
    showToast('Prompt copied to clipboard');
    try {
      const updated = await recordPromptCopyApi(promptId);
      setAllPrompts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch {
      // Non-blocking counter update
    }
    return true;
  };

  const handleToggleFavorite = async (prompt: PromptItem) => {
    const updated = await updatePromptApi(prompt.id, { isFavorite: !prompt.isFavorite });
    setAllPrompts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    showToast(updated.isFavorite ? 'Added to favorites' : 'Removed from favorites');
  };

  const handleToggleShare = async (prompt: PromptItem) => {
    const updated = await togglePromptShareApi(prompt.id, !prompt.isShared);
    setAllPrompts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (updated.isShared && updated.shareSlug) {
      const copied = await copyTextToClipboard(getShareUrl(updated.shareSlug));
      showToast(copied ? 'Share link enabled and copied' : 'Share link enabled');
    } else {
      showToast('Share link disabled');
    }
    return updated;
  };

  const handleQuickShareFromCard = async (prompt: PromptItem) => {
    if (prompt.isShared && prompt.shareSlug) {
      const copied = await copyTextToClipboard(getShareUrl(prompt.shareSlug));
      showToast(copied ? 'Share link copied to clipboard' : 'Unable to copy share link');
    } else {
      await handleToggleShare(prompt);
    }
  };

  const handleSelectFilter = (filter: LibraryFilter) => {
    setActiveFilter(filter);
    if (filter.type === 'all') {
      setActiveTag(null);
      setSearchQuery('');
      return;
    }
    if (activeTag) {
      const normalizedActiveTag = activeTag.normalize('NFC');
      const hasMatch = allPrompts.some((p) => {
        if (filter.type === 'favorites' && !p.isFavorite) return false;
        if (filter.type === 'shared' && !p.isShared) return false;
        if (filter.type === 'category' && p.categoryId !== filter.categoryId) return false;
        return p.tags.some((t) => t.normalize('NFC') === normalizedActiveTag);
      });
      if (!hasMatch) {
        setActiveTag(null);
      }
    }
  };

  const handleSelectTag = (tag: string | null) => {
    if (!tag) {
      setActiveTag(null);
      return;
    }
    const normalizedTag = tag.normalize('NFC');
    setActiveTag(normalizedTag);

    const q = searchQuery.normalize('NFC').trim().toLowerCase();
    const matchesCurrentScope = allPrompts.filter((p) => {
      if (activeFilter.type === 'favorites' && !p.isFavorite) return false;
      if (activeFilter.type === 'shared' && !p.isShared) return false;
      if (activeFilter.type === 'category' && p.categoryId !== activeFilter.categoryId) return false;
      if (!p.tags.some((t) => t.normalize('NFC') === normalizedTag)) return false;
      if (q) {
        const haystack = [
          p.title,
          p.description,
          p.content,
          p.systemPrompt,
          p.categoryName,
          p.targetModel,
          ...p.tags,
          ...p.tags.map((t) => `#${t}`),
        ]
          .join('\n')
          .normalize('NFC')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    let effectiveMatches = matchesCurrentScope;
    if (matchesCurrentScope.length === 0) {
      setActiveFilter({ type: 'all' });
      setSearchQuery('');
      effectiveMatches = allPrompts.filter((p) =>
        p.tags.some((t) => t.normalize('NFC') === normalizedTag)
      );
    }

    if (
      viewMode === 'gallery' &&
      effectiveMatches.length > 0 &&
      !effectiveMatches.some((p) => Boolean(p.imageUrl && p.imageUrl.trim()))
    ) {
      setViewMode('cards');
    }
  };

  const handleSavePrompt = async (input: PromptInput, existingId?: string) => {
    if (existingId) {
      const updated = await updatePromptApi(existingId, input);
      await refreshLibrary();
      setSelectedPromptId(updated.id);
      if (activeTag && !updated.tags.some((t) => t.normalize('NFC') === activeTag.normalize('NFC'))) {
        setActiveTag(null);
      }
      showToast('Prompt updated');
    } else {
      const created = await createPromptApi(input);
      await refreshLibrary();
      setSelectedPromptId(created.id);
      if (activeTag && !created.tags.some((t) => t.normalize('NFC') === activeTag.normalize('NFC'))) {
        setActiveTag(null);
      }
      if (searchQuery.trim()) {
        setSearchQuery('');
      }
      if (
        (activeFilter.type === 'favorites' && !created.isFavorite) ||
        (activeFilter.type === 'shared' && !created.isShared) ||
        (activeFilter.type === 'category' && created.categoryId !== activeFilter.categoryId)
      ) {
        setActiveFilter({ type: 'all' });
      }
      if (viewMode === 'gallery' && !(created.imageUrl && created.imageUrl.trim())) {
        setViewMode('cards');
      }
      showToast('Prompt saved to library');
    }
  };

  const handleDeletePrompt = async (promptId: string) => {
    try {
      await deletePromptApi(promptId);
      setInspectorOpen(false);
      setEditorOpen(false);
      setEditingPromptId(null);
      await refreshLibrary();
      showToast('Prompt deleted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete prompt');
    }
  };

  const handleExport = async () => {
    try {
      const bundle = await exportLibraryApi();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `prompthub-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Library exported as JSON');
    } catch {
      showToast('Export failed');
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await importLibraryApi(parsed);
      await refreshLibrary();
      showToast(`Imported ${res.importedPrompts} prompt(s)`);
    } catch {
      showToast('Invalid JSON library file');
    }
  };

  const exitShareView = () => {
    setShareSlug(null);
  };

  if (shareSlug) {
    return (
      <SharedPromptView
        slug={shareSlug}
        onExitShare={exitShareView}
        onForkedPrompt={(forked) => {
          exitShareView();
          setSelectedPromptId(forked.id);
          refreshLibrary();
          showToast('Saved shared prompt to your library');
        }}
      />
    );
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 || activeTag !== null || activeFilter.type !== 'all';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        activeFilter={activeFilter}
        onSelectFilter={(filter) => {
          handleSelectFilter(filter);
          setMobileSidebarOpen(false);
        }}
        onNewPrompt={openNewPromptPopup}
        onOpenCategories={() => setCategoryModalOpen(true)}
        onToggleMobileSidebar={() => setMobileSidebarOpen(true)}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          categories={categories}
          tags={tags}
          totalPromptCount={allPrompts.length}
          favoriteCount={favoriteCount}
          sharedCount={sharedCount}
          activeFilter={activeFilter}
          activeTag={activeTag}
          theme={theme}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onSelectFilter={handleSelectFilter}
          onSelectTag={handleSelectTag}
          onOpenCategoryManager={() => setCategoryModalOpen(true)}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onExport={handleExport}
          onImportFile={handleImportFile}
        />

        <main className="flex-1 min-w-0 px-4 py-6 lg:px-6">
          <div className={viewMode === 'gallery' ? 'w-full space-y-5' : 'mx-auto max-w-[1360px] space-y-5'}>
            {/* Search & Toolbar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-2xl">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search prompts by title, keyword, #tag, category, or model..."
                  aria-label="Search prompts"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-20 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <kbd className="hidden sm:inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                    ⌘K
                  </kbd>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div
                  role="group"
                  aria-label="View mode"
                  className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    aria-pressed={viewMode === 'cards'}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      viewMode === 'cards'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('gallery')}
                    aria-pressed={viewMode === 'gallery'}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      viewMode === 'gallery'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    <Images className="h-3.5 w-3.5" />
                    Gallery
                  </button>
                </div>

                <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="Sort prompts"
                    className="bg-transparent font-medium text-slate-800 focus:outline-none dark:text-slate-200"
                  >
                    <option value="updated">Recently Updated</option>
                    <option value="copies">Most Copied</option>
                    <option value="title">Title A–Z</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Active View Heading & Filter Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <h1 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {viewTitle}
                </h1>
                {activeTag && (
                  <>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      /
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      <Hash className="h-3 w-3" />
                      {activeTag}
                    </span>
                  </>
                )}
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {viewMode === 'gallery'
                    ? `${galleryPrompts.length} ${galleryPrompts.length === 1 ? 'image' : 'images'}`
                    : `${filteredPrompts.length} ${filteredPrompts.length === 1 ? 'prompt' : 'prompts'}`}
                </span>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTag(null);
                    setActiveFilter({ type: 'all' });
                  }}
                  className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Reset filters
                </button>
              )}
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}

            {/* Prompt Cards or Image-Only Gallery */}
            {loading ? (
              viewMode === 'gallery' ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                    <div
                      key={n}
                      className="aspect-[4/3] animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                    />
                  ))}
                </div>
              )
            ) : (viewMode === 'gallery' ? galleryPrompts.length === 0 : filteredPrompts.length === 0) ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900/50">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {viewMode === 'gallery'
                    ? hasActiveFilters
                      ? 'No prompt images match your filters'
                      : 'No prompt images yet'
                    : hasActiveFilters
                      ? 'No prompts match your filters'
                      : 'Your prompt library is empty'}
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  {viewMode === 'gallery'
                    ? 'Add a cover image to any prompt to browse it here, or switch back to Cards view.'
                    : hasActiveFilters
                      ? 'Try clearing your search query, tag filter, or switching back to All Prompts.'
                      : 'Save your favorite system instructions, code review checklists, and debugging templates.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {viewMode === 'gallery' && filteredPrompts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setViewMode('cards')}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    >
                      Switch to Cards
                    </button>
                  )}
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setActiveTag(null);
                        setActiveFilter({ type: 'all' });
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    >
                      Clear Filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openNewPromptPopup}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Prompt
                  </button>
                </div>
              </div>
            ) : viewMode === 'gallery' ? (
              <div className="flex items-start gap-3">
                {galleryColumns.map((columnPrompts, colIndex) => (
                  <div key={colIndex} className="flex min-w-0 flex-1 flex-col gap-3">
                    {columnPrompts.map((prompt) => (
                      <PromptGalleryTile
                        key={prompt.id}
                        prompt={prompt}
                        isCopied={copiedCardId === prompt.id}
                        onSelect={() => {
                          setSelectedPromptId(prompt.id);
                          setInspectorOpen(true);
                        }}
                        onCopy={() => {
                          const text = prompt.systemPrompt
                            ? `${prompt.systemPrompt}\n\n---\n\n${prompt.content}`
                            : prompt.content;
                          handleCopyPromptText(text, prompt.id);
                        }}
                        onViewImage={() => {
                          if (prompt.imageUrl) {
                            setLightboxImage({ url: prompt.imageUrl, title: prompt.title });
                          }
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {filteredPrompts.map((prompt) => (
                  <PromptCard
                    key={prompt.id}
                    prompt={prompt}
                    isSelected={inspectorOpen && selectedPrompt?.id === prompt.id}
                    isCopied={copiedCardId === prompt.id}
                    activeTag={activeTag}
                    onSelect={() => {
                      setSelectedPromptId(prompt.id);
                      setInspectorOpen(true);
                    }}
                    onCopy={() => {
                      const text = prompt.systemPrompt
                        ? `${prompt.systemPrompt}\n\n---\n\n${prompt.content}`
                        : prompt.content;
                      handleCopyPromptText(text, prompt.id);
                    }}
                    onEdit={() => openEditPromptPopup(prompt)}
                    onDelete={() => handleDeletePrompt(prompt.id)}
                    onToggleFavorite={() => handleToggleFavorite(prompt)}
                    onShare={() => handleQuickShareFromCard(prompt)}
                    onTagClick={(tag) =>
                      handleSelectTag(
                        activeTag && activeTag.normalize('NFC') === tag.normalize('NFC') ? null : tag
                      )
                    }
                    onViewImage={(url, title) => setLightboxImage({ url, title })}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Prompt Detail & Variable Runner Popup Dialog */}
      <PromptInspector
        prompt={selectedPrompt}
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        onCopyText={handleCopyPromptText}
        onEdit={openEditPromptPopup}
        onDelete={handleDeletePrompt}
        onToggleFavorite={handleToggleFavorite}
        onToggleShare={handleToggleShare}
        onSelectTag={(tag) =>
          handleSelectTag(
            activeTag && activeTag.normalize('NFC') === tag.normalize('NFC') ? null : tag
          )
        }
        onViewImage={(url, title) => setLightboxImage({ url, title })}
      />

      {/* Popup Dialog for Creating or Editing Prompts */}
      <PromptEditorModal
        open={editorOpen && (!editingPromptId || Boolean(editingPrompt))}
        editingPrompt={editingPrompt}
        categories={categories}
        existingTags={tags}
        defaultCategoryId={activeFilter.type === 'category' ? activeFilter.categoryId : undefined}
        onClose={() => {
          setEditorOpen(false);
          setEditingPromptId(null);
        }}
        onSave={handleSavePrompt}
        onDelete={handleDeletePrompt}
        onViewImage={(url, title) => setLightboxImage({ url, title })}
      />

      {/* Category Manager Popup Dialog */}
      <CategoryManagerModal
        open={categoryModalOpen}
        categories={categories}
        onClose={() => setCategoryModalOpen(false)}
        onCreateCategory={async (name, description) => {
          await createCategoryApi(name, description);
          await refreshLibrary();
          showToast('Category created');
        }}
        onUpdateCategory={async (id, name, description) => {
          await updateCategoryApi(id, name, description);
          await refreshLibrary();
          showToast('Category updated');
        }}
        onDeleteCategory={async (id, reassignTo) => {
          await deleteCategoryApi(id, reassignTo);
          if (activeFilter.type === 'category' && activeFilter.categoryId === id) {
            setActiveFilter({ type: 'all' });
          }
          await refreshLibrary();
          showToast('Category deleted');
        }}
      />

      {/* Original Image Viewer Lightbox */}
      <ImageLightboxModal
        imageUrl={lightboxImage?.url ?? null}
        title={lightboxImage?.title}
        onClose={() => setLightboxImage(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
