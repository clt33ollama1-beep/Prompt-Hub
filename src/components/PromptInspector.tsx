import {
  Check,
  Copy,
  Edit3,
  Globe,
  Link2,
  Lock,
  Maximize2,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { copyTextToClipboard } from '../lib/clipboard';
import {
  extractTemplateVariables,
  formatPromptAsMarkdown,
  formatRelativeDate,
  getShareUrl,
  renderTemplate,
} from '../lib/template';
import { useBackdropClose } from '../lib/useBackdropClose';
import type { PromptItem } from '../types/prompt';
import { PromptCover } from './PromptCover';

interface PromptInspectorProps {
  prompt: PromptItem | null;
  open: boolean;
  onClose: () => void;
  onCopyText: (text: string, promptId: string) => Promise<boolean> | void;
  onEdit: (prompt: PromptItem) => void;
  onDelete: (promptId: string) => void;
  onToggleFavorite: (prompt: PromptItem) => void;
  onToggleShare: (prompt: PromptItem) => Promise<PromptItem | void>;
  onSelectTag: (tag: string) => void;
  onViewImage?: (imageUrl: string, title: string) => void;
}

export function PromptInspector({
  prompt,
  open,
  onClose,
  onCopyText,
  onEdit,
  onDelete,
  onToggleFavorite,
  onToggleShare,
  onSelectTag,
  onViewImage,
}: PromptInspectorProps) {
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const backdropCloseProps = useBackdropClose(onClose);

  useEffect(() => {
    setConfirmDelete(false);
    setDeleting(false);
    setCopiedKey(null);
    if (!prompt?.id) {
      setVarValues({});
      return;
    }
    try {
      const raw = sessionStorage.getItem(`prompthub-inspector-vars:${prompt.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const restored: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string') restored[k] = v;
        }
        setVarValues(restored);
        return;
      }
    } catch {
      // Ignore storage errors
    }
    setVarValues({});
  }, [prompt?.id]);

  useEffect(() => {
    if (!prompt?.id) return;
    try {
      sessionStorage.setItem(`prompthub-inspector-vars:${prompt.id}`, JSON.stringify(varValues));
    } catch {
      // Ignore storage errors
    }
  }, [prompt?.id, varValues]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const variables = useMemo(
    () => (prompt ? extractTemplateVariables(prompt.content, prompt.systemPrompt) : []),
    [prompt]
  );

  if (!open || !prompt) {
    return null;
  }

  const renderedSystem = prompt.systemPrompt ? renderTemplate(prompt.systemPrompt, varValues) : '';
  const renderedContent = renderTemplate(prompt.content, varValues);
  const shareUrl = prompt.shareSlug ? getShareUrl(prompt.shareSlug) : null;

  const markCopied = (key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleCopyShareLink = async () => {
    let target = prompt;
    if (!target.isShared || !target.shareSlug) {
      const updated = await onToggleShare(target);
      if (updated) target = updated;
    }
    if (target.shareSlug) {
      const url = getShareUrl(target.shareSlug);
      if (await copyTextToClipboard(url)) {
        markCopied('share');
      }
    }
  };

  const lineCount = renderedContent ? renderedContent.split('\n').length : 0;
  const combinedText = `${renderedSystem}\n${renderedContent}`.trim();
  const wordCount = combinedText ? combinedText.split(/\s+/).length : 0;
  const estTokens = combinedText ? Math.ceil(combinedText.length / 4) : 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-inspector-title"
      {...backdropCloseProps}
    >
      <div className="flex h-[94vh] sm:h-[92vh] w-full max-w-[1680px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top Bar */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-3.5 sm:px-6 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-300">{prompt.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{prompt.targetModel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{prompt.copyCount} copies</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Updated {formatRelativeDate(prompt.updatedAt)}</span>
            </div>
            <h2
              id="prompt-inspector-title"
              className="mt-1 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {prompt.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(prompt)}
              aria-label={prompt.isFavorite ? 'Remove favorite' : 'Favorite prompt'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 transition-colors dark:border-slate-800 ${
                prompt.isFavorite
                  ? 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Star className={`h-4 w-4 ${prompt.isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onEdit(prompt)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close popup"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Three-Pane Body: Image on Left, Details & Variables in Middle, System & Prompt Template on Right */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-12 lg:overflow-hidden">
          {/* Left Column: Cover Image */}
          <div className="flex shrink-0 flex-col bg-slate-50/60 p-4 sm:p-5 lg:col-span-4 lg:min-h-0 lg:overflow-hidden lg:border-r lg:border-slate-200 dark:bg-slate-950/40 dark:lg:border-slate-800">
            <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cover Image
              </h3>
              {prompt.imageUrl && onViewImage && (
                <button
                  type="button"
                  onClick={() => onViewImage(prompt.imageUrl!, prompt.title)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
                >
                  <Maximize2 className="h-3 w-3" />
                  View original
                </button>
              )}
            </div>

            <PromptCover
              imageUrl={prompt.imageUrl}
              title={prompt.title}
              categoryName={prompt.categoryName}
              imageFit="contain"
              showVideoControls
              onImageClick={
                prompt.imageUrl && onViewImage ? () => onViewImage(prompt.imageUrl!, prompt.title) : undefined
              }
              className="h-60 sm:h-72 lg:h-auto lg:flex-1 lg:min-h-0 w-full rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
            />
          </div>

          {/* Middle Column: Overview, Tags, Metrics, Share & Template Variables */}
          <div className="space-y-4 p-5 sm:p-6 lg:col-span-3 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-slate-200 dark:lg:border-slate-800">
            {prompt.description && (
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Overview
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {prompt.description}
                </p>
              </div>
            )}

            {prompt.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {prompt.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      onSelectTag(tag);
                      onClose();
                    }}
                    className="font-mono text-xs text-slate-500 underline-offset-4 hover:text-indigo-600 hover:underline dark:text-slate-400 dark:hover:text-indigo-400"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            <div
              className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 ${
                prompt.description || prompt.tags.length > 0
                  ? 'border-t border-slate-100 pt-3 dark:border-slate-800/80'
                  : ''
              }`}
            >
              <span>{wordCount} words</span>
              <span aria-hidden="true">·</span>
              <span>~{estTokens} est. tokens</span>
              <span aria-hidden="true">·</span>
              <span>{variables.length} {variables.length === 1 ? 'var' : 'vars'}</span>
              <span aria-hidden="true">·</span>
              <span>Created {formatRelativeDate(prompt.createdAt)}</span>
            </div>

            {/* Share Controls */}
            <div className="space-y-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  {prompt.isShared ? (
                    <Globe className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span>
                    {prompt.isShared ? 'Public share link active' : 'Private to your local library'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleShare(prompt)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {prompt.isShared ? 'Disable Link' : 'Enable Link'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {copiedKey === 'share' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copiedKey === 'share' ? 'Link Copied' : 'Copy Share Link'}
                </button>
              </div>

              {prompt.isShared && shareUrl && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                  <span className="truncate">{shareUrl}</span>
                  <a
                    href={`?share=${encodeURIComponent(prompt.shareSlug ?? '')}`}
                    className="shrink-0 font-sans font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Preview
                  </a>
                </div>
              )}
            </div>

            {/* Template Variables */}
            <div className="space-y-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Template Variables ({variables.length})
                </h3>
                {Object.values(varValues).some((v) => v.length > 0) && (
                  <button
                    type="button"
                    onClick={() => setVarValues({})}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    Reset values
                  </button>
                )}
              </div>
              {variables.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                  {variables.map((variable) => (
                    <label key={variable} className="block space-y-1">
                      <span className="block font-mono text-xs text-slate-600 dark:text-slate-400">
                        {`{{${variable}}}`}
                      </span>
                      <input
                        type="text"
                        value={varValues[variable] ?? ''}
                        onChange={(e) =>
                          setVarValues((prev) => ({
                            ...prev,
                            [variable]: e.target.value,
                          }))
                        }
                        placeholder={`Enter ${variable}...`}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No template variables detected.
                </p>
              )}
            </div>
          </div>

          {/* Right Column: System Instructions & Prompt Template */}
          <div className="flex min-h-0 flex-col gap-4 bg-slate-50/40 p-5 sm:p-6 lg:col-span-5 lg:overflow-hidden dark:bg-slate-950/30">
            {renderedSystem && (
              <div className="shrink-0 space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    System Instructions
                  </h3>
                  <button
                    type="button"
                    onClick={async () => {
                      if (await copyTextToClipboard(renderedSystem)) {
                        markCopied('system');
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    {copiedKey === 'system' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedKey === 'system' ? 'Copied' : 'Copy system'}
                  </button>
                </div>
                <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3.5 font-mono text-[12.5px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                  {renderedSystem}
                </pre>
              </div>
            )}

            <div className="flex min-h-[240px] flex-1 flex-col space-y-1.5 overflow-hidden">
              <div className="flex shrink-0 items-center justify-between gap-3">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Prompt Template
                </h3>
                <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                  {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {renderedContent.length} chars
                </span>
              </div>
              <pre className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-4 font-mono text-[13px] leading-relaxed text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
                {renderedContent}
              </pre>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 sm:px-6 dark:border-slate-800">
          <div className="flex items-center gap-2">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      await onDelete(prompt.id);
                    } finally {
                      setDeleting(false);
                    }
                  }}
                  className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {deleting ? 'Deleting...' : 'Confirm delete'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const md = formatPromptAsMarkdown(prompt, varValues);
                if (await copyTextToClipboard(md)) {
                  markCopied('markdown');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {copiedKey === 'markdown' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
              {copiedKey === 'markdown' ? 'Markdown Copied' : 'Copy Markdown'}
            </button>

            <button
              type="button"
              onClick={async () => {
                const full = renderedSystem
                  ? `${renderedSystem}\n\n---\n\n${renderedContent}`
                  : renderedContent;
                const ok = await onCopyText(full, prompt.id);
                if (ok !== false) {
                  markCopied('prompt');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:text-slate-950 whitespace-nowrap"
            >
              {copiedKey === 'prompt' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === 'prompt' ? 'Copied Prompt' : 'Copy Prompt'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
