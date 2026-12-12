import { ArrowLeft, BookmarkPlus, Check, Copy, Link2, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { fetchSharedPromptApi, forkSharedPromptApi, recordPromptCopyApi } from '../lib/api';
import {
  extractTemplateVariables,
  formatPromptAsMarkdown,
  formatRelativeDate,
  renderTemplate,
} from '../lib/template';
import type { PromptItem } from '../types/prompt';
import { ImageLightboxModal } from './ImageLightboxModal';
import { PromptCover } from './PromptCover';

interface SharedPromptViewProps {
  slug: string;
  onExitShare: () => void;
  onForkedPrompt: (prompt: PromptItem) => void;
}

export function SharedPromptView({ slug, onExitShare, onForkedPrompt }: SharedPromptViewProps) {
  const [prompt, setPrompt] = useState<PromptItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [forking, setForking] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchSharedPromptApi(slug)
      .then((data) => {
        if (!cancelled) {
          setPrompt(data);
          setVarValues({});
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Shared prompt not found.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const variables = useMemo(
    () => (prompt ? extractTemplateVariables(prompt.content, prompt.systemPrompt) : []),
    [prompt]
  );

  const markCopied = (key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleFork = async () => {
    if (!prompt) return;
    setForking(true);
    try {
      const forked = await forkSharedPromptApi(slug);
      onForkedPrompt(forked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save prompt to library.');
    } finally {
      setForking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white px-6 py-3.5 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onExitShare();
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
          >
            PromptHub
          </a>
          <button
            type="button"
            onClick={onExitShare}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Library
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="h-4 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-7 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-48 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
          </div>
        ) : error || !prompt ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Shared Prompt Unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {error ?? 'This prompt may have been removed or sharing was disabled.'}
            </p>
            <button
              type="button"
              onClick={onExitShare}
              className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Open Prompt Library
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{prompt.categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{prompt.targetModel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Updated {formatRelativeDate(prompt.updatedAt)}</span>
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {prompt.title}
                </h1>
                {prompt.description && (
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {prompt.description}
                  </p>
                )}
                {prompt.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                    {prompt.tags.map((tag) => (
                      <span key={tag} className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(window.location.href);
                    markCopied('link');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {copiedKey === 'link' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copiedKey === 'link' ? 'Link Copied' : 'Copy Link'}
                </button>
                <button
                  type="button"
                  disabled={forking}
                  onClick={handleFork}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  {forking ? 'Saving...' : 'Save to My Library'}
                </button>
              </div>
            </div>

            {prompt.imageUrl && (
              <PromptCover
                imageUrl={prompt.imageUrl}
                title={prompt.title}
                categoryName={prompt.categoryName}
                onImageClick={() => setLightboxImage({ url: prompt.imageUrl!, title: prompt.title })}
                className="h-52 w-full rounded-lg border border-slate-200 dark:border-slate-800"
              />
            )}

            {variables.length > 0 && (
              <div className="space-y-3 border-b border-slate-100 pb-5 dark:border-slate-800">
                <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Fill Template Variables
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {variables.map((v) => (
                    <label key={v} className="block space-y-1">
                      <span className="block font-mono text-xs text-slate-600 dark:text-slate-400">
                        {`{{${v}}}`}
                      </span>
                      <input
                        type="text"
                        value={varValues[v] ?? ''}
                        onChange={(e) => setVarValues((prev) => ({ ...prev, [v]: e.target.value }))}
                        placeholder={`Enter ${v}...`}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {prompt.systemPrompt && (
              <div className="space-y-1.5">
                <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  System Instructions
                </h2>
                <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {renderTemplate(prompt.systemPrompt, varValues)}
                </pre>
              </div>
            )}

            <div className="space-y-1.5">
              <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Prompt Template
              </h2>
              <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-[13px] leading-relaxed text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
                {renderTemplate(prompt.content, varValues)}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(formatPromptAsMarkdown(prompt, varValues));
                  markCopied('md');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {copiedKey === 'md' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
                {copiedKey === 'md' ? 'Markdown Copied' : 'Copy Markdown'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const sys = prompt.systemPrompt ? renderTemplate(prompt.systemPrompt, varValues) : '';
                  const body = renderTemplate(prompt.content, varValues);
                  await navigator.clipboard.writeText(sys ? `${sys}\n\n---\n\n${body}` : body);
                  await recordPromptCopyApi(prompt.id).catch(() => null);
                  markCopied('prompt');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
              >
                {copiedKey === 'prompt' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'prompt' ? 'Copied Prompt' : 'Copy Prompt'}
              </button>
            </div>
          </div>
        )}
      </main>

      <ImageLightboxModal
        imageUrl={lightboxImage?.url ?? null}
        title={lightboxImage?.title}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
