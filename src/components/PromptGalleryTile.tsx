import { Check, Code2, Copy, Maximize2, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isVideoUrl } from '../lib/media';
import type { PromptItem } from '../types/prompt';

interface PromptGalleryTileProps {
  prompt: PromptItem;
  isCopied: boolean;
  onSelect: () => void;
  onCopy: () => void;
  onViewImage: () => void;
}

export function PromptGalleryTile({
  prompt,
  isCopied,
  onSelect,
  onCopy,
  onViewImage,
}: PromptGalleryTileProps) {
  const [failed, setFailed] = useState(false);
  const imageUrl = prompt.imageUrl?.trim() ?? '';
  const isVideo = isVideoUrl(imageUrl);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      aria-label={`Open prompt ${prompt.title}`}
      className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-900"
    >
      {imageUrl && !failed ? (
        isVideo ? (
          <>
            <video
              src={imageUrl}
              muted
              loop
              playsInline
              autoPlay
              preload="metadata"
              aria-label={prompt.title}
              onError={() => setFailed(true)}
              className="block h-auto w-full transition-transform duration-200 group-hover:scale-[1.02]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-950/65 text-white"
            >
              <Play className="h-3 w-3 fill-current" />
            </span>
          </>
        ) : (
          <img
            src={imageUrl}
            alt={prompt.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="block h-auto w-full transition-transform duration-200 group-hover:scale-[1.02]"
          />
        )
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/70 p-4 text-center text-slate-500 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/50 dark:text-slate-400">
          <Code2 className="h-5 w-5 text-indigo-500/80" />
          <span className="line-clamp-2 text-xs font-medium">{prompt.title}</span>
        </div>
      )}

      {/* Subtle hover scrim + quick actions; hidden at rest for pure image-only gallery */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-3 pt-10 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        <span className="min-w-0 truncate text-xs font-medium text-white">
          {prompt.title}
        </span>

        <div
          className="pointer-events-auto flex shrink-0 items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onCopy}
            aria-label={`Copy prompt ${prompt.title}`}
            title={isCopied ? 'Copied' : 'Copy prompt'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-950/70 text-white transition-colors hover:bg-slate-900"
          >
            {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          {imageUrl && !failed && (
            <button
              type="button"
              onClick={onViewImage}
              aria-label={`View original ${isVideo ? 'video' : 'image'} for ${prompt.title}`}
              title={`View original ${isVideo ? 'video' : 'image'}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-950/70 text-white transition-colors hover:bg-slate-900"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
