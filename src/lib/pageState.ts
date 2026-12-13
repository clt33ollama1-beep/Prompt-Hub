import type { LibraryFilter, SortOption } from '../types/prompt';
import { normalizeTag } from './template';

export interface PersistedPageState {
  shareSlug: string | null;
  activeFilter: LibraryFilter;
  activeTag: string | null;
  searchQuery: string;
  sortBy: SortOption;
  viewMode: 'cards' | 'gallery';
  selectedPromptId: string | null;
  inspectorOpen: boolean;
  categoryModalOpen: boolean;
  editorOpen: boolean;
  editingPromptId: string | null;
  lightboxImage: { url: string; title: string } | null;
}

const SESSION_STORAGE_KEY = 'prompthub-session-page-state';
const LOCAL_STORAGE_KEY = 'prompthub-page-state';

const KNOWN_URL_PARAMS = [
  'share',
  'filter',
  'category',
  'tag',
  'q',
  'sort',
  'view',
  'prompt',
  'modal',
  'edit',
];

function getSavedViewMode(): 'cards' | 'gallery' {
  try {
    return localStorage.getItem('prompthub-view-mode') === 'gallery' ? 'gallery' : 'cards';
  } catch {
    return 'cards';
  }
}

function defaultPageState(): PersistedPageState {
  return {
    shareSlug: null,
    activeFilter: { type: 'all' },
    activeTag: null,
    searchQuery: '',
    sortBy: 'updated',
    viewMode: getSavedViewMode(),
    selectedPromptId: null,
    inspectorOpen: false,
    categoryModalOpen: false,
    editorOpen: false,
    editingPromptId: null,
    lightboxImage: null,
  };
}

function sanitizeFilter(raw: unknown): LibraryFilter {
  if (!raw || typeof raw !== 'object') return { type: 'all' };
  const candidate = raw as { type?: unknown; categoryId?: unknown };
  if (candidate.type === 'favorites') return { type: 'favorites' };
  if (candidate.type === 'shared') return { type: 'shared' };
  if (candidate.type === 'category' && typeof candidate.categoryId === 'string' && candidate.categoryId.trim()) {
    return { type: 'category', categoryId: candidate.categoryId.trim() };
  }
  return { type: 'all' };
}

function sanitizeSort(raw: unknown): SortOption {
  if (raw === 'copies' || raw === 'title' || raw === 'updated') return raw;
  return 'updated';
}

function sanitizeLightbox(raw: unknown): { url: string; title: string } | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as { url?: unknown; title?: unknown };
  if (typeof candidate.url === 'string' && candidate.url.trim()) {
    return {
      url: candidate.url,
      title: typeof candidate.title === 'string' ? candidate.title : 'Prompt Image',
    };
  }
  return null;
}

function readStoredState(storage: Storage, key: string, allowShareSlug: boolean): Partial<PersistedPageState> | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    const shareSlug =
      allowShareSlug && typeof parsed.shareSlug === 'string' && parsed.shareSlug.trim()
        ? parsed.shareSlug.trim()
        : null;

    return {
      shareSlug,
      activeFilter: sanitizeFilter(parsed.activeFilter),
      activeTag: typeof parsed.activeTag === 'string' && parsed.activeTag.trim() ? normalizeTag(parsed.activeTag) || null : null,
      searchQuery: typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
      sortBy: sanitizeSort(parsed.sortBy),
      viewMode: parsed.viewMode === 'gallery' ? 'gallery' : parsed.viewMode === 'cards' ? 'cards' : getSavedViewMode(),
      selectedPromptId:
        typeof parsed.selectedPromptId === 'string' && parsed.selectedPromptId.trim()
          ? parsed.selectedPromptId.trim()
          : null,
      inspectorOpen: Boolean(parsed.inspectorOpen),
      categoryModalOpen: Boolean(parsed.categoryModalOpen),
      editorOpen: Boolean(parsed.editorOpen),
      editingPromptId:
        typeof parsed.editingPromptId === 'string' && parsed.editingPromptId.trim()
          ? parsed.editingPromptId.trim()
          : null,
      lightboxImage: sanitizeLightbox(parsed.lightboxImage),
    };
  } catch {
    return null;
  }
}

export function readPageStateFromUrl(fallbackToStorage: boolean): PersistedPageState {
  const defaults = defaultPageState();
  const params = new URLSearchParams(window.location.search);

  const shareParam = params.get('share')?.trim() || null;
  if (shareParam) {
    return {
      ...defaults,
      shareSlug: shareParam,
    };
  }

  const hasUrlViewParams = KNOWN_URL_PARAMS.some((name) => params.has(name));

  if (hasUrlViewParams) {
    const filterParam = params.get('filter');
    const categoryParam = params.get('category')?.trim() || '';
    let activeFilter: LibraryFilter = { type: 'all' };
    if (filterParam === 'favorites') {
      activeFilter = { type: 'favorites' };
    } else if (filterParam === 'shared') {
      activeFilter = { type: 'shared' };
    } else if ((filterParam === 'category' || !filterParam) && categoryParam) {
      activeFilter = { type: 'category', categoryId: categoryParam };
    }

    const viewParam = params.get('view');
    const viewMode =
      viewParam === 'gallery' ? 'gallery' : viewParam === 'cards' ? 'cards' : defaults.viewMode;

    const promptParam = params.get('prompt')?.trim() || null;
    const modalParam = params.get('modal')?.trim() || null;
    const editParam = params.get('edit')?.trim() || null;

    const sessionStored = readStoredState(sessionStorage, SESSION_STORAGE_KEY, false);

    const rawTagParam = params.get('tag')?.trim() || '';
    return {
      shareSlug: null,
      activeFilter,
      activeTag: rawTagParam ? normalizeTag(rawTagParam) || null : null,
      searchQuery: params.get('q') ?? '',
      sortBy: sanitizeSort(params.get('sort')),
      viewMode,
      selectedPromptId: promptParam ?? editParam ?? null,
      inspectorOpen: Boolean(promptParam),
      categoryModalOpen: modalParam === 'categories',
      editorOpen: Boolean(editParam) || modalParam === 'new',
      editingPromptId: editParam,
      lightboxImage: sessionStored?.lightboxImage ?? null,
    };
  }

  if (fallbackToStorage) {
    const fromSession = readStoredState(sessionStorage, SESSION_STORAGE_KEY, true);
    if (fromSession) {
      return { ...defaults, ...fromSession };
    }
    const fromLocal = readStoredState(localStorage, LOCAL_STORAGE_KEY, false);
    if (fromLocal) {
      return { ...defaults, ...fromLocal, shareSlug: null };
    }
  }

  return defaults;
}

export function buildRelativeUrlFromPageState(state: PersistedPageState): string {
  const params = new URLSearchParams();

  if (state.shareSlug) {
    params.set('share', state.shareSlug);
  } else {
    if (state.activeFilter.type === 'favorites') {
      params.set('filter', 'favorites');
    } else if (state.activeFilter.type === 'shared') {
      params.set('filter', 'shared');
    } else if (state.activeFilter.type === 'category') {
      params.set('filter', 'category');
      params.set('category', state.activeFilter.categoryId);
    }

    if (state.activeTag) {
      params.set('tag', state.activeTag);
    }
    if (state.searchQuery) {
      params.set('q', state.searchQuery);
    }
    if (state.sortBy !== 'updated') {
      params.set('sort', state.sortBy);
    }
    if (state.viewMode !== 'cards') {
      params.set('view', state.viewMode);
    }
    if (state.inspectorOpen && state.selectedPromptId) {
      params.set('prompt', state.selectedPromptId);
    }
    if (state.editorOpen) {
      if (state.editingPromptId) {
        params.set('edit', state.editingPromptId);
      } else {
        params.set('modal', 'new');
      }
    } else if (state.categoryModalOpen) {
      params.set('modal', 'categories');
    }
  }

  const query = params.toString();
  return query ? `${window.location.pathname}?${query}` : window.location.pathname;
}

export function persistPageStateToStorage(state: PersistedPageState): void {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
  try {
    const localState: PersistedPageState = { ...state, shareSlug: null };
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localState));
    localStorage.setItem('prompthub-view-mode', state.viewMode);
  } catch {
    // Ignore storage quota errors
  }
}
