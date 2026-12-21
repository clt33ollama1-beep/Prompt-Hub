const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogv', '.ogg']);

export const ACCEPTED_MEDIA_TYPES =
  'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg';

export function isVideoUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/^data:video\//i.test(trimmed)) return true;

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    const pathname = parsed.pathname.toLowerCase();
    const dotIndex = pathname.lastIndexOf('.');
    if (dotIndex === -1) return false;
    return VIDEO_EXTENSIONS.has(pathname.slice(dotIndex));
  } catch {
    const clean = trimmed.split(/[?#]/)[0]?.toLowerCase() ?? '';
    const dotIndex = clean.lastIndexOf('.');
    if (dotIndex === -1) return false;
    return VIDEO_EXTENSIONS.has(clean.slice(dotIndex));
  }
}
