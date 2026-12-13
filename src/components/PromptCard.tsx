import { Check, Copy, Edit3, Globe, Share2, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { extractTemplateVariables, formatRelativeDate } from '../lib/template';
import type { PromptItem } from '../types/prompt';
import { PromptCover } from './PromptCover';

interface PromptCardProps {
  prompt: PromptItem;
  isSelected: boolean;
  isCopied: boolean;
  activeTag: string | null;
  onSelect: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void> | void;
  onToggleFavorite: () => void;
  onShare: () => void;
  onTagClick: (tag: string) => void;
  onViewImage?: (imageUrl: string, title: string) => void;
}

export function PromptCard({
  prompt,
  isSelected,
  isCopied,
  activeTag,
  onSelect,
  onCopy,
  onEdit,
  onDelete,
  onToggleFavorite,
  onShare,
  onTagClick,
  onViewImage,
}: PromptCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const variableCount = extractTemplateVariables(prompt.content, prompt.systemPrompt).length;

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <article
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      tabIndex={0}
      role="button"
      aria-pressed={isSelected}
      className={`group flex cursor-pointer flex-row items-stretch overflow-hidden rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-indigo-600 ${
        isSelected
          ? 'border-indigo-500 bg-indigo-50/30 dark:border-indigo-400 dark:bg-indigo-950/20'
          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700'
      }`}
    >
      <PromptCover
        imageUrl={prompt.imageUrl}
        title={prompt.title}
        categoryName={prompt.categoryName}
        compact
        onImageClick={
          prompt.imageUrl && onViewImage ? () => onViewImage(prompt.imageUrl!, prompt.title) : undefined
        }
        className="w-28 sm:w-44 shrink-0 self-stretch border-r border-slate-100 dark:border-slate-800/80"
      />

      <div className="flex min-w-0 flex-1 flex-col p-3.5 sm:p-4">
        {/* Clean unboxed metadata kicker */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0 truncate">
            <span className="font-medium text-slate-700 dark:text-slate-300 truncate">{prompt.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{prompt.targetModel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">{formatRelativeDate(prompt.updatedAt)}</span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            {confirmDelete ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60 whitespace-nowrap"
                >
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md px-1.5 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onEdit}
                  aria-label="Edit prompt"
                  title="Edit prompt"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onToggleFavorite}
                  aria-label={prompt.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                    prompt.isFavorite
                      ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${prompt.isFavorite ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={onShare}
                  aria-label="Share prompt link"
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                    prompt.isShared
                      ? 'text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {prompt.isShared ? <Globe className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete prompt"
                  title="Delete prompt"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Title & Description */}
        <h3 className="mt-1.5 font-display text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-100">
          {prompt.title}
        </h3>
        {prompt.description && (
          <p className="mt-1 text-sm leading-relaxed text-slate-600 line-clamp-2 dark:text-slate-400">
            {prompt.description}
          </p>
        )}

        {/* Unboxed inline tags */}
        {prompt.tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1" onClick={(e) => e.stopPropagation()}>
            {prompt.tags.map((tag) => {
              const isTagActive = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagClick(tag)}
                  className={`font-mono text-xs transition-colors hover:underline underline-offset-4 ${
                    isTagActive
                      ? 'font-semibold text-indigo-600 underline dark:text-indigo-400'
                      : 'text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom hairline metrics + Copy / Edit CTA */}
        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
              <span>
                {prompt.copyCount} {prompt.copyCount === 1 ? 'copy' : 'copies'}
              </span>
              {variableCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {variableCount} {variableCount === 1 ? 'var' : 'vars'}
                  </span>
                </>
              )}
              {prompt.isShared && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-600 dark:text-indigo-400">Shared</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCopy();
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isCopied
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {isCopied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
