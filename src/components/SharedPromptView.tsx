import { ArrowLeft, BookmarkPlus, Check, Copy, Link2, Maximize2, Share2 } from 'lucide-react';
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
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8">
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

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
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
        ) : (() => {
          const renderedSystem = prompt.systemPrompt ? renderTemplate(prompt.systemPrompt, varValues) : '';
          const renderedContent = renderTemplate(prompt.content, varValues);
          const lineCount = renderedContent ? renderedContent.split('\n').length : 0;
          const combinedText = `${renderedSystem}\n${renderedContent}`.trim();
          const wordCount = combinedText ? combinedText.split(/\s+/).length : 0;
          const estTokens = combinedText ? Math.ceil(combinedText.length / 4) : 0;

          return (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {/* Top Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
                <div className="min-w-0 space-y-1.5">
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
                    <p className="max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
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

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(window.location.href);
                      markCopied('link');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    {copiedKey === 'link' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5" />}
                    {copiedKey === 'link' ? 'Link Copied' : 'Copy Link'}
                  </button>
                  <button
                    type="button"
                    disabled={forking}
                    onClick={handleFork}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    {forking ? 'Saving...' : 'Save to My Library'}
                  </button>
                </div>
              </div>

              {/* Left & Right Split Body: Image & Variables on Left, System & Prompt Template on Right */}
              <div className="flex flex-col lg:grid lg:grid-cols-12">
                {/* Left Column */}
                <div className="flex flex-col gap-5 border-b border-slate-200 bg-slate-50/60 p-5 sm:p-6 lg:col-span-5 xl:col-span-4 lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Cover Image
                      </h2>
                      {prompt.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxImage({ url: prompt.imageUrl!, title: prompt.title })}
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
                      onImageClick={
                        prompt.imageUrl
                          ? () => setLightboxImage({ url: prompt.imageUrl!, title: prompt.title })
                          : undefined
                      }
                      className="h-64 sm:h-80 lg:h-[360px] w-full rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-slate-200/80 pt-3 font-mono text-[11px] tabular-nums text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                    <span>{wordCount} words</span>
                    <span aria-hidden="true">·</span>
                    <span>~{estTokens} est. tokens</span>
                    <span aria-hidden="true">·</span>
                    <span>{variables.length} {variables.length === 1 ? 'var' : 'vars'}</span>
                  </div>

                  {variables.length > 0 && (
                    <div className="space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Fill Template Variables ({variables.length})
                        </h2>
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
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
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
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column */}
                <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-6 lg:col-span-7 xl:col-span-8">
                  {renderedSystem && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          System Instructions
                        </h2>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(renderedSystem);
                            markCopied('system');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                        >
                          {copiedKey === 'system' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                          {copiedKey === 'system' ? 'Copied' : 'Copy system'}
                        </button>
                      </div>
                      <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                        {renderedSystem}
                      </pre>
                    </div>
                  )}

                  <div className="flex flex-1 flex-col space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Prompt Template
                      </h2>
                      <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                        {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {renderedContent.length} chars
                      </span>
                    </div>
                    <pre className="min-h-[240px] flex-1 overflow-x-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-[13px] leading-relaxed text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
                      {renderedContent}
                    </pre>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(formatPromptAsMarkdown(prompt, varValues));
                    markCopied('md');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {copiedKey === 'md' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
                  {copiedKey === 'md' ? 'Markdown Copied' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      renderedSystem ? `${renderedSystem}\n\n---\n\n${renderedContent}` : renderedContent
                    );
                    await recordPromptCopyApi(prompt.id).catch(() => null);
                    markCopied('prompt');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap"
                >
                  {copiedKey === 'prompt' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'prompt' ? 'Copied Prompt' : 'Copy Prompt'}
                </button>
              </div>
            </div>
          );
        })()}
      </main>

      <ImageLightboxModal
        imageUrl={lightboxImage?.url ?? null}
        title={lightboxImage?.title}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
