// The closed beta: apply, sign in, and (once approved) download.
//
// Accounts are MarchHold's own Supabase accounts, the same ones the game signs in with. The relay
// (marchhold-rooms) keeps the beta list: an application emails the owner, who approves or denies
// it, and only an approved account gets a download link (relay/src/beta.js and download.js in the
// game's repository). The sign-in token stays in this tab (sessionStorage) and goes only to
// Supabase and the relay.
import { esc } from '../layout'

export const SUPABASE_URL = 'https://rbuxmccdkgevfnzlmoue.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_0axNtFXyYeJrQuyIGJDhfA_fPhkUPUN'
const RELAY = 'https://marchhold-rooms.marchhold.workers.dev'
const REDIRECT = 'https://playmarchhold.com/'
const SESSION_KEY = 'mhBeta.session'
/** The name and username typed when applying, kept until the confirmation link comes back. */
const APPLY_KEY = 'mhBeta.apply'
const USERNAME = /^[A-Za-z0-9_ -]{3,16}$/

type Session = { token: string; userId: string; email: string }
type Status = 'approved' | 'pending' | 'denied' | 'none'

function readSession(): Session | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')
    return raw && typeof raw.token === 'string' && typeof raw.userId === 'string' ? raw : null
  } catch {
    return null
  }
}

function saveSession(session: Session | null): void {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch { /* storage blocked: signed in for this page only */ }
}

function errorText(body: unknown, fallback: string): string {
  const b = (body ?? {}) as Record<string, unknown>
  const code = String(b.error_code ?? b.code ?? '')
  const raw = String(b.msg ?? b.error_description ?? b.message ?? b.error ?? '')
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(raw)) return 'Wrong email or password.'
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(raw)) return 'Confirm your email first: open the link we sent you.'
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered/i.test(raw)) return 'An account with this email already exists. Sign in instead.'
  if (code === 'weak_password') return 'Password is too weak. Use at least 8 characters.'
  if (code === '23505' || /duplicate key|username/i.test(raw)) return 'That username is already taken. Choose another.'
  if (/rate limit/i.test(code + raw)) return 'Too many attempts. Wait a few minutes and try again.'
  return raw || fallback
}

async function call(url: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; body: any }> {
  try {
    const res = await fetch(url, init)
    return { ok: res.ok, status: res.status, body: await res.json().catch(() => ({})) }
  } catch {
    return { ok: false, status: 0, body: { error: 'Could not reach the server. Check your connection.' } }
  }
}

function supabase(path: string, init: RequestInit & { token?: string } = {}) {
  const headers: Record<string, string> = { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }
  if (init.token) headers.Authorization = `Bearer ${init.token}`
  return call(SUPABASE_URL + path, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) } })
}

function relay(path: string, token: string, body?: unknown) {
  return call(RELAY + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** The account behind a token, or null when it has expired. */
async function sessionFor(token: string): Promise<Session | null> {
  const user = await supabase('/auth/v1/user', { token })
  if (!user.ok || typeof user.body?.id !== 'string') return null
  return { token, userId: user.body.id, email: String(user.body.email ?? '') }
}

/** Makes the account's profile (its unique username) if it has none yet; '' or an error. */
async function ensureProfile(session: Session, username: string): Promise<string> {
  const id = encodeURIComponent(session.userId)
  const found = await supabase(`/rest/v1/profiles?select=username&user_id=eq.${id}`, { token: session.token })
  if (found.ok && Array.isArray(found.body) && found.body[0]?.username) return ''
  if (!USERNAME.test(username.trim())) return 'Choose a username: 3 to 16 letters, numbers, spaces, hyphens or underscores.'
  const made = await supabase('/rest/v1/profiles', {
    method: 'POST', token: session.token, headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ user_id: session.userId, username: username.trim() }),
  })
  return made.ok ? '' : errorText(made.body, 'Could not save your username.')
}

function remembered(): { name: string; username: string } {
  try {
    const raw = JSON.parse(localStorage.getItem(APPLY_KEY) ?? 'null')
    return { name: String(raw?.name ?? ''), username: String(raw?.username ?? '') }
  } catch {
    return { name: '', username: '' }
  }
}

const field = (name: string, label: string, type = 'text', extra = '') =>
  `<label class="mh-beta-field"><span>${esc(label)}</span><input name="${name}" type="${type}" required ${extra}></label>`

/**
 * Fills `panel` with the beta: an Apply / Sign in form while signed out, then the account's
 * status (and the download once approved). `landing` is a token from an email link just opened.
 */
export function mountBeta(panel: HTMLElement, landing?: { token: string; kind: string }): void {
  let session = readSession()

  function message(text: string, error = false): string {
    return `<p class="mh-account-status${error ? ' mh-account-status--error' : ''}" role="status">${esc(text)}</p>`
  }

  function busy(form: HTMLFormElement, on: boolean): void {
    for (const el of Array.from(form.elements)) (el as HTMLInputElement).disabled = on
  }

  function showSignedOut(mode: 'apply' | 'signin', note = '', error = false): void {
    const apply = mode === 'apply'
    panel.innerHTML = `
      <div class="mh-beta-tabs" role="tablist">
        <button type="button" role="tab" aria-selected="${apply}" data-mode="apply">Apply</button>
        <button type="button" role="tab" aria-selected="${!apply}" data-mode="signin">Already have an account? Sign in</button>
      </div>
      <form class="mh-beta-form">
        ${apply ? field('name', 'Your name', 'text', 'maxlength="80" autocomplete="name"') + field('username', 'Username (shown in game)', 'text', 'minlength="3" maxlength="16" autocomplete="nickname"') : ''}
        ${field('email', 'Email', 'email', 'autocomplete="email"')}
        ${field('password', apply ? 'Password (8+ characters)' : 'Password', 'password', apply ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"')}
        <div class="mh-account-row">
          <button class="mh-button" type="submit">${apply ? 'Apply for the beta' : 'Sign in'}</button>
          ${apply ? '' : '<button class="mh-link mh-beta-forgot" type="button">Forgot password?</button>'}
        </div>
        ${note ? message(note, error) : ''}
      </form>`
    for (const tab of Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-mode]'))) {
      tab.addEventListener('click', () => showSignedOut(tab.dataset.mode as 'apply' | 'signin'))
    }
    const form = panel.querySelector<HTMLFormElement>('form')!
    const value = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | null)?.value.trim() ?? ''
    panel.querySelector('.mh-beta-forgot')?.addEventListener('click', async () => {
      const email = value('email').toLowerCase()
      if (!email.includes('@')) return showSignedOut('signin', 'Enter your email above first.', true)
      await supabase(`/auth/v1/recover?redirect_to=${encodeURIComponent(REDIRECT)}`, { method: 'POST', body: JSON.stringify({ email }) })
      showSignedOut('signin', `If ${email} has an account, a reset link is on its way.`)
    })
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      busy(form, true)
      const email = value('email').toLowerCase()
      const password = (form.elements.namedItem('password') as HTMLInputElement).value
      if (apply) {
        const name = value('name')
        const username = value('username')
        if (!USERNAME.test(username)) {
          return showSignedOut('apply', 'Usernames are 3 to 16 letters, numbers, spaces, hyphens or underscores.', true)
        }
        try { localStorage.setItem(APPLY_KEY, JSON.stringify({ name, username })) } catch { /* asked again later */ }
        const res = await supabase(`/auth/v1/signup?redirect_to=${encodeURIComponent(REDIRECT)}`, {
          method: 'POST', body: JSON.stringify({ email, password, data: { username, full_name: name } }),
        })
        if (!res.ok) return showSignedOut('apply', errorText(res.body, 'Could not create your account.'), true)
        if (typeof res.body?.access_token === 'string') return signedIn(res.body.access_token, { name, username })
        panel.innerHTML = `<div class="mh-account-card"><strong>Check your email</strong>
          <p>We sent a confirmation link to ${esc(email)}. Open it to send your beta request.</p></div>`
        return
      }
      const res = await supabase('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) })
      if (!res.ok || typeof res.body?.access_token !== 'string') return showSignedOut('signin', errorText(res.body, 'Could not sign in.'), true)
      await signedIn(res.body.access_token, remembered())
    })
  }

  async function signedIn(token: string, typed: { name: string; username: string }): Promise<void> {
    panel.innerHTML = message('Signing in…')
    session = await sessionFor(token)
    if (!session) {
      saveSession(null)
      return showSignedOut('signin', 'That sign-in has expired. Sign in again.', true)
    }
    saveSession(session)
    if (typed.username) {
      const problem = await ensureProfile(session, typed.username)
      if (problem) return showUsername(problem, typed.name)
    }
    const status = await relay('/v2/beta/status', session.token)
    if (status.status === 401) return signOut('Your sign-in expired. Sign in again.')
    if (!status.ok) return showStatus('none', errorText(status.body, 'Could not reach the beta server.'), true)
    let current = status.body?.status as Status
    if (current === 'none' && typed.name) {
      const applied = await relay('/v2/beta/apply', session.token, { name: typed.name })
      if (!applied.ok) return showStatus('none', errorText(applied.body, 'Could not send your request.'), true)
      current = applied.body?.status as Status
      try { localStorage.removeItem(APPLY_KEY) } catch { /* nothing kept */ }
    }
    showStatus(current)
  }

  function showUsername(problem: string, name: string): void {
    panel.innerHTML = `<form class="mh-beta-form">
      ${field('username', 'Choose a username (shown in game)', 'text', 'minlength="3" maxlength="16"')}
      <div class="mh-account-row"><button class="mh-button" type="submit">Continue</button></div>
      ${message(problem, true)}</form>`
    const form = panel.querySelector<HTMLFormElement>('form')!
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const username = (form.elements.namedItem('username') as HTMLInputElement).value.trim()
      void signedIn(session!.token, { name, username })
    })
  }

  function signOut(note = ''): void {
    session = null
    saveSession(null)
    showSignedOut('signin', note, note !== '')
  }

  function showStatus(status: Status, note = '', error = false): void {
    const email = esc(session?.email ?? '')
    const text: Record<Status, string> = {
      approved: "You're in the beta.",
      pending: 'Your request is waiting for approval. You\'ll get an email, or check back here.',
      denied: "Your beta request wasn't approved this time.",
      none: 'This account hasn\'t applied yet. Enter your name to send a request.',
    }
    panel.innerHTML = `<div class="mh-beta-form">
      <p>Signed in as <strong>${email}</strong>. <button class="mh-link mh-beta-signout" type="button">Sign out</button></p>
      <p>${esc(text[status] ?? text.none)}</p>
      ${status === 'approved' ? '<div class="mh-account-row"><button class="mh-button mh-beta-download" type="button">Download for Windows</button></div><p class="mh-download__requirements">Once installed, sign in inside MarchHold and it updates itself.</p>' : ''}
      ${status === 'none' ? `<form class="mh-account-row">${field('name', 'Your name', 'text', 'maxlength="80" autocomplete="name"')}<button class="mh-button" type="submit">Request access</button></form>` : ''}
      ${note ? message(note, error) : ''}
    </div>`
    panel.querySelector('.mh-beta-signout')?.addEventListener('click', () => signOut())
    panel.querySelector('form')?.addEventListener('submit', (event) => {
      event.preventDefault()
      const name = ((event.target as HTMLFormElement).elements.namedItem('name') as HTMLInputElement).value.trim()
      void signedIn(session!.token, { name, username: '' })
    })
    panel.querySelector<HTMLButtonElement>('.mh-beta-download')?.addEventListener('click', async (event) => {
      const button = event.currentTarget as HTMLButtonElement
      button.disabled = true
      const latest = await relay('/v2/download/latest', session!.token)
      button.disabled = false
      if (latest.status === 401) return signOut('Your sign-in expired. Sign in again.')
      const url = String(latest.body?.url ?? '')
      if (!latest.ok || !url.startsWith(RELAY + '/v2/download/file?')) {
        return showStatus(status, errorText(latest.body, 'The download isn\'t available right now.'), true)
      }
      showStatus(status, `Downloading MarchHold ${String(latest.body.version)} (${Math.round(Number(latest.body.size) / 1e6)} MB). The installer also downloads the 2.7 GB orders model.`)
      location.assign(url)
    })
  }

  if (landing) void signedIn(landing.token, remembered())
  else if (session) void signedIn(session.token, { name: '', username: '' })
  else showSignedOut('apply')
}
