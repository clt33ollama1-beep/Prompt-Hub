import { Check, Copy, Eye, ImagePlus, Link2, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { uploadPromptImageApi } from '../lib/api';
import { copyTextToClipboard } from '../lib/clipboard';
import { PRESET_COVERS } from '../lib/covers';
import { ACCEPTED_MEDIA_TYPES } from '../lib/media';
import {
  extractTemplateVariables,
  formatRelativeDate,
  getShareUrl,
  normalizeTag,
  renderTemplate,
} from '../lib/template';
import { useBackdropClose } from '../lib/useBackdropClose';
import type { Category, PromptInput, PromptItem, TagSummary } from '../types/prompt';
import { PromptCover } from './PromptCover';

const MODEL_PRESETS = [
  'Any Model',
  'Claude 3.7 Sonnet',
  'GPT-4o',
  'Gemini 2.5 Pro',
  'o3-mini',
  'DeepSeek R1',
];

function renderHighlightedSegments(text: string, values: Record<string, string>) {
  const parts = text.split(/(\{\{\s*[a-zA-Z0-9_.-]+\s*\}\})/g);
  return parts.map((part, idx) => {
    const match = /^\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}$/.exec(part);
    if (!match) return <span key={idx}>{part}</span>;
    const varName = match[1];
    const val = values[varName];
    if (val !== undefined && val !== '') {
      return (
        <span
          key={idx}
          className="rounded bg-emerald-500/15 px-0.5 text-emerald-700 dark:text-emerald-300"
        >
          {val}
        </span>
      );
    }
    return (
      <span
        key={idx}
        className="rounded bg-indigo-500/15 px-0.5 font-semibold text-indigo-700 dark:text-indigo-300"
      >
        {part}
      </span>
    );
  });
}

interface PromptEditorModalProps {
  open: boolean;
  editingPrompt: PromptItem | null;
  categories: Category[];
  existingTags: TagSummary[];
  defaultCategoryId?: string;
  onClose: () => void;
  onSave: (input: PromptInput, existingId?: string) => Promise<void>;
  onDelete?: (promptId: string) => Promise<void>;
  onViewImage?: (imageUrl: string, title: string) => void;
}

export function PromptEditorModal({
  open,
  editingPrompt,
  categories,
  existingTags,
  defaultCategoryId,
  onClose,
  onSave,
  onDelete,
  onViewImage,
}: PromptEditorModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [targetModel, setTargetModel] = useState('Any Model');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<'preview' | 'share' | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const backdropCloseProps = useBackdropClose(onClose);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.name.localeCompare(b.name)),
    [categories]
  );

  useEffect(() => {
    if (!open) return;
    if (editingPrompt) {
      setTitle(editingPrompt.title);
      setDescription(editingPrompt.description);
      setImageUrl(editingPrompt.imageUrl ?? '');
      setCategoryId(editingPrompt.categoryId);
      setTargetModel(editingPrompt.targetModel);
      setSystemPrompt(editingPrompt.systemPrompt);
      setContent(editingPrompt.content);
      setTags(editingPrompt.tags);
      setIsFavorite(editingPrompt.isFavorite);
      setIsShared(editingPrompt.isShared);
    } else {
      setTitle('');
      setDescription('');
      setImageUrl('');
      setCategoryId(defaultCategoryId || sortedCategories[0]?.id || '');
      setTargetModel('Any Model');
      setSystemPrompt('');
      setContent('');
      setTags([]);
      setIsFavorite(false);
      setIsShared(false);
    }
    setTagInput('');
    setVarValues({});
    setCopiedKey(null);
    setConfirmDelete(false);
    setDeleting(false);
    setError(null);
  }, [open, editingPrompt, defaultCategoryId, sortedCategories]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const detectedVars = useMemo(
    () => extractTemplateVariables(content, systemPrompt),
    [content, systemPrompt]
  );

  const suggestedTags = useMemo(() => {
    const cleanInput = tagInput.normalize('NFC').trim().toLowerCase().replace(/^#+/, '');
    return existingTags
      .map((t) => t.tag)
      .filter((t) => !tags.includes(t) && (!cleanInput || t.includes(cleanInput)))
      .sort((a, b) => a.localeCompare(b));
  }, [existingTags, tags, tagInput]);

  const activeCategoryName = useMemo(
    () => categories.find((c) => c.id === categoryId)?.name ?? 'Uncategorized',
    [categories, categoryId]
  );

  if (!open) return null;

  const commitTags = (raw: string) => {
    const parts = raw
      .split(/[,，]+/)
      .map((part) => normalizeTag(part))
      .filter(Boolean);
    if (parts.length === 0) return;
    setTags((prev) => {
      const next = [...prev];
      for (const clean of parts) {
        if (!next.includes(clean) && next.length < 12) {
          next.push(clean);
        }
      }
      return next;
    });
  };

  const addTag = (raw: string) => {
    commitTags(raw);
    setTagInput('');
  };

  const processTagInputValue = (val: string, isComposing: boolean) => {
    if (!isComposing && /[,，]/.test(val)) {
      const endsWithSeparator = /[,，]\s*$/.test(val);
      const chunks = val.split(/[,，]/);
      const trailing = endsWithSeparator ? '' : (chunks.pop() ?? '').trimStart();
      const completed = chunks.join(',');
      if (completed.trim()) {
        commitTags(completed);
      }
      setTagInput(trailing);
      return;
    }
    setTagInput(val);
  };

  const handleTagInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const isComposing = Boolean((e.nativeEvent as InputEvent).isComposing);
    processTagInputValue(e.target.value, isComposing);
  };

  const handleTagCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    processTagInputValue(e.currentTarget.value, false);
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    setError(null);
    try {
      const uploadedUrl = await uploadPromptImageApi(file);
      setImageUrl(uploadedUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const markCopied = (key: 'preview' | 'share') => {
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!title.trim()) {
      setError('Please enter a prompt title.');
      return;
    }
    if (!content.trim()) {
      setError('Please enter the prompt template body.');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const pendingTags = tagInput
        .split(/[,，]+/)
        .map((part) => normalizeTag(part))
        .filter(Boolean);
      const finalTags = pendingTags.length > 0
        ? Array.from(new Set([...tags, ...pendingTags])).slice(0, 12)
        : tags;

      await onSave(
        {
          title: title.trim(),
          description: description.trim(),
          imageUrl: imageUrl.trim(),
          categoryId,
          targetModel: targetModel.trim() || 'Any Model',
          systemPrompt: systemPrompt.trim(),
          content: content.trim(),
          tags: finalTags,
          isFavorite,
          isShared,
        },
        editingPrompt?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save prompt.');
    } finally {
      setSaving(false);
    }
  };

  const lineCount = content ? content.split('\n').length : 0;
  const combinedText = `${systemPrompt}\n${content}`.trim();
  const wordCount = combinedText ? combinedText.split(/\s+/).length : 0;
  const estTokens = combinedText ? Math.ceil(combinedText.length / 4) : 0;
  const shareUrl = editingPrompt?.shareSlug ? getShareUrl(editingPrompt.shareSlug) : null;
  const hasFilledVars = Object.values(varValues).some((v) => v.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-1.5 sm:p-3 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-editor-title"
      {...backdropCloseProps}
    >
      <div
        className="flex h-[96vh] sm:h-[94vh] w-full max-w-[1680px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            handleSubmit();
          }
        }}
      >
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-800">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h2
              id="prompt-editor-title"
              className="font-display text-base font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap"
            >
              {editingPrompt ? 'Edit Prompt' : 'New Prompt'}
            </h2>
            <span className="hidden md:inline font-mono text-xs text-slate-400 dark:text-slate-500">
              {activeCategoryName} · {targetModel || 'Any Model'}
            </span>
            {editingPrompt && (
              <span className="hidden lg:inline font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                · {editingPrompt.copyCount} copies · Updated {formatRelativeDate(editingPrompt.updatedAt)}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden sm:inline font-mono text-[11px] text-slate-400 dark:text-slate-500">
              Esc to close · ⌘Enter to save
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close popup editor"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="shrink-0 border-b border-rose-200 bg-rose-50 px-5 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* 3-Column Single-View Workspace */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-12 lg:overflow-hidden"
        >
          {/* Left Column: Cover Images & Metadata */}
          <div className="order-1 space-y-3 p-4 lg:col-span-4 xl:col-span-3 lg:overflow-y-auto lg:border-r lg:border-slate-200 dark:lg:border-slate-800">
            {/* Cover Image Picker */}
            <div className="space-y-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <ImagePlus className="h-3.5 w-3.5 text-slate-400" />
                  Cover Image / Video
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => imageInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Upload className="h-3 w-3" />
                    {uploadingImage ? 'Uploading...' : 'Upload'}
                  </button>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  )}
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept={ACCEPTED_MEDIA_TYPES}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleImageUpload(file);
                        e.target.value = '';
                      }
                    }}
                  />
                </div>
              </div>

              {imageUrl && (
                <PromptCover
                  imageUrl={imageUrl}
                  title={title || 'Prompt cover'}
                  categoryName={activeCategoryName}
                  onImageClick={
                    imageUrl.trim() && onViewImage
                      ? () => onViewImage(imageUrl.trim(), title.trim() || 'Prompt cover')
                      : undefined
                  }
                  className="h-24 w-full rounded-lg border border-slate-200 dark:border-slate-800"
                />
              )}

              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Paste image or video URL, or select a preset..."
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />

              <div className="grid grid-cols-3 gap-1.5">
                {PRESET_COVERS.map((preset) => {
                  const isSelected = imageUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setImageUrl(isSelected ? '' : preset.url)}
                      className={`group relative overflow-hidden rounded-md border text-left transition-colors ${
                        isSelected
                          ? 'border-indigo-600 ring-2 ring-indigo-600/30 dark:border-indigo-400'
                          : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className="h-9 w-full object-cover"
                      />
                      <span className="block truncate bg-white/95 px-1 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-900/95 dark:text-slate-300">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Strict TypeScript Boundary Refactor"
                maxLength={140}
                autoFocus
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Short Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="When to use this prompt and expected output"
                maxLength={400}
                className="w-full resize-none rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                >
                  {sortedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Target Model
                </label>
                <input
                  type="text"
                  list="model-presets"
                  value={targetModel}
                  onChange={(e) => setTargetModel(e.target.value)}
                  placeholder="Any Model"
                  maxLength={64}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                />
                <datalist id="model-presets">
                  {MODEL_PRESETS.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Tags Input */}
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tags ({tags.length}/12)
              </label>
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus-within:border-indigo-500 dark:border-slate-800 dark:bg-slate-950">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-0.5 font-mono text-xs font-medium text-indigo-700 dark:text-indigo-300"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                      aria-label={`Remove tag ${tag}`}
                      className="text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={tagInput}
                  onChange={handleTagInputChange}
                  onCompositionEnd={handleTagCompositionEnd}
                  onKeyDown={handleTagKeyDown}
                  placeholder={tags.length === 0 ? 'typescript, 写实人像...' : 'Add tag...'}
                  className="min-w-[100px] flex-1 bg-transparent font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                {tagInput.trim() && (
                  <button
                    type="button"
                    onClick={() => addTag(tagInput)}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <Plus className="h-3 w-3" />
                    Add
                  </button>
                )}
              </div>
              {suggestedTags.length > 0 && (
                <div className="flex max-h-24 flex-wrap items-center gap-x-2.5 gap-y-1 overflow-y-auto pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="shrink-0">Quick add ({suggestedTags.length}):</span>
                  {suggestedTags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addTag(t)}
                      className="font-mono hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Visibility & Share Controls */}
            <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isFavorite}
                    onChange={(e) => setIsFavorite(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Favorite
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isShared}
                    onChange={(e) => setIsShared(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Shareable link
                </label>
              </div>

              {isShared && shareUrl && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <span className="truncate">{shareUrl}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (await copyTextToClipboard(shareUrl)) {
                        markCopied('share');
                      }
                    }}
                    className="inline-flex shrink-0 items-center gap-1 font-sans font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {copiedKey === 'share' ? <Check className="h-3 w-3 text-emerald-600" /> : <Link2 className="h-3 w-3" />}
                    {copiedKey === 'share' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
              {isShared && !shareUrl && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  A public share link will be created when saved.
                </p>
              )}
            </div>
          </div>

          {/* Middle Column: Live Variable Sandbox, Metrics & Rendered Preview */}
          <div className="order-3 lg:order-2 flex min-h-0 flex-col gap-3 bg-slate-50/50 p-4 lg:col-span-3 xl:col-span-4 lg:overflow-hidden lg:border-r lg:border-slate-200 dark:bg-slate-950/40 dark:lg:border-slate-800">
            {/* Prompt Snapshot & Metrics */}
            <div className="shrink-0 space-y-1 border-b border-slate-200 pb-2.5 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Eye className="h-3.5 w-3.5 text-slate-400" />
                  Live Output & Metrics
                </span>
                <button
                  type="button"
                  disabled={!combinedText}
                  onClick={async () => {
                    const renderedSys = systemPrompt ? renderTemplate(systemPrompt, varValues) : '';
                    const renderedBody = renderTemplate(content, varValues);
                    const full = renderedSys ? `${renderedSys}\n\n---\n\n${renderedBody}` : renderedBody;
                    if (await copyTextToClipboard(full)) {
                      markCopied('preview');
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {copiedKey === 'preview' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === 'preview' ? 'Copied' : 'Copy Output'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                <span>{wordCount} words</span>
                <span aria-hidden="true">·</span>
                <span>~{estTokens} est. tokens</span>
                <span aria-hidden="true">·</span>
                <span>{detectedVars.length} {detectedVars.length === 1 ? 'var' : 'vars'}</span>
                {editingPrompt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Created {formatRelativeDate(editingPrompt.createdAt)}</span>
                  </>
                )}
              </div>
            </div>

            {/* Interactive Template Variable Sandbox */}
            {detectedVars.length > 0 && (
              <div className="shrink-0 space-y-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Test Variables ({detectedVars.length})
                  </span>
                  {hasFilledVars && (
                    <button
                      type="button"
                      onClick={() => setVarValues({})}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                </div>
                <div className="grid max-h-36 grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {detectedVars.map((variable) => (
                    <label key={variable} className="block space-y-0.5">
                      <span className="block truncate font-mono text-[11px] text-slate-600 dark:text-slate-400">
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
                        placeholder={`Test ${variable}...`}
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Live Rendered Preview */}
            <div className="flex min-h-[200px] flex-1 flex-col space-y-2 overflow-hidden">
              {systemPrompt.trim() && (
                <div className="shrink-0 space-y-1">
                  <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Rendered System
                  </span>
                  <pre className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[12px] leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                    {renderHighlightedSegments(systemPrompt, varValues)}
                  </pre>
                </div>
              )}

              <div className="flex min-h-0 flex-1 flex-col space-y-1">
                <span className="block shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Rendered Prompt Preview
                </span>
                <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-[12.5px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                  {content.trim() ? (
                    <pre className="whitespace-pre-wrap font-mono">
                      {renderHighlightedSegments(content, varValues)}
                    </pre>
                  ) : (
                    <p className="font-sans text-xs text-slate-400 dark:text-slate-500">
                      Start typing your prompt template to preview variable substitutions, token estimates, and final formatted output here.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: System Instructions & Prompt Template Editor */}
          <div className="order-2 lg:order-3 flex min-h-0 flex-col gap-3 p-4 lg:col-span-5 xl:col-span-5 lg:overflow-hidden">
            <div className="shrink-0 space-y-1">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  System Instructions (optional)
                </label>
                <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                  {systemPrompt.length} chars
                </span>
              </div>
              <textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                rows={4}
                placeholder="Role, tone, or strict output constraints..."
                className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 font-mono text-[12.5px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950"
              />
            </div>

            <div className="flex min-h-[260px] flex-1 flex-col space-y-1">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Prompt Template
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Syntax: <code className="font-mono text-indigo-600 dark:text-indigo-400">{'{{variable}}'}</code>
                </span>
              </div>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your prompt template here..."
                className="min-h-[220px] w-full flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 font-mono text-[13px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950"
              />
              <div className="flex shrink-0 items-center justify-between gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate">
                  {detectedVars.length > 0
                    ? `Detected: ${detectedVars.map((v) => `{{${v}}}`).join('  ')}`
                    : 'No {{variables}} detected'}
                </span>
                <span className="shrink-0 tabular-nums text-slate-400 dark:text-slate-500">
                  {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {content.length} chars
                </span>
              </div>
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-800">
          <div className="flex items-center gap-3">
            {editingPrompt && onDelete && (
              !confirmDelete ? (
                <button
                  type="button"
                  disabled={saving || deleting}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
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
                      setError(null);
                      try {
                        await onDelete(editingPrompt.id);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Failed to delete prompt.');
                      } finally {
                        setDeleting(false);
                        setConfirmDelete(false);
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
              )
            )}
            <span className="hidden sm:inline font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
              {tags.length} {tags.length === 1 ? 'tag' : 'tags'} · {detectedVars.length} {detectedVars.length === 1 ? 'variable' : 'variables'} · ~{estTokens} tokens
            </span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || uploadingImage || deleting}
              onClick={() => handleSubmit()}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:text-slate-950"
            >
              {saving ? 'Saving...' : editingPrompt ? 'Save Changes' : 'Save Prompt'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
