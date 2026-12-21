import type { Category, PromptInput, PromptItem, SortOption, TagSummary } from '../types/prompt';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export interface PromptQueryParams {
  q?: string;
  category?: string;
  tag?: string;
  favorite?: boolean;
  shared?: boolean;
  sort?: SortOption;
}

export async function fetchPrompts(params: PromptQueryParams = {}): Promise<PromptItem[]> {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.category) search.set('category', params.category);
  if (params.tag) search.set('tag', params.tag);
  if (params.favorite) search.set('favorite', '1');
  if (params.shared) search.set('shared', '1');
  if (params.sort) search.set('sort', params.sort);
  const qs = search.toString();
  const res = await request<{ prompts: PromptItem[] }>(`/api/prompts${qs ? `?${qs}` : ''}`);
  return res.prompts;
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await request<{ categories: Category[] }>('/api/categories');
  return res.categories;
}

export async function createCategoryApi(name: string, description = ''): Promise<Category> {
  const res = await request<{ category: Category }>('/api/categories', {
    method: 'POST',
    body: JSON.stringify({ name, description }),
  });
  return res.category;
}

export async function updateCategoryApi(id: string, name: string, description = ''): Promise<Category> {
  const res = await request<{ category: Category }>(`/api/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name, description }),
  });
  return res.category;
}

export async function deleteCategoryApi(id: string, reassignTo?: string): Promise<void> {
  const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : '';
  await request<{ ok: boolean }>(`/api/categories/${encodeURIComponent(id)}${qs}`, {
    method: 'DELETE',
  });
}

export async function fetchTags(): Promise<TagSummary[]> {
  const res = await request<{ tags: TagSummary[] }>('/api/tags');
  return res.tags;
}

export async function createPromptApi(input: PromptInput): Promise<PromptItem> {
  const res = await request<{ prompt: PromptItem }>('/api/prompts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.prompt;
}

export async function updatePromptApi(id: string, patch: Partial<PromptInput>): Promise<PromptItem> {
  const res = await request<{ prompt: PromptItem }>(`/api/prompts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return res.prompt;
}

export async function deletePromptApi(id: string): Promise<void> {
  await request<{ ok: boolean }>(`/api/prompts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function recordPromptCopyApi(id: string): Promise<PromptItem> {
  const res = await request<{ prompt: PromptItem }>(`/api/prompts/${encodeURIComponent(id)}/copy`, {
    method: 'POST',
  });
  return res.prompt;
}

export async function togglePromptShareApi(id: string, isShared?: boolean): Promise<PromptItem> {
  const res = await request<{ prompt: PromptItem }>(`/api/prompts/${encodeURIComponent(id)}/share`, {
    method: 'POST',
    body: JSON.stringify(isShared === undefined ? {} : { isShared }),
  });
  return res.prompt;
}

export async function fetchSharedPromptApi(slug: string): Promise<PromptItem> {
  const res = await request<{ prompt: PromptItem }>(`/api/share/${encodeURIComponent(slug)}`);
  return res.prompt;
}

export async function forkSharedPromptApi(slug: string): Promise<PromptItem> {
  const res = await request<{ prompt: PromptItem }>(`/api/share/${encodeURIComponent(slug)}/fork`, {
    method: 'POST',
  });
  return res.prompt;
}

export async function exportLibraryApi(): Promise<unknown> {
  return request<unknown>('/api/export');
}

export async function importLibraryApi(payload: unknown): Promise<{ importedPrompts: number; importedCategories: number }> {
  return request<{ importedPrompts: number; importedCategories: number }>('/api/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function uploadPromptImageApi(file: File): Promise<string> {
  if (file.type && (file.type.startsWith('image/') || file.type.startsWith('video/'))) {
    const res = await fetch('/api/uploads', {
      method: 'POST',
      headers: { 'Content-Type': file.type },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : `Upload failed (${res.status})`);
    }
    return data.url as string;
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected media file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.readAsDataURL(file);
  });

  const res = await request<{ url: string }>('/api/uploads', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
  return res.url;
}

