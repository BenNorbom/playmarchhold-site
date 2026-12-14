/**
 * The site owner's text editor. Loaded only in a browser that has signed in on /admin/; visitors
 * never download it.
 *
 * Every piece of page text is marked with data-edit-key (its path in src/content.json, e.g.
 * "marchhold.lead"). In edit mode those become editable; what is typed is read back as plain text
 * (innerText), so formatting, HTML or scripts can't be added. Edits are kept as a draft in this
 * browser until "Publish", which commits src/content.json to GitHub; the site rebuilds in about a
 * minute.
 */
import {
  ADMIN_DRAFT_KEY,
  ADMIN_PENDING_KEY,
  ADMIN_TOKEN_KEY,
  BUILT_CONTENT,
  SITE_CONTENT,
  adminToken,
  applyEdits,
  diffEdits,
  getAt,
  isEditablePath,
  readDraft,
  readPending,
  setText,
  type SiteContentData,
  type SiteEdits,
} from '../siteContent'
import { AdminError, errorText, publishEdits } from './auth'

const EDITING_KEY = 'mhAdmin.editing'

const sameEdits = (a: SiteEdits, b: SiteEdits) =>
  JSON.stringify(applyEdits(BUILT_CONTENT, a)) === JSON.stringify(applyEdits(BUILT_CONTENT, b))

export function mountAdminEditor(): void {
  if (!adminToken()) return

  const working: SiteContentData = structuredClone(SITE_CONTENT)
  // What the site has (or will have once it has rebuilt with the last publish).
  let published: SiteEdits = readPending() ?? {}
  const draft = readDraft()
  if (draft && sameEdits(draft, published)) localStorage.removeItem(ADMIN_DRAFT_KEY) // already published

  let editMode = false
  const editable = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-edit-key]')).filter((el) => isEditablePath(working, el.dataset.editKey!))

  const style = document.createElement('style')
  style.textContent = `
    body.mh-edit-mode [data-edit-key] {
      outline: 1.5px dashed rgba(251, 191, 36, 0.6); outline-offset: 3px; border-radius: 4px; cursor: text !important;
      display: inline-block; min-width: 24px; min-height: 1em;
    }
    body.mh-edit-mode [data-edit-key]:hover { outline-color: rgba(251, 191, 36, 1); background-color: rgba(251, 191, 36, 0.08); }
    body.mh-edit-mode [contenteditable="true"]:focus { outline: 2px solid #fbbf24; outline-offset: 4px; background-color: rgba(15, 23, 42, 0.85); }
    #mhAdminBar button { cursor: pointer; }
  `
  document.head.appendChild(style)

  const bar = document.createElement('div')
  bar.id = 'mhAdminBar'
  bar.className =
    'fixed bottom-4 right-4 left-4 sm:left-auto z-[9999] flex flex-col gap-2 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-amber-400/40 px-3.5 py-2.5 shadow-lg text-xs text-slate-200 sm:max-w-[600px]'
  bar.innerHTML = `
    <div class="flex flex-wrap items-center gap-2">
      <a href="/admin/" class="font-mono text-[10px] uppercase tracking-wider text-amber-300/80 hover:text-amber-200" title="Admin page (sign out)">Admin</a>
      <button type="button" id="mhaToggle"></button>
      <button type="button" id="mhaPublish" class="hidden px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold">Publish</button>
      <button type="button" id="mhaDiscard" class="hidden px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">Discard changes</button>
      <button type="button" id="mhaMin" title="Hide this bar until the page is reloaded" class="ml-auto px-2 py-1 rounded-lg text-slate-500 hover:text-slate-200">&times;</button>
    </div>
    <span id="mhaStatus" class="font-mono text-[11px] text-slate-400 px-1"></span>`
  document.body.appendChild(bar)
  const q = (id: string) => bar.querySelector<HTMLElement>(id)!

  const status = (text: string, tone: 'muted' | 'info' | 'busy' | 'ok' | 'error' = 'muted') => {
    const color = { muted: 'text-slate-400', info: 'text-amber-200', busy: 'text-amber-300', ok: 'text-emerald-300', error: 'text-rose-400' }[tone]
    q('#mhaStatus').className = `font-mono text-[11px] px-1 ${color}`
    q('#mhaStatus').textContent = text
  }

  const hasUnpublished = () => !!readDraft()

  function refreshButtons() {
    q('#mhaToggle').textContent = editMode ? 'Done editing' : '✎ Edit text'
    q('#mhaToggle').className = `px-3 py-1.5 rounded-xl font-bold ${editMode ? 'bg-amber-300 hover:bg-amber-200 text-slate-950' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'}`
    const dirty = hasUnpublished()
    q('#mhaPublish').classList.toggle('hidden', !dirty)
    q('#mhaDiscard').classList.toggle('hidden', !dirty)
  }

  function saveDraft() {
    const edits = diffEdits(working, BUILT_CONTENT)
    if (sameEdits(edits, published)) {
      localStorage.removeItem(ADMIN_DRAFT_KEY)
      status('No unpublished changes', 'muted')
    } else {
      localStorage.setItem(ADMIN_DRAFT_KEY, JSON.stringify(edits))
      status('Saved in this browser. Click Publish to put it on the website.', 'info')
    }
    refreshButtons()
  }

  async function publish() {
    status('Publishing…', 'busy')
    q('#mhaPublish').setAttribute('disabled', '')
    try {
      const token = adminToken()
      if (!token) throw new Error('You were signed out. Sign in again on /admin/ (your changes are kept), then Publish.')
      const edits = diffEdits(working, BUILT_CONTENT)
      await publishEdits(token, edits)
      published = edits
      localStorage.setItem(ADMIN_PENDING_KEY, JSON.stringify({ at: Date.now(), edits }))
      localStorage.removeItem(ADMIN_DRAFT_KEY)
      status('✓ Published. The website shows it in about a minute, once it has rebuilt.', 'ok')
    } catch (err) {
      status(err instanceof AdminError && err.badKey ? `${err.message} (Your changes are kept.)` : `${errorText(err)} (Your changes are kept.)`, 'error')
    }
    q('#mhaPublish').removeAttribute('disabled')
    refreshButtons()
  }

  function setEditMode(on: boolean) {
    editMode = on
    sessionStorage.setItem(EDITING_KEY, on ? '1' : '0')
    document.body.classList.toggle('mh-edit-mode', on)
    for (const el of editable()) {
      if (on) {
        // plaintext-only: the browser itself refuses pasted formatting, where supported.
        el.setAttribute('contenteditable', 'plaintext-only')
        if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true')
        el.setAttribute('spellcheck', 'true')
      } else {
        el.removeAttribute('contenteditable')
        el.removeAttribute('spellcheck')
        el.blur()
      }
    }
    refreshButtons()
    if (on) status('Click any outlined text to edit it.', 'info')
    else if (!hasUnpublished()) status('', 'muted')
  }

  q('#mhaToggle').addEventListener('click', () => setEditMode(!editMode))
  q('#mhaPublish').addEventListener('click', () => void publish())
  q('#mhaDiscard').addEventListener('click', () => {
    if (!confirm('Throw away the unpublished changes in this browser?')) return
    localStorage.removeItem(ADMIN_DRAFT_KEY)
    location.reload()
  })
  q('#mhaMin').addEventListener('click', () => {
    setEditMode(false)
    bar.remove()
  })

  // Typing updates that key (and every other element showing the same text).
  document.addEventListener('input', (e) => {
    if (!editMode) return
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-edit-key]')
    if (!el) return
    const key = el.dataset.editKey!
    if (!setText(working, key, el.innerText ?? '')) return
    const value = getAt(working, key) ?? ''
    document.querySelectorAll<HTMLElement>(`[data-edit-key="${CSS.escape(key)}"]`).forEach((other) => {
      if (other !== el) other.textContent = value
    })
    saveDraft()
  })

  // Pasting inserts plain text only.
  document.addEventListener('paste', (e) => {
    if (!editMode || !(e.target as HTMLElement | null)?.closest?.('[data-edit-key]')) return
    e.preventDefault()
    document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? '')
  })

  // Leaving a field puts back its cleaned text (drops anything the browser added while typing).
  document.addEventListener('focusout', (e) => {
    const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-edit-key]')
    if (!el || !editMode) return
    const value = getAt(working, el.dataset.editKey!)
    if (value !== undefined && el.textContent !== value) el.textContent = value
  })

  // Enter finishes a one-line field; Escape leaves it.
  document.addEventListener('keydown', (e) => {
    const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-edit-key]')
    if (!el || !editMode) return
    if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
      e.preventDefault()
      el.blur()
    }
  })

  // Clicking text in edit mode edits it instead of following links or pressing buttons.
  document.addEventListener(
    'click',
    (e) => {
      if (!editMode || bar.contains(e.target as Node)) return
      const target = e.target as HTMLElement
      const keyed = target.closest<HTMLElement>('[data-edit-key]')
      if (keyed || target.closest('a, button')) e.preventDefault()
      if (keyed) {
        e.stopPropagation()
        keyed.focus()
      }
    },
    true,
  )

  // Signed out in another tab: stop offering to edit.
  window.addEventListener('storage', (e) => {
    if (e.key === ADMIN_TOKEN_KEY && !adminToken()) {
      setEditMode(false)
      bar.remove()
    }
  })

  refreshButtons()
  if (sessionStorage.getItem(EDITING_KEY) === '1') setEditMode(true)
  if (hasUnpublished()) status('You have unpublished changes in this browser.', 'info')
}
