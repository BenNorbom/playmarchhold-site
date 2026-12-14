// playmarchhold.com/admin/: edit the site's text (src/content.json) in the browser. Saving
// commits the file to the repo's main branch, and the Pages workflow republishes the site.
import './admin.css'
import { BRANCH, FILE, REPO, load, save } from './github'
import { type Field, type Json, fieldsOf, labelOf, sectionOf, textOf, withField } from './fields'

const TOKEN_KEY = 'mh-admin-token'
// Release fields: each new version sets these; editing them here works but the next release overwrites them.
const RELEASE_KEYS = new Set(['version', 'size', 'installer', 'notes'])

type State = { token: string; data: Json; sha: string; original: Map<string, string> }
let state: State | null = null

const root = document.querySelector<HTMLDivElement>('#admin')!

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props)
  for (const kid of kids) node.append(kid)
  return node
}

function status(text: string, kind: 'info' | 'ok' | 'error' = 'info', link?: [string, string]): void {
  const box = document.querySelector<HTMLElement>('#status')
  if (!box) return
  box.className = `status status--${kind}`
  box.replaceChildren(text)
  if (link) box.append(' ', el('a', { href: link[0], target: '_blank', rel: 'noopener noreferrer', textContent: link[1] }))
}

function signIn(): void {
  const remembered = localStorage.getItem(TOKEN_KEY) ?? ''
  const token = el('input', { type: 'password', id: 'token', autocomplete: 'off', spellcheck: false, value: remembered, placeholder: 'github_pat_…' })
  const remember = el('input', { type: 'checkbox', id: 'remember', checked: remembered !== '' })
  const go = el('button', { type: 'submit', textContent: 'Load the site text' })
  const form = el('form', { className: 'card' },
    el('h2', { textContent: 'Sign in with a GitHub token' }),
    el('p', { textContent: `Make a fine-grained personal access token on GitHub (Settings › Developer settings › Fine-grained tokens) for the repository ${REPO} only, with Repository permissions › Contents: Read and write. Paste it here. It is sent only to GitHub.` }),
    el('label', { htmlFor: 'token', textContent: 'Token' }), token,
    el('label', { className: 'inline' }, remember, ' Remember on this computer'),
    go)
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const t = token.value.trim()
    if (!t) return status('Paste a token first.', 'error')
    if (remember.checked) localStorage.setItem(TOKEN_KEY, t)
    else localStorage.removeItem(TOKEN_KEY)
    void open(t)
  })
  root.replaceChildren(header(), form, el('div', { id: 'status', className: 'status' }))
}

function header(): HTMLElement {
  return el('header', {},
    el('h1', { textContent: 'MarchHold · site text' }),
    el('a', { href: '/', target: '_blank', rel: 'noopener', textContent: 'Open playmarchhold.com' }))
}

async function open(token: string): Promise<void> {
  status('Loading…')
  try {
    const file = await load(token)
    const data = JSON.parse(file.text) as Json
    const original = new Map(fieldsOf(data).map((f) => [f.path.join('\u0000'), f.value]))
    state = { token, data, sha: file.sha, original }
    editor()
  } catch (err) {
    status(err instanceof Error ? err.message : String(err), 'error')
  }
}

function editor(): void {
  if (!state) return
  const form = el('form', { className: 'editor' })
  let section = ''
  let group: HTMLElement | null = null
  for (const f of fieldsOf(state.data)) {
    const name = sectionOf(f.path)
    if (name !== section || !group) {
      section = name
      group = el('fieldset', {}, el('legend', { textContent: name }))
      form.append(group)
    }
    group.append(fieldRow(f))
  }
  const saveBtn = el('button', { type: 'submit', id: 'save', textContent: 'Publish changes', disabled: true })
  const reload = el('button', { type: 'button', className: 'quiet', textContent: 'Discard and reload' })
  const out = el('button', { type: 'button', className: 'quiet', textContent: 'Sign out' })
  reload.addEventListener('click', () => state && void open(state.token))
  out.addEventListener('click', () => {
    localStorage.removeItem(TOKEN_KEY)
    state = null
    signIn()
  })
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    void publish()
  })
  const bar = el('div', { className: 'bar' }, saveBtn, reload, out, el('div', { id: 'status', className: 'status' }))
  root.replaceChildren(header(), bar, form)
  status(`Loaded ${FILE} from ${BRANCH}. Edit any text, then Publish changes.`)
}

function fieldRow(f: Field): HTMLElement {
  const key = f.path.join('\u0000')
  const long = f.value.length > 70 || f.value.includes('\n')
  const input = long
    ? el('textarea', { value: f.value, rows: Math.min(8, Math.max(2, Math.ceil(f.value.length / 90))) })
    : el('input', { type: 'text', value: f.value })
  input.dataset.key = key
  input.spellcheck = true
  const note = RELEASE_KEYS.has(f.path[f.path.length - 1] ?? '') ? el('small', { textContent: 'Set by each release' }) : ''
  const row = el('label', { className: 'field' }, el('span', { textContent: labelOf(f.path) }, note), input)
  input.addEventListener('input', () => {
    if (!state) return
    state.data = withField(state.data, f.path, input.value)
    row.classList.toggle('changed', input.value !== state.original.get(key))
    const changed = document.querySelectorAll('.field.changed').length
    const btn = document.querySelector<HTMLButtonElement>('#save')
    if (btn) {
      btn.disabled = changed === 0
      btn.textContent = changed ? `Publish ${changed} change${changed > 1 ? 's' : ''}` : 'Publish changes'
    }
  })
  return row
}

async function publish(): Promise<void> {
  if (!state) return
  const changed = fieldsOf(state.data).filter((f) => f.value !== state!.original.get(f.path.join('\u0000')))
  if (changed.length === 0) return
  const names = changed.slice(0, 4).map((f) => labelOf(f.path)).join(', ') + (changed.length > 4 ? ` and ${changed.length - 4} more` : '')
  const btn = document.querySelector<HTMLButtonElement>('#save')
  if (btn) btn.disabled = true
  status('Publishing…')
  try {
    state.sha = await save(state.token, textOf(state.data), state.sha, `Site text: ${names} (edited on the admin page)`)
    state.original = new Map(fieldsOf(state.data).map((f) => [f.path.join('\u0000'), f.value]))
    document.querySelectorAll('.field.changed').forEach((n) => n.classList.remove('changed'))
    if (btn) btn.textContent = 'Publish changes'
    status('Published. The site rebuilds in about two minutes:', 'ok', [`https://github.com/${REPO}/actions`, 'watch it on GitHub'])
  } catch (err) {
    if (btn) btn.disabled = false
    status(err instanceof Error ? err.message : String(err), 'error')
  }
}

const remembered = localStorage.getItem(TOKEN_KEY)
if (remembered) void open(remembered)
else signIn()
