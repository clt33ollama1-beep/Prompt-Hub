import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Category, PromptInput, PromptItem, SortOption, TagSummary } from '../src/types/prompt.ts';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const LEGACY_DB_PATH = path.join(DATA_DIR, 'promptshelf.db');
export const DB_PATH = path.join(DATA_DIR, 'prompthub.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

if (!fs.existsSync(DB_PATH) && fs.existsSync(LEGACY_DB_PATH)) {
  fs.renameSync(LEGACY_DB_PATH, DB_PATH);
  for (const suffix of ['-wal', '-shm']) {
    if (fs.existsSync(`${LEGACY_DB_PATH}${suffix}`)) {
      fs.renameSync(`${LEGACY_DB_PATH}${suffix}`, `${DB_PATH}${suffix}`);
    }
  }
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS prompts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    system_prompt TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    target_model TEXT NOT NULL DEFAULT 'Any Model',
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_shared INTEGER NOT NULL DEFAULT 0,
    share_slug TEXT UNIQUE,
    copy_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS prompt_tags (
    prompt_id TEXT NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
    tag TEXT NOT NULL,
    PRIMARY KEY (prompt_id, tag)
  );

  CREATE INDEX IF NOT EXISTS idx_prompts_category ON prompts(category_id);
  CREATE INDEX IF NOT EXISTS idx_prompts_updated ON prompts(updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_prompts_share_slug ON prompts(share_slug);
  CREATE INDEX IF NOT EXISTS idx_prompt_tags_tag ON prompt_tags(tag);
`);

const SEED_IMAGE_MAP: Record<string, string> = {
  'prm-sec-audit': '/src/assets/images/cover_security_audit_1796916835031.jpg',
  'prm-sql-index': '/src/assets/images/cover_sql_database_1796916834873.jpg',
  'prm-rca-trace': '/src/assets/images/cover_debugging_trace_1796916835856.jpg',
  'prm-ts-refactor': '/src/assets/images/cover_typescript_refactor_1796916833186.jpg',
  'prm-adr-draft': '/src/assets/images/cover_architecture_adr_1796916833346.jpg',
  'prm-docker-hardening': '/src/assets/images/cover_devops_containers_1796916836100.jpg',
};

function migrateSchema(): void {
  const columns = db.prepare('PRAGMA table_info(prompts)').all() as { name: string }[];
  const hasImageUrl = columns.some((c) => c.name === 'image_url');
  if (!hasImageUrl) {
    db.exec("ALTER TABLE prompts ADD COLUMN image_url TEXT NOT NULL DEFAULT '';");
  }
  const updateSeedImg = db.prepare(
    "UPDATE prompts SET image_url = ? WHERE id = ? AND (image_url IS NULL OR image_url = '' OR image_url LIKE '/src/assets/images/cover_%')"
  );
  for (const [id, url] of Object.entries(SEED_IMAGE_MAP)) {
    updateSeedImg.run(url, id);
  }
}

migrateSchema();

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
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

export function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 2048);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return '';
}

function generateShareSlug(title: string): string {
  const base = slugify(title).slice(0, 36) || 'prompt';
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base}-${suffix}`;
}

const IMAGE_EXT_MAP: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
};

const VIDEO_EXT_MAP: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/ogg': 'ogv',
};

const MEDIA_EXT_MAP: Record<string, string> = {
  ...IMAGE_EXT_MAP,
  ...VIDEO_EXT_MAP,
};

export function saveUploadedImageBuffer(buffer: Buffer, mimeType: string): string {
  const cleanMime = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
  const ext = MEDIA_EXT_MAP[cleanMime];
  if (!ext) {
    throw new Error(
      'Unsupported media format. Please upload PNG, JPEG, WebP, GIF, AVIF, BMP, MP4, WebM, MOV, M4V, or OGG.'
    );
  }
  if (buffer.length === 0) {
    throw new Error('Uploaded media file is empty.');
  }
  const prefix = cleanMime in VIDEO_EXT_MAP ? 'vid' : 'img';
  const filename = `${prefix}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

export function saveUploadedImage(dataUrl: string): string {
  const match =
    /^data:((?:image\/(?:png|jpeg|jpg|webp|gif|avif|bmp)|video\/(?:mp4|webm|quicktime|x-m4v|ogg)));base64,([A-Za-z0-9+/=]+)$/.exec(
      dataUrl.trim()
    );
  if (!match) {
    throw new Error(
      'Unsupported media format. Please upload PNG, JPEG, WebP, GIF, AVIF, BMP, MP4, WebM, MOV, M4V, or OGG.'
    );
  }
  const mime = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  return saveUploadedImageBuffer(buffer, mime);
}

function seedIfEmpty(): void {
  const row = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
  if (row.count > 0) return;

  const now = new Date().toISOString();

  const initialCategories = [
    { id: 'code-review', name: 'Code Review', description: 'Security audits, PR checklists, and maintainability reviews', sortOrder: 1 },
    { id: 'architecture', name: 'Architecture', description: 'System design, ADRs, and API boundary planning', sortOrder: 2 },
    { id: 'debugging', name: 'Debugging', description: 'Stack trace analysis, race conditions, and profiling', sortOrder: 3 },
    { id: 'refactoring', name: 'Refactoring', description: 'Clean code transformations and type-safe migrations', sortOrder: 4 },
    { id: 'sql-data', name: 'SQL & Data', description: 'Schema design, query optimization, and migrations', sortOrder: 5 },
    { id: 'testing-qa', name: 'Testing & QA', description: 'Unit, integration, and edge-case test generation', sortOrder: 6 },
    { id: 'documentation', name: 'Documentation', description: 'API specs, runbooks, and release notes', sortOrder: 7 },
    { id: 'devops-cli', name: 'DevOps & CLI', description: 'Dockerfiles, CI workflows, and shell automation', sortOrder: 8 },
  ];

  const insertCat = db.prepare(
    'INSERT INTO categories (id, name, description, sort_order, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  for (const cat of initialCategories) {
    insertCat.run(cat.id, cat.name, cat.description, cat.sortOrder, now);
  }

  const initialPrompts = [
    {
      id: 'prm-sec-audit',
      title: 'Security-First Pull Request Audit',
      description: 'Identify injection vectors, broken access checks, and unsafe state mutations in a diff before merging.',
      systemPrompt: 'You are a principal application security engineer reviewing a production pull request. Be concise, cite exact lines or symbols, and prioritize exploitable risks over style nitpicks.',
      content: `Review the following {{language}} diff for security vulnerabilities and data-integrity bugs.

Check specifically for:
1. Missing authentication or authorization checks on state-changing paths
2. Injection surfaces (SQL, shell, template, XSS, SSRF)
3. Secrets, tokens, or PII accidentally logged or returned
4. Unbounded payloads, missing input validation, or race conditions

Service context: {{context}}

Diff:
\`\`\`{{language}}
{{diff}}
\`\`\`

Return findings grouped by severity (Critical, High, Medium) with a concrete patch snippet for each.`,
      imageUrl: SEED_IMAGE_MAP['prm-sec-audit'],
      categoryId: 'code-review',
      targetModel: 'Claude 3.7 Sonnet',
      tags: ['security', 'code-review', 'owasp'],
      isFavorite: 1,
      isShared: 1,
      shareSlug: 'security-pr-audit',
      copyCount: 18,
      offsetMinutes: 15,
    },
    {
      id: 'prm-sql-index',
      title: 'PostgreSQL Query & Index Optimizer',
      description: 'Analyze slow SQL queries against table schemas and propose composite or partial indexes with EXPLAIN reasoning.',
      systemPrompt: 'You are a PostgreSQL database performance specialist. Focus on index selectivity, scan types, and lock-safe migrations.',
      content: `Analyze this PostgreSQL query and schema for bottlenecks.

Table schema:
\`\`\`sql
{{schema}}
\`\`\`

Slow query:
\`\`\`sql
{{query}}
\`\`\`

Estimated table row count: {{row_count}}

Provide:
1. Likely execution plan bottleneck (seq scan, sort spill, nested loop)
2. Exact CREATE INDEX CONCURRENTLY statement(s)
3. Query rewrite suggestions if the predicate prevents index usage`,
      imageUrl: SEED_IMAGE_MAP['prm-sql-index'],
      categoryId: 'sql-data',
      targetModel: 'GPT-4o',
      tags: ['postgres', 'sql', 'indexing', 'performance'],
      isFavorite: 1,
      isShared: 0,
      shareSlug: null,
      copyCount: 14,
      offsetMinutes: 45,
    },
    {
      id: 'prm-rca-trace',
      title: 'Root Cause Trace from Stack & Logs',
      description: 'Distill noisy production stack traces and concurrent logs into ranked hypotheses and minimal reproduction steps.',
      systemPrompt: 'Act as a staff SRE triaging an active incident. Separate confirmed facts from hypotheses and avoid speculative rewrites.',
      content: `Analyze the following error trace and surrounding logs from {{service_name}} ({{runtime}}).

Stack trace:
\`\`\`
{{stack_trace}}
\`\`\`

Recent logs / timeline:
\`\`\`
{{logs}}
\`\`\`

Output:
- Most likely root cause and exact failing invariant
- 2 alternative hypotheses if the primary cause is ruled out
- Minimal diagnostic command or assertion to confirm the cause locally`,
      imageUrl: SEED_IMAGE_MAP['prm-rca-trace'],
      categoryId: 'debugging',
      targetModel: 'Gemini 2.5 Pro',
      tags: ['debugging', 'stack-trace', 'incident'],
      isFavorite: 0,
      isShared: 1,
      shareSlug: 'root-cause-trace',
      copyCount: 11,
      offsetMinutes: 120,
    },
    {
      id: 'prm-ts-refactor',
      title: 'Strict TypeScript Boundary Refactor',
      description: 'Eliminate `any` leaks and runtime type assumptions by introducing discriminated unions and runtime guards.',
      systemPrompt: 'Write idiomatic strict TypeScript. Preserve existing public behavior while making invalid states unrepresentable.',
      content: `Refactor the following {{module_name}} TypeScript code to remove unsafe casts and \`any\` types.

Requirements:
- Replace boolean flag combinations with a discriminated union where applicable
- Add lightweight runtime validation at external boundaries
- Keep the public function signatures backwards-compatible

Code:
\`\`\`ts
{{code}}
\`\`\``,
      imageUrl: SEED_IMAGE_MAP['prm-ts-refactor'],
      categoryId: 'refactoring',
      targetModel: 'Claude 3.7 Sonnet',
      tags: ['typescript', 'refactoring', 'type-safety'],
      isFavorite: 1,
      isShared: 0,
      shareSlug: null,
      copyCount: 9,
      offsetMinutes: 210,
    },
    {
      id: 'prm-adr-draft',
      title: 'Architecture Decision Record (ADR) Drafter',
      description: 'Turn rough engineering tradeoffs into a structured ADR with context, rejected alternatives, and operational consequences.',
      systemPrompt: 'Write crisp, opinionated engineering prose. Avoid buzzwords; quantify latency, cost, and maintenance tradeoffs.',
      content: `Draft an Architecture Decision Record (ADR) for the following technical decision.

Decision title: {{title}}
Problem & constraints: {{constraints}}
Options considered: {{options}}
Chosen direction: {{decision}}

Format with:
- Status & Context
- Decision Drivers
- Considered Options (with pros/cons table)
- Decision Outcome & Rollback Strategy`,
      imageUrl: SEED_IMAGE_MAP['prm-adr-draft'],
      categoryId: 'architecture',
      targetModel: 'Any Model',
      tags: ['architecture', 'adr', 'system-design'],
      isFavorite: 0,
      isShared: 0,
      shareSlug: null,
      copyCount: 7,
      offsetMinutes: 360,
    },
    {
      id: 'prm-edge-tests',
      title: 'Edge-Case Unit Test Suite',
      description: 'Generate high-signal unit tests covering boundary values, empty inputs, concurrency races, and failure paths.',
      systemPrompt: 'Write deterministic tests with zero flaky timers or network calls. Test behavior and invariants, not private implementation details.',
      content: `Write a {{test_framework}} test suite for the following unit.

Focus on:
- Boundary values (0, empty arrays, max lengths, unicode)
- Error propagation and invalid argument handling
- Idempotency and state transitions

Source code:
\`\`\`{{language}}
{{source}}
\`\`\``,
      imageUrl: '',
      categoryId: 'testing-qa',
      targetModel: 'GPT-4o',
      tags: ['testing', 'vitest', 'edge-cases'],
      isFavorite: 0,
      isShared: 0,
      shareSlug: null,
      copyCount: 6,
      offsetMinutes: 540,
    },
    {
      id: 'prm-openapi-doc',
      title: 'Endpoint Contract & Curl Reference',
      description: 'Generate developer-ready REST documentation with request/response payloads, status codes, and copyable curl examples.',
      systemPrompt: 'Write clear, scannable API documentation tailored for external integrators.',
      content: `Document the following HTTP route handler for our developer portal.

Include:
1. Summary, auth requirement, and rate-limit notes
2. Path, query, and JSON body schema table
3. Success (2xx) and error (4xx/5xx) response examples
4. Copyable \`curl\` example

Route implementation:
\`\`\`{{language}}
{{handler_code}}
\`\`\``,
      imageUrl: '',
      categoryId: 'documentation',
      targetModel: 'Any Model',
      tags: ['docs', 'rest-api', 'openapi'],
      isFavorite: 0,
      isShared: 0,
      shareSlug: null,
      copyCount: 4,
      offsetMinutes: 900,
    },
    {
      id: 'prm-docker-hardening',
      title: 'Multi-Stage Dockerfile Hardening',
      description: 'Shrink container image footprint and enforce non-root execution, pinned base digests, and layer caching.',
      systemPrompt: 'Prioritize supply-chain security, deterministic builds, and minimal attack surface.',
      content: `Audit and rewrite this Dockerfile for a {{runtime}} production service.

Goals:
- Multi-stage build with minimal final runtime image
- Non-root UID/GID user
- Optimal dependency layer caching
- Proper signal handling (PID 1) and HEALTHCHECK

Current Dockerfile:
\`\`\`dockerfile
{{dockerfile}}
\`\`\``,
      imageUrl: SEED_IMAGE_MAP['prm-docker-hardening'],
      categoryId: 'devops-cli',
      targetModel: 'Claude 3.7 Sonnet',
      tags: ['docker', 'ci-cd', 'security'],
      isFavorite: 0,
      isShared: 0,
      shareSlug: null,
      copyCount: 5,
      offsetMinutes: 1440,
    },
  ];

  const insertPrompt = db.prepare(`
    INSERT INTO prompts (
      id, title, description, content, system_prompt, image_url, category_id, target_model,
      is_favorite, is_shared, share_slug, copy_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertTag = db.prepare('INSERT OR IGNORE INTO prompt_tags (prompt_id, tag) VALUES (?, ?)');

  const baseMs = Date.now();
  for (const p of initialPrompts) {
    const ts = new Date(baseMs - p.offsetMinutes * 60_000).toISOString();
    insertPrompt.run(
      p.id,
      p.title,
      p.description,
      p.content,
      p.systemPrompt,
      p.imageUrl,
      p.categoryId,
      p.targetModel,
      p.isFavorite,
      p.isShared,
      p.shareSlug,
      p.copyCount,
      ts,
      ts
    );
    for (const tag of p.tags) {
      const clean = normalizeTag(tag);
      if (clean) insertTag.run(p.id, clean);
    }
  }
}

seedIfEmpty();

interface RawPromptRow {
  id: string;
  title: string;
  description: string;
  content: string;
  system_prompt: string;
  image_url: string;
  category_id: string;
  category_name: string;
  target_model: string;
  is_favorite: number;
  is_shared: number;
  share_slug: string | null;
  copy_count: number;
  created_at: string;
  updated_at: string;
}

function hydratePrompts(rows: RawPromptRow[]): PromptItem[] {
  if (rows.length === 0) return [];
  const tagsStmt = db.prepare('SELECT prompt_id, tag FROM prompt_tags ORDER BY tag ASC');
  const allTagRows = tagsStmt.all() as { prompt_id: string; tag: string }[];
  const tagMap = new Map<string, string[]>();
  for (const row of allTagRows) {
    const list = tagMap.get(row.prompt_id) ?? [];
    list.push(row.tag);
    tagMap.set(row.prompt_id, list);
  }

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    content: row.content,
    systemPrompt: row.system_prompt,
    imageUrl: row.image_url ?? '',
    categoryId: row.category_id,
    categoryName: row.category_name,
    targetModel: row.target_model,
    tags: tagMap.get(row.id) ?? [],
    isFavorite: row.is_favorite === 1,
    isShared: row.is_shared === 1,
    shareSlug: row.share_slug,
    copyCount: row.copy_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function listCategories(): Category[] {
  const rows = db
    .prepare(
      `
      SELECT
        c.id,
        c.name,
        c.description,
        c.sort_order,
        c.created_at,
        COUNT(p.id) as prompt_count
      FROM categories c
      LEFT JOIN prompts p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY LOWER(c.name) ASC, c.sort_order ASC
    `
    )
    .all() as {
    id: string;
    name: string;
    description: string;
    sort_order: number;
    created_at: string;
    prompt_count: number;
  }[];

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    sortOrder: r.sort_order,
    promptCount: r.prompt_count,
    createdAt: r.created_at,
  }));
}

export function createCategory(name: string, description = ''): Category {
  const cleanName = name.trim().slice(0, 48);
  if (!cleanName) {
    throw new Error('Category name is required.');
  }
  const baseId = slugify(cleanName) || `cat-${crypto.randomBytes(3).toString('hex')}`;
  let id = baseId;
  const existing = db.prepare('SELECT id FROM categories WHERE id = ?').get(id);
  if (existing) {
    id = `${baseId}-${crypto.randomBytes(2).toString('hex')}`;
  }
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as max_order FROM categories').get() as {
    max_order: number;
  };
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO categories (id, name, description, sort_order, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, cleanName, description.trim().slice(0, 160), maxOrder.max_order + 1, now);

  return {
    id,
    name: cleanName,
    description: description.trim().slice(0, 160),
    sortOrder: maxOrder.max_order + 1,
    promptCount: 0,
    createdAt: now,
  };
}

export function updateCategory(id: string, name: string, description = ''): Category | null {
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as
    | { id: string; sort_order: number; created_at: string }
    | undefined;
  if (!existing) return null;
  const cleanName = name.trim().slice(0, 48);
  if (!cleanName) {
    throw new Error('Category name is required.');
  }
  const cleanDesc = description.trim().slice(0, 160);
  db.prepare('UPDATE categories SET name = ?, description = ? WHERE id = ?').run(cleanName, cleanDesc, id);
  const countRow = db.prepare('SELECT COUNT(*) as count FROM prompts WHERE category_id = ?').get(id) as {
    count: number;
  };
  return {
    id,
    name: cleanName,
    description: cleanDesc,
    sortOrder: existing.sort_order,
    promptCount: countRow.count,
    createdAt: existing.created_at,
  };
}

export function deleteCategory(id: string, reassignTo?: string): { deleted: boolean; reason?: string } {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM prompts WHERE category_id = ?').get(id) as {
    count: number;
  };
  if (countRow.count > 0) {
    if (reassignTo && reassignTo !== id) {
      const target = db.prepare('SELECT id FROM categories WHERE id = ?').get(reassignTo);
      if (!target) return { deleted: false, reason: 'Target category for reassignment not found.' };
      db.prepare('UPDATE prompts SET category_id = ? WHERE category_id = ?').run(reassignTo, id);
    } else {
      return {
        deleted: false,
        reason: 'Category still contains prompts. Move or delete those prompts first.',
      };
    }
  }
  const res = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  return { deleted: res.changes > 0 };
}

export function listTags(): TagSummary[] {
  const rows = db
    .prepare(
      `
      SELECT tag, COUNT(*) as count
      FROM prompt_tags
      GROUP BY tag
      ORDER BY count DESC, tag ASC
    `
    )
    .all() as { tag: string; count: number }[];
  return rows;
}

export interface ListPromptsParams {
  q?: string;
  category?: string;
  tag?: string;
  favorite?: boolean;
  shared?: boolean;
  sort?: SortOption;
}

export function listPrompts(params: ListPromptsParams = {}): PromptItem[] {
  const conditions: string[] = [];
  const args: (string | number)[] = [];

  if (params.category) {
    conditions.push('p.category_id = ?');
    args.push(params.category);
  }
  if (params.favorite) {
    conditions.push('p.is_favorite = 1');
  }
  if (params.shared) {
    conditions.push('p.is_shared = 1');
  }
  if (params.tag) {
    const cleanTag = normalizeTag(params.tag);
    conditions.push('EXISTS (SELECT 1 FROM prompt_tags pt WHERE pt.prompt_id = p.id AND pt.tag = ?)');
    args.push(cleanTag);
  }
  if (params.q && params.q.trim()) {
    const cleanQ = params.q.normalize('NFC').trim().toLowerCase();
    const pattern = `%${cleanQ}%`;
    const tagPattern = `%${cleanQ.replace(/^#+/, '')}%`;
    conditions.push(`(
      LOWER(p.title) LIKE ? OR
      LOWER(p.description) LIKE ? OR
      LOWER(p.content) LIKE ? OR
      LOWER(p.target_model) LIKE ? OR
      LOWER(c.name) LIKE ? OR
      EXISTS (SELECT 1 FROM prompt_tags pt2 WHERE pt2.prompt_id = p.id AND LOWER(pt2.tag) LIKE ?)
    )`);
    args.push(pattern, pattern, pattern, pattern, pattern, tagPattern);
  }

  let orderBy = 'p.updated_at DESC';
  if (params.sort === 'copies') {
    orderBy = 'p.copy_count DESC, p.updated_at DESC';
  } else if (params.sort === 'title') {
    orderBy = 'LOWER(p.title) ASC';
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT
      p.id,
      p.title,
      p.description,
      p.content,
      p.system_prompt,
      p.image_url,
      p.category_id,
      c.name as category_name,
      p.target_model,
      p.is_favorite,
      p.is_shared,
      p.share_slug,
      p.copy_count,
      p.created_at,
      p.updated_at
    FROM prompts p
    JOIN categories c ON c.id = p.category_id
    ${whereClause}
    ORDER BY ${orderBy}
    LIMIT 250
  `;

  const rows = db.prepare(sql).all(...args) as unknown as RawPromptRow[];
  return hydratePrompts(rows);
}

export function getPromptById(id: string): PromptItem | null {
  const row = db
    .prepare(
      `
      SELECT
        p.id,
        p.title,
        p.description,
        p.content,
        p.system_prompt,
        p.image_url,
        p.category_id,
        c.name as category_name,
        p.target_model,
        p.is_favorite,
        p.is_shared,
        p.share_slug,
        p.copy_count,
        p.created_at,
        p.updated_at
      FROM prompts p
      JOIN categories c ON c.id = p.category_id
      WHERE p.id = ?
    `
    )
    .get(id) as unknown as RawPromptRow | undefined;
  if (!row) return null;
  return hydratePrompts([row])[0];
}

export function getSharedPromptBySlug(slug: string): PromptItem | null {
  const row = db
    .prepare(
      `
      SELECT
        p.id,
        p.title,
        p.description,
        p.content,
        p.system_prompt,
        p.image_url,
        p.category_id,
        c.name as category_name,
        p.target_model,
        p.is_favorite,
        p.is_shared,
        p.share_slug,
        p.copy_count,
        p.created_at,
        p.updated_at
      FROM prompts p
      JOIN categories c ON c.id = p.category_id
      WHERE p.share_slug = ? AND p.is_shared = 1
    `
    )
    .get(slug) as unknown as RawPromptRow | undefined;
  if (!row) return null;
  return hydratePrompts([row])[0];
}

export function createPrompt(input: PromptInput): PromptItem {
  const title = input.title.trim().slice(0, 140);
  const content = input.content.trim().slice(0, 40000);
  if (!title || !content) {
    throw new Error('Title and prompt content are required.');
  }
  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(input.categoryId);
  if (!catExists) {
    throw new Error('Selected category does not exist.');
  }

  const id = `prm-${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const isShared = input.isShared ? 1 : 0;
  const shareSlug = isShared ? generateShareSlug(title) : null;
  const imageUrl = sanitizeImageUrl(input.imageUrl);

  db.exec('BEGIN');
  try {
    db.prepare(
      `
      INSERT INTO prompts (
        id, title, description, content, system_prompt, image_url, category_id, target_model,
        is_favorite, is_shared, share_slug, copy_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `
    ).run(
      id,
      title,
      (input.description ?? '').trim().slice(0, 400),
      content,
      (input.systemPrompt ?? '').trim().slice(0, 8000),
      imageUrl,
      input.categoryId,
      (input.targetModel ?? 'Any Model').trim().slice(0, 64) || 'Any Model',
      input.isFavorite ? 1 : 0,
      isShared,
      shareSlug,
      now,
      now
    );

    const insertTag = db.prepare('INSERT OR IGNORE INTO prompt_tags (prompt_id, tag) VALUES (?, ?)');
    const uniqueTags = Array.from(new Set((input.tags ?? []).map(normalizeTag).filter(Boolean))).slice(0, 12);
    for (const tag of uniqueTags) {
      insertTag.run(id, tag);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const created = getPromptById(id);
  if (!created) throw new Error('Failed to retrieve created prompt.');
  return created;
}

export function updatePrompt(id: string, patch: Partial<PromptInput>): PromptItem | null {
  const existing = getPromptById(id);
  if (!existing) return null;

  const title = patch.title !== undefined ? patch.title.trim().slice(0, 140) : existing.title;
  const content = patch.content !== undefined ? patch.content.trim().slice(0, 40000) : existing.content;
  if (!title || !content) {
    throw new Error('Title and prompt content cannot be empty.');
  }
  const categoryId = patch.categoryId ?? existing.categoryId;
  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!catExists) {
    throw new Error('Selected category does not exist.');
  }

  const description =
    patch.description !== undefined ? patch.description.trim().slice(0, 400) : existing.description;
  const systemPrompt =
    patch.systemPrompt !== undefined ? patch.systemPrompt.trim().slice(0, 8000) : existing.systemPrompt;
  const imageUrl =
    patch.imageUrl !== undefined ? sanitizeImageUrl(patch.imageUrl) : existing.imageUrl;
  const targetModel =
    patch.targetModel !== undefined
      ? patch.targetModel.trim().slice(0, 64) || 'Any Model'
      : existing.targetModel;
  const isFavorite = patch.isFavorite !== undefined ? (patch.isFavorite ? 1 : 0) : existing.isFavorite ? 1 : 0;
  const isShared = patch.isShared !== undefined ? (patch.isShared ? 1 : 0) : existing.isShared ? 1 : 0;
  const shareSlug = isShared ? existing.shareSlug ?? generateShareSlug(title) : existing.shareSlug;
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(
      `
      UPDATE prompts
      SET title = ?, description = ?, content = ?, system_prompt = ?, image_url = ?,
          category_id = ?, target_model = ?, is_favorite = ?, is_shared = ?,
          share_slug = ?, updated_at = ?
      WHERE id = ?
    `
    ).run(
      title,
      description,
      content,
      systemPrompt,
      imageUrl,
      categoryId,
      targetModel,
      isFavorite,
      isShared,
      shareSlug,
      now,
      id
    );

    if (patch.tags !== undefined) {
      db.prepare('DELETE FROM prompt_tags WHERE prompt_id = ?').run(id);
      const insertTag = db.prepare('INSERT OR IGNORE INTO prompt_tags (prompt_id, tag) VALUES (?, ?)');
      const uniqueTags = Array.from(new Set(patch.tags.map(normalizeTag).filter(Boolean))).slice(0, 12);
      for (const tag of uniqueTags) {
        insertTag.run(id, tag);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getPromptById(id);
}

export function deletePrompt(id: string): boolean {
  const res = db.prepare('DELETE FROM prompts WHERE id = ?').run(id);
  return res.changes > 0;
}

export function incrementPromptCopy(id: string): PromptItem | null {
  const res = db.prepare('UPDATE prompts SET copy_count = copy_count + 1 WHERE id = ?').run(id);
  if (res.changes === 0) return null;
  return getPromptById(id);
}

export function togglePromptShare(id: string, enable?: boolean): PromptItem | null {
  const existing = getPromptById(id);
  if (!existing) return null;
  const nextShared = enable !== undefined ? enable : !existing.isShared;
  const shareSlug = existing.shareSlug ?? generateShareSlug(existing.title);
  db.prepare('UPDATE prompts SET is_shared = ?, share_slug = ? WHERE id = ?').run(
    nextShared ? 1 : 0,
    shareSlug,
    id
  );
  return getPromptById(id);
}

export function forkSharedPrompt(slug: string): PromptItem | null {
  const source = getSharedPromptBySlug(slug);
  if (!source) return null;
  return createPrompt({
    title: `${source.title} (Copy)`,
    description: source.description,
    content: source.content,
    systemPrompt: source.systemPrompt,
    imageUrl: source.imageUrl,
    categoryId: source.categoryId,
    targetModel: source.targetModel,
    tags: source.tags,
    isFavorite: false,
    isShared: false,
  });
}

export function exportLibrary() {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: listCategories(),
    prompts: listPrompts({}),
  };
}

export function importLibrary(payload: {
  categories?: { id?: string; name: string; description?: string }[];
  prompts?: Partial<PromptInput>[];
}): { importedPrompts: number; importedCategories: number } {
  let importedCategories = 0;
  let importedPrompts = 0;
  const existingCats = listCategories();
  const catNameToId = new Map(existingCats.map((c) => [c.name.toLowerCase(), c.id]));
  const catIdSet = new Set(existingCats.map((c) => c.id));

  if (Array.isArray(payload.categories)) {
    for (const c of payload.categories) {
      if (!c || typeof c.name !== 'string' || !c.name.trim()) continue;
      const lower = c.name.trim().toLowerCase();
      if (!catNameToId.has(lower)) {
        const created = createCategory(c.name, c.description ?? '');
        catNameToId.set(lower, created.id);
        catIdSet.add(created.id);
        importedCategories += 1;
      }
    }
  }

  const fallbackCatId = listCategories()[0]?.id ?? createCategory('General').id;

  if (Array.isArray(payload.prompts)) {
    for (const p of payload.prompts.slice(0, 100)) {
      if (!p || typeof p.title !== 'string' || typeof p.content !== 'string') continue;
      if (!p.title.trim() || !p.content.trim()) continue;
      let targetCatId = fallbackCatId;
      if (p.categoryId && catIdSet.has(p.categoryId)) {
        targetCatId = p.categoryId;
      }
      createPrompt({
        title: p.title,
        description: typeof p.description === 'string' ? p.description : '',
        content: p.content,
        systemPrompt: typeof p.systemPrompt === 'string' ? p.systemPrompt : '',
        imageUrl: typeof p.imageUrl === 'string' ? p.imageUrl : '',
        categoryId: targetCatId,
        targetModel: typeof p.targetModel === 'string' ? p.targetModel : 'Any Model',
        tags: Array.isArray(p.tags) ? p.tags.filter((t): t is string => typeof t === 'string') : [],
        isFavorite: Boolean(p.isFavorite),
        isShared: false,
      });
      importedPrompts += 1;
    }
  }

  return { importedPrompts, importedCategories };
}

export function checkDatabaseHealth(): boolean {
  const row = db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
  return row?.ok === 1;
}

export function closeDatabase(): void {
  try {
    db.close();
  } catch {
    // Ignore if already closed
  }
}
