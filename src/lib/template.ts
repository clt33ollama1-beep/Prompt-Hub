import type { PromptItem } from '../types/prompt';

const VARIABLE_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

export function extractTemplateVariables(content: string, systemPrompt = ''): string[] {
  const seen = new Set<string>();
  const combined = `${systemPrompt}\n${content}`;
  let match: RegExpExecArray | null;
  VARIABLE_REGEX.lastIndex = 0;
  while ((match = VARIABLE_REGEX.exec(combined)) !== null) {
    if (match[1]) seen.add(match[1]);
  }
  return Array.from(seen);
}

export function renderTemplate(text: string, values: Record<string, string>): string {
  return text.replace(VARIABLE_REGEX, (full, name: string) => {
    const val = values[name];
    return val !== undefined && val !== '' ? val : full;
  });
}

export function formatPromptAsMarkdown(prompt: PromptItem, variableValues: Record<string, string> = {}): string {
  const lines: string[] = [];
  lines.push(`# ${prompt.title}`);
  if (prompt.description) {
    lines.push('', prompt.description);
  }
  lines.push(
    '',
    `- **Category:** ${prompt.categoryName}`,
    `- **Target Model:** ${prompt.targetModel}`,
    prompt.tags.length > 0 ? `- **Tags:** ${prompt.tags.map((t) => `#${t}`).join(' ')}` : ''
  );
  const renderedSystem = prompt.systemPrompt ? renderTemplate(prompt.systemPrompt, variableValues) : '';
  const renderedBody = renderTemplate(prompt.content, variableValues);
  if (renderedSystem) {
    lines.push('', '## System Prompt', '', '```text', renderedSystem, '```');
  }
  lines.push('', '## Prompt', '', '```text', renderedBody, '```');
  return lines.filter((l, idx, arr) => !(l === '' && arr[idx - 1] === '')).join('\n');
}

export function formatRelativeDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function normalizeTag(raw: string): string {
  return Array.from(
    raw
      .normalize('NFC')
      .trim()
      .toLowerCase()
      .replace(/^[#\s]+/, '')
      .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-')
      .replace(/^-+|-+$/g, '')
  )
    .slice(0, 32)
    .join('');
}

export function getShareUrl(slug: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('share', slug);
  return url.toString();
}
