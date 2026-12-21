import { Code2, Maximize2, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isVideoUrl } from '../lib/media';

interface PromptCoverProps {
  imageUrl?: string;
  title: string;
  categoryName?: string;
  className?: string;
  compact?: boolean;
  imageFit?: 'cover' | 'contain';
  showVideoControls?: boolean;
  onImageClick?: () => void;
}

export function PromptCover({
  imageUrl,
  title,
  categoryName,
  className = '',
  compact = false,
  imageFit = 'cover',
  showVideoControls = false,
  onImageClick,
}: PromptCoverProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const trimmed = imageUrl?.trim() ?? '';
  const isVideo = isVideoUrl(trimmed);
  const fitClass = imageFit === 'contain' ? 'object-contain' : 'object-cover';

  if (trimmed && !failed) {
    if (isVideo && showVideoControls) {
      return (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`relative flex items-center justify-center overflow-hidden bg-slate-950 ${className}`}
        >
          <video
            src={trimmed}
            controls
            playsInline
            loop
            preload="metadata"
            aria-label={`${title} cover video`}
            onError={() => setFailed(true)}
            className={`h-full w-full ${fitClass}`}
          />
        </div>
      );
    }

    if (onImageClick) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onImageClick();
          }}
          aria-label={`View original ${isVideo ? 'video' : 'image'} for ${title}`}
          title={`Click to view original ${isVideo ? 'video' : 'image'}`}
          className={`group/cover relative flex items-center justify-center overflow-hidden bg-slate-100 p-0 text-left cursor-zoom-in focus-visible:outline-2 focus-visible:outline-indigo-600 dark:bg-slate-800 ${className}`}
        >
          {isVideo ? (
            <video
              src={trimmed}
              muted
              loop
              playsInline
              autoPlay
              preload="metadata"
              aria-label={`${title} cover video`}
              onError={() => setFailed(true)}
              className={`h-full w-full ${fitClass} transition-transform duration-200 ${
                imageFit === 'cover' ? 'group-hover/cover:scale-[1.03]' : 'group-hover/cover:scale-[1.01]'
              }`}
            />
          ) : (
            <img
              src={trimmed}
              alt={`${title} cover`}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className={`h-full w-full ${fitClass} transition-transform duration-200 ${
                imageFit === 'cover' ? 'group-hover/cover:scale-[1.03]' : 'group-hover/cover:scale-[1.01]'
              }`}
            />
          )}
          {isVideo && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-950/65 text-white"
            >
              <Play className="h-3 w-3 fill-current" />
            </span>
          )}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 bottom-2 inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-950/65 text-white opacity-0 transition-opacity duration-150 group-hover/cover:opacity-100 group-focus-visible/cover:opacity-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </span>
        </button>
      );
    }

    return (
      <div className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}>
        {isVideo ? (
          <>
            <video
              src={trimmed}
              muted
              loop
              playsInline
              autoPlay
              preload="metadata"
              aria-label={`${title} cover video`}
              onError={() => setFailed(true)}
              className={`h-full w-full ${fitClass}`}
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
            src={trimmed}
            alt={`${title} cover`}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={`h-full w-full ${fitClass}`}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/50 ${className}`}
      aria-label={`${title} visual placeholder`}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35 dark:opacity-20"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="prompt-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
              className="text-slate-300 dark:text-slate-700"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#prompt-grid)" />
      </svg>

      <div className="relative flex items-center gap-2 px-4 text-slate-500 dark:text-slate-400">
        <Code2 className={compact ? 'h-4 w-4 text-indigo-500/80' : 'h-5 w-5 text-indigo-500/80'} />
        <span className="font-mono text-xs font-medium tracking-tight truncate max-w-[220px]">
          {categoryName || title}
        </span>
      </div>
    </div>
  );
}
