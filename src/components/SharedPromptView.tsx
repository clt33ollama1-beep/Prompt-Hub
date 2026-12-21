import { ArrowLeft, BookmarkPlus, Check, Copy, Link2, Maximize2, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { fetchSharedPromptApi, forkSharedPromptApi, recordPromptCopyApi } from '../lib/api';
import { copyTextToClipboard } from '../lib/clipboard';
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

function readShareSessionState(slug: string): {
  varValues: Record<string, string>;
  lightboxImage: { url: string; title: string } | null;
} {
  try {
    const raw = sessionStorage.getItem(`prompthub-share-state:${slug}`);
    if (!raw) return { varValues: {}, lightboxImage: null };
    const parsed = JSON.parse(raw) as {
      varValues?: unknown;
      lightboxImage?: { url?: unknown; title?: unknown } | null;
    };
    const varValues: Record<string, string> = {};
    if (parsed.varValues && typeof parsed.varValues === 'object') {
      for (const [k, v] of Object.entries(parsed.varValues)) {
        if (typeof v === 'string') varValues[k] = v;
      }
    }
    const lb =
      parsed.lightboxImage &&
      typeof parsed.lightboxImage.url === 'string' &&
      parsed.lightboxImage.url.trim()
        ? {
            url: parsed.lightboxImage.url,
            title:
              typeof parsed.lightboxImage.title === 'string'
                ? parsed.lightboxImage.title
                : 'Prompt Image',
          }
        : null;
    return { varValues, lightboxImage: lb };
  } catch {
    return { varValues: {}, lightboxImage: null };
  }
}

export function SharedPromptView({ slug, onExitShare, onForkedPrompt }: SharedPromptViewProps) {
  const [prompt, setPrompt] = useState<PromptItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [varValues, setVarValues] = useState<Record<string, string>>(
    () => readShareSessionState(slug).varValues
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [forking, setForking] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(
    () => readShareSessionState(slug).lightboxImage
  );

  useEffect(() => {
    const saved = readShareSessionState(slug);
    setVarValues(saved.varValues);
    setLightboxImage(saved.lightboxImage);

    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchSharedPromptApi(slug)
      .then((data) => {
        if (!cancelled) {
          setPrompt(data);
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

  useEffect(() => {
    try {
      sessionStorage.setItem(
        `prompthub-share-state:${slug}`,
        JSON.stringify({ varValues, lightboxImage })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [slug, varValues, lightboxImage]);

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
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-8">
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

      <main className="mx-auto max-w-[1680px] px-4 py-6 sm:px-6">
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
            <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:h-[calc(100vh-6.75rem)] dark:border-slate-800 dark:bg-slate-900">
              {/* Top Header */}
              <div className="flex shrink-0 flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-3.5 sm:px-6 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{prompt.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{prompt.targetModel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Updated {formatRelativeDate(prompt.updatedAt)}</span>
                  </div>
                  <h1 className="mt-1 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {prompt.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      if (await copyTextToClipboard(window.location.href)) {
                        markCopied('link');
                      }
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

              {/* Three-Pane Body: Image on Left, Variables & Overview in Center, System & Prompt Template on Right */}
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-12 lg:overflow-hidden">
                {/* Left Column: Cover Image */}
                <div className="flex shrink-0 flex-col bg-slate-50/60 p-4 sm:p-5 lg:col-span-4 lg:min-h-0 lg:overflow-hidden lg:border-r lg:border-slate-200 dark:bg-slate-950/40 dark:lg:border-slate-800">
                  <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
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
                    showVideoControls
                    onImageClick={
                      prompt.imageUrl
                        ? () => setLightboxImage({ url: prompt.imageUrl!, title: prompt.title })
                        : undefined
                    }
                    className="h-60 sm:h-72 lg:h-auto lg:flex-1 lg:min-h-0 w-full rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
                  />
                </div>

                {/* Center Column: Overview, Tags, Metrics & Template Variables */}
                <div className="space-y-4 border-b border-slate-200 p-5 sm:p-6 lg:col-span-3 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-slate-800">
                  {prompt.description && (
                    <div className="space-y-1">
                      <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Overview
                      </h2>
                      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        {prompt.description}
                      </p>
                    </div>
                  )}

                  {prompt.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {prompt.tags.map((tag) => (
                        <span key={tag} className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          #{tag}
                        </span>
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

                  {/* Template Variables */}
                  <div className="space-y-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Template Variables ({variables.length})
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
                    {variables.length > 0 ? (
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
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          System Instructions
                        </h2>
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
                      <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Prompt Template
                      </h2>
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

              {/* Footer */}
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5 sm:px-6 dark:border-slate-800">
                <button
                  type="button"
                  onClick={async () => {
                    if (await copyTextToClipboard(formatPromptAsMarkdown(prompt, varValues))) {
                      markCopied('md');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {copiedKey === 'md' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
                  {copiedKey === 'md' ? 'Markdown Copied' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const copied = await copyTextToClipboard(
                      renderedSystem ? `${renderedSystem}\n\n---\n\n${renderedContent}` : renderedContent
                    );
                    if (copied) {
                      await recordPromptCopyApi(prompt.id).catch(() => null);
                      markCopied('prompt');
                    }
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
