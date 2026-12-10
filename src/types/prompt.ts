export interface Category {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
  promptCount: number;
  createdAt: string;
}

export interface TagSummary {
  tag: string;
  count: number;
}

export interface PromptItem {
  id: string;
  title: string;
  description: string;
  content: string;
  systemPrompt: string;
  imageUrl: string;
  categoryId: string;
  categoryName: string;
  targetModel: string;
  tags: string[];
  isFavorite: boolean;
  isShared: boolean;
  shareSlug: string | null;
  copyCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PromptInput {
  title: string;
  description: string;
  content: string;
  systemPrompt: string;
  imageUrl?: string;
  categoryId: string;
  targetModel: string;
  tags: string[];
  isFavorite?: boolean;
  isShared?: boolean;
}

export type SortOption = 'updated' | 'copies' | 'title';

export type LibraryFilter =
  | { type: 'all' }
  | { type: 'favorites' }
  | { type: 'shared' }
  | { type: 'category'; categoryId: string };
