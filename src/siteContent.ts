/**
 * Site text — stored in src/content.json.
 *
 * The site owner edits it on the website itself: sign in on /admin/, then click text on the page.
 * "Publish" commits src/content.json to GitHub and the site rebuilds in about a minute (src/admin/).
 * The page always inserts this text escaped (esc() in layout.ts), so an edit can only ever be text.
 */
import contentJson from './content.json'

export type SiteContentData = typeof contentJson

/** The content this build was made from (what visitors see). */
export const BUILT_CONTENT: SiteContentData = contentJson

/** The admin's unpublished edits in this browser. */
export const ADMIN_DRAFT_KEY = 'mhAdmin.draft'
/** What the admin last published ({ at, edits }), shown in their browser until the rebuilt site has it. */
export const ADMIN_PENDING_KEY = 'mhAdmin.pending'
const PENDING_MS = 15 * 60 * 1000
/** The owner's GitHub key: sessionStorage (this tab) or localStorage ("keep me signed in"). */
export const ADMIN_TOKEN_KEY = 'mhAdmin.token'

/** Content that is not page text and can't be changed from the editor (download links). */
const LOCKED_PATHS = new Set(['marchhold.installer', 'marchhold.notes'])
/** Longest text accepted for one field. */
export const MAX_TEXT = 2000

/** Text edits on top of src/content.json: content path (e.g. "marchhold.lead") → new text. */
export type SiteEdits = Record<string, string>

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

export function getAt(obj: unknown, path: string): string | undefined {
  let cur: unknown = obj
  for (const part of path.split('.')) {
    if (!isObj(cur) || !Object.prototype.hasOwnProperty.call(cur, part)) return undefined
    cur = cur[part]
  }
  return typeof cur === 'string' ? cur : undefined
}

function setAt(obj: Json, path: string, value: string): void {
  const parts = path.split('.')
  let cur: Json = obj
  for (const part of parts.slice(0, -1)) cur = cur[part] as Json
  cur[parts[parts.length - 1]] = value
}

/** Whether the editor may change this path: existing text, not a link, not a prototype trick. */
export function isEditablePath(base: unknown, path: string): boolean {
  if (LOCKED_PATHS.has(path)) return false
  if (path.split('.').some((p) => p === '__proto__' || p === 'constructor' || p === 'prototype')) return false
  return typeof getAt(base, path) === 'string'
}

/** Plain text as typed: no control characters, normal line breaks, trimmed, length-capped. */
export function cleanText(value: string): string {
  return value
    .replace(/ /g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT)
}

/** Content with the edits applied. Edits to text that no longer exists, or to links, are ignored. */
export function applyEdits(base: SiteContentData, edits: SiteEdits | null | undefined): SiteContentData {
  const out = structuredClone(base)
  if (!edits) return out
  for (const [path, value] of Object.entries(edits)) {
    if (typeof value === 'string' && isEditablePath(out, path)) setAt(out as unknown as Json, path, cleanText(value))
  }
  return out
}

/** The edits that turn `base` into `working`. */
export function diffEdits(working: SiteContentData, base: SiteContentData): SiteEdits {
  const edits: SiteEdits = {}
  const walk = (b: unknown, prefix: string) => {
    if (!isObj(b)) return
    for (const [k, v] of Object.entries(b)) {
      const path = prefix ? `${prefix}.${k}` : k
      if (typeof v === 'string') {
        const now = getAt(working, path)
        if (now !== undefined && now !== v && isEditablePath(base, path)) edits[path] = now
      } else walk(v, path)
    }
  }
  walk(base, '')
  return edits
}

/** Sets one text field of the working content (used by the editor). */
export function setText(content: SiteContentData, path: string, value: string): boolean {
  if (!isEditablePath(content, path)) return false
  setAt(content as unknown as Json, path, cleanText(value))
  return true
}

export const sameContent = (a: SiteContentData, b: SiteContentData): boolean => JSON.stringify(a) === JSON.stringify(b)

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

const isEdits = (v: unknown): v is SiteEdits => isObj(v) && Object.values(v).every((x) => typeof x === 'string')

export function readDraft(): SiteEdits | null {
  const v = readJson(ADMIN_DRAFT_KEY)
  return isEdits(v) && Object.keys(v).length ? v : null
}

/** The admin's last publish, while the site is still rebuilding with it (then it is forgotten). */
export function readPending(): SiteEdits | null {
  const v = readJson(ADMIN_PENDING_KEY) as { at?: number; edits?: unknown } | null
  if (!v || typeof v.at !== 'number' || !isEdits(v.edits)) return null
  if (Date.now() - v.at > PENDING_MS || sameContent(applyEdits(BUILT_CONTENT, v.edits), BUILT_CONTENT)) {
    try {
      localStorage.removeItem(ADMIN_PENDING_KEY)
    } catch {
      /* ignore */
    }
    return null
  }
  return v.edits
}

export function adminToken(): string | null {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? localStorage.getItem(ADMIN_TOKEN_KEY)
  } catch {
    return null
  }
}

/** The content the page renders from. main.ts fills it in before the page is drawn. */
export const SITE_CONTENT: SiteContentData = structuredClone(BUILT_CONTENT)

export function setSiteContent(content: SiteContentData): void {
  for (const k of Object.keys(SITE_CONTENT)) delete (SITE_CONTENT as unknown as Json)[k]
  Object.assign(SITE_CONTENT, structuredClone(content))
}
