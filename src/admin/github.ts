// The site's text file on GitHub: read it and commit a new version, with the owner's own token.
// The token goes only to api.github.com; the site itself holds no secret.

export const REPO = 'BenNorbom/playmarchhold-site'
export const FILE = 'src/content.json'
export const BRANCH = 'main'

const API = `https://api.github.com/repos/${REPO}/contents/${FILE}`

export type TextFile = { text: string; sha: string }

function headers(token: string): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

function fromBase64(b64: string): string {
  const bytes = Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function toBase64(text: string): string {
  let bin = ''
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b)
  return btoa(bin)
}

async function failure(res: Response): Promise<Error> {
  if (res.status === 401) return new Error('GitHub refused the token (401). Check that it is pasted whole and not expired.')
  if (res.status === 403 || res.status === 404) {
    return new Error(`GitHub said ${res.status}: the token needs "Contents: Read and write" on ${REPO}.`)
  }
  if (res.status === 409) return new Error('The text changed on GitHub since you loaded it. Load it again, then redo your edit.')
  let detail = ''
  try {
    const body = (await res.json()) as { message?: unknown }
    if (typeof body.message === 'string') detail = `: ${body.message.slice(0, 200)}`
  } catch {
    // no JSON body
  }
  return new Error(`GitHub said ${res.status}${detail}`)
}

export async function load(token: string): Promise<TextFile> {
  const res = await fetch(`${API}?ref=${BRANCH}`, { headers: headers(token), cache: 'no-store' })
  if (!res.ok) throw await failure(res)
  const body = (await res.json()) as { content?: unknown; sha?: unknown; encoding?: unknown }
  if (typeof body.content !== 'string' || typeof body.sha !== 'string' || body.encoding !== 'base64') {
    throw new Error('GitHub sent something unexpected for the text file.')
  }
  return { text: fromBase64(body.content), sha: body.sha }
}

export async function save(token: string, text: string, sha: string, message: string): Promise<string> {
  const res = await fetch(API, {
    method: 'PUT',
    headers: { ...headers(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, content: toBase64(text), sha, branch: BRANCH }),
  })
  if (!res.ok) throw await failure(res)
  const body = (await res.json()) as { content?: { sha?: unknown } }
  const next = body.content?.sha
  if (typeof next !== 'string') throw new Error('Saved, but GitHub sent no new version id: load again before more edits.')
  return next
}
