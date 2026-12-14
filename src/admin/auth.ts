/**
 * Admin sign-in without a server (the same as bennorbom.github.io's admin, for this repository).
 *
 * The site is static, so nothing can check a password on a server. Instead, the admin's username and
 * password unlock a GitHub key (a fine-grained token that can only change this repository's files):
 * the key is stored in public/admin-lock.json, encrypted with AES-256-GCM under a key derived from
 * username + password (PBKDF2-SHA256, 600,000 rounds). Signing in = decrypting it. A wrong username or
 * password can't decrypt it, and without the GitHub key nothing on the site can be changed.
 *
 * Publishing commits src/content.json with that key; the deploy workflow then rebuilds the site.
 */
import { ADMIN_TOKEN_KEY, applyEdits, type SiteContentData, type SiteEdits } from '../siteContent'

export const REPO = 'BenNorbom/playmarchhold-site'
const BRANCH = 'main'
const CONTENT_PATH = 'src/content.json'
const LOCK_PATH = 'public/admin-lock.json'
const ITERATIONS = 600_000
export const MIN_PASSWORD = 12
/** Opens GitHub's form for a fine-grained token, already named. */
export const TOKEN_HELP =
  'https://github.com/settings/personal-access-tokens/new?name=playmarchhold.com%20admin&description=Lets%20playmarchhold.com%2Fadmin%20publish%20text%20changes&contents=write'

interface Lock {
  version: 1
  kdf: 'PBKDF2-SHA256'
  iterations: number
  salt: string
  iv: string
  data: string
}

export class AdminError extends Error {
  constructor(
    message: string,
    readonly badKey = false,
  ) {
    super(message)
  }
}

const enc = new TextEncoder()
const b64 = (bytes: Uint8Array): string => {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
const unb64 = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0))

async function deriveKey(username: string, password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(`${username.trim().toLowerCase()}\n${password}`), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
}

export async function lockToken(username: string, password: string, token: string): Promise<Lock> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(username, password, salt, ITERATIONS)
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify({ token }))))
  return { version: 1, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(data) }
}

/** The GitHub key, or null if the username or password is wrong. */
export async function unlockToken(lock: Lock, username: string, password: string): Promise<string | null> {
  try {
    const key = await deriveKey(username, password, unb64(lock.salt), lock.iterations)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(lock.iv) as BufferSource }, key, unb64(lock.data) as BufferSource)
    const token = (JSON.parse(new TextDecoder().decode(plain)) as { token?: unknown }).token
    return typeof token === 'string' ? token : null
  } catch {
    return null
  }
}

/** The lock file as the live site serves it, or null if the admin login isn't set up yet. */
export async function fetchLock(): Promise<Lock | null> {
  const res = await fetch('/admin-lock.json', { cache: 'no-store' })
  if (res.status === 404) return null
  if (!res.ok) throw new AdminError(`Could not load the admin settings (HTTP ${res.status}).`)
  // A server that answers a missing file with the site's page (a dev preview) means: not set up.
  if (!(res.headers.get('content-type') ?? '').includes('json')) return null
  const lock = (await res.json()) as Lock
  if (lock?.version !== 1 || !lock.data) throw new AdminError('The admin settings file is not valid.')
  return lock
}

// --- the unlocked key in this browser --------------------------------------------------------

export function rememberToken(token: string, keep: boolean): void {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token)
  if (keep) localStorage.setItem(ADMIN_TOKEN_KEY, token)
  else localStorage.removeItem(ADMIN_TOKEN_KEY)
}

export function forgetToken(): void {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY)
  localStorage.removeItem(ADMIN_TOKEN_KEY)
}

// --- GitHub ------------------------------------------------------------------------------------

function fromBase64Text(s: string): string {
  return new TextDecoder().decode(unb64(s))
}

async function github(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
}

function accessError(status: number, writing: boolean): AdminError {
  if (status === 401) return new AdminError('GitHub no longer accepts the saved GitHub key (it may have expired). Sign in on /admin/ and replace it.', true)
  if (status === 403 || status === 404)
    return new AdminError(
      writing
        ? `The GitHub key can read but not change ${REPO}. It needs Contents: Read and write.`
        : `The GitHub key can't open ${REPO}. Give it that repository with Contents: Read and write.`,
      true,
    )
  return new AdminError(`GitHub error ${status}.`)
}

async function readFile(token: string, path: string): Promise<{ sha: string; text: string } | null> {
  const res = await github(token, `${path}?ref=${BRANCH}`)
  if (res.status === 404) return null
  if (!res.ok) throw accessError(res.status, false)
  const file = (await res.json()) as { sha: string; content: string }
  return { sha: file.sha, text: fromBase64Text(file.content) }
}

async function writeFile(token: string, path: string, text: string, sha: string | undefined, message: string): Promise<boolean> {
  const res = await github(token, path, {
    method: 'PUT',
    body: JSON.stringify({ message, content: b64(enc.encode(text)), branch: BRANCH, ...(sha ? { sha } : {}) }),
  })
  if (res.ok) return true
  if (res.status === 409 || res.status === 422) return false // changed in between
  throw accessError(res.status, true)
}

/** Checks the key can read the repository (before saving it under a password). */
export async function checkToken(token: string): Promise<void> {
  const file = await readFile(token, CONTENT_PATH)
  if (!file) throw new AdminError(`The GitHub key can't find ${CONTENT_PATH} in ${REPO}.`)
}

/** Saves (or replaces) the encrypted key in the repository. */
export async function saveLock(token: string, lock: Lock): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await readFile(token, LOCK_PATH)
    if (await writeFile(token, LOCK_PATH, JSON.stringify(lock, null, 2) + '\n', current?.sha, 'playmarchhold.com admin: update sign-in')) return
  }
  throw new AdminError('Could not save the admin settings. Try again.')
}

/** Commits the edits onto the repository's current src/content.json. Returns the content committed. */
export async function publishEdits(token: string, edits: SiteEdits): Promise<SiteContentData> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const file = await readFile(token, CONTENT_PATH)
    if (!file) throw new AdminError(`${CONTENT_PATH} is missing from ${REPO}.`)
    const merged = applyEdits(JSON.parse(file.text) as SiteContentData, edits)
    const text = JSON.stringify(merged, null, 2) + '\n'
    if (text === file.text.replace(/\r\n/g, '\n')) return merged // nothing new
    if (await writeFile(token, CONTENT_PATH, text, file.sha, 'Edit playmarchhold.com text (admin page)')) return merged
  }
  throw new AdminError('The content file kept changing on GitHub. Try Publish again.')
}

export const errorText = (e: unknown): string =>
  e instanceof TypeError ? 'Could not reach GitHub. Check your connection.' : e instanceof Error ? e.message : String(e)
