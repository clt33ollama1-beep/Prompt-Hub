import { Download, Maximize2, Minimize2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isVideoUrl } from '../lib/media';
import { useBackdropClose } from '../lib/useBackdropClose';

interface ImageLightboxModalProps {
  imageUrl: string | null;
  title?: string;
  onClose: () => void;
}

export function ImageLightboxModal({ imageUrl, title, onClose }: ImageLightboxModalProps) {
  const [actualSize, setActualSize] = useState(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const backdropCloseProps = useBackdropClose(onClose);

  useEffect(() => {
    setActualSize(false);
    setDimensions(null);
    setFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    if (!imageUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  const isVideo = isVideoUrl(imageUrl);
  const downloadName = title
    ? `${title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || (isVideo ? 'prompt-video' : 'prompt-image')}`
    : isVideo
      ? 'prompt-video'
      : 'prompt-image';

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-slate-950/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title ? `Original ${isVideo ? 'video' : 'image'} for ${title}` : `Original ${isVideo ? 'video' : 'image'} viewer`}
    >
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="truncate text-sm font-medium text-white">
            {title || (isVideo ? 'Original Video' : 'Original Image')}
          </span>
          {dimensions && (
            <span className="shrink-0 font-mono text-xs tabular-nums text-slate-400">
              {dimensions.width} × {dimensions.height}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setActualSize((prev) => !prev)}
            disabled={failed}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-40 whitespace-nowrap"
          >
            {actualSize ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {actualSize ? 'Fit Screen' : 'Original 1:1'}
          </button>

          <a
            href={imageUrl}
            download={downloadName}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close image viewer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable / Centered Canvas */}
      <div
        className="flex min-h-0 flex-1 overflow-auto p-4 sm:p-8"
        {...backdropCloseProps}
      >
        {failed ? (
          <div className="m-auto rounded-xl border border-white/10 bg-slate-900 px-6 py-5 text-center text-sm text-slate-300">
            {isVideo ? 'Unable to load original video.' : 'Unable to load original image.'}
          </div>
        ) : isVideo ? (
          <video
            src={imageUrl}
            controls
            autoPlay
            playsInline
            loop
            preload="metadata"
            aria-label={title ? `${title} original video` : 'Original video'}
            onLoadedMetadata={(e) => {
              const video = e.currentTarget;
              if (video.videoWidth && video.videoHeight) {
                setDimensions({ width: video.videoWidth, height: video.videoHeight });
              }
            }}
            onError={() => setFailed(true)}
            className={`m-auto rounded-lg bg-black shadow-2xl ${
              actualSize ? 'max-h-none max-w-none' : 'max-h-full max-w-full object-contain'
            }`}
          />
        ) : (
          <img
            src={imageUrl}
            alt={title ? `${title} original` : 'Original image'}
            referrerPolicy="no-referrer"
            onClick={() => setActualSize((prev) => !prev)}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth && img.naturalHeight) {
                setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
              }
            }}
            onError={() => setFailed(true)}
            title={actualSize ? 'Click to fit screen' : 'Click to view 1:1 original size'}
            className={`m-auto rounded-lg shadow-2xl select-none ${
              actualSize
                ? 'max-h-none max-w-none cursor-zoom-out'
                : 'max-h-full max-w-full object-contain cursor-zoom-in'
            }`}
          />
        )}
      </div>
    </div>
  );
}
