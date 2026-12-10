import { Code2 } from 'lucide-react';
import { useEffect, useState } from 'react';

interface PromptCoverProps {
  imageUrl?: string;
  title: string;
  categoryName?: string;
  className?: string;
  compact?: boolean;
}

export function PromptCover({
  imageUrl,
  title,
  categoryName,
  className = '',
  compact = false,
}: PromptCoverProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const trimmed = imageUrl?.trim() ?? '';

  if (trimmed && !failed) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}>
        <img
          src={trimmed}
          alt={`${title} cover`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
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
