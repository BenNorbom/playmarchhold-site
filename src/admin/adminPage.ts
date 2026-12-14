// /admin/: the site owner signs in here with the admin username and password, as on
// bennorbom.github.io. Once signed in, the MarchHold page shows the Admin bar with ✎ Edit text in this
// browser (./editor.ts). See ./auth.ts for how the sign-in works without a server.
import '../style.css'
import { ADMIN_DRAFT_KEY, ADMIN_TOKEN_KEY, adminToken } from '../siteContent'
import { esc } from '../layout'
import {
  MIN_PASSWORD,
  REPO,
  TOKEN_HELP,
  checkToken,
  errorText,
  fetchLock,
  forgetToken,
  lockToken,
  rememberToken,
  saveLock,
  unlockToken,
} from './auth'

const input = 'w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-400'
const primary = 'px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm disabled:opacity-50 cursor-pointer'
const plain = 'px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-sm cursor-pointer'
const keepBox = `
  <label class="flex items-center gap-2 text-xs text-slate-400">
    <input name="keep" type="checkbox" class="accent-amber-400" /> Keep me signed in on this computer
  </label>`

function tokenField(optional: boolean): string {
  return `
    <div class="flex flex-col gap-1.5">
      <input name="token" type="password" autocomplete="off" ${optional ? '' : 'required'} placeholder="GitHub key (github_pat_…)${optional ? ', leave empty to keep the current one' : ''}" class="${input} font-mono text-xs" />
      <details class="text-xs text-slate-400">
        <summary class="cursor-pointer text-amber-300 hover:text-amber-200">How to make the GitHub key</summary>
        <ol class="list-decimal pl-5 pt-1.5 space-y-1">
          <li><a href="${TOKEN_HELP}" target="_blank" rel="noopener noreferrer" class="underline text-amber-300">Open GitHub's new-token page</a> (signed in to GitHub).</li>
          <li><b>Expiration:</b> the longest offered. When it runs out, sign in here and paste a new one.</li>
          <li><b>Repository access:</b> Only select repositories → <code>${REPO}</code>.</li>
          <li><b>Permissions → Repository permissions → Contents:</b> Read and write.</li>
          <li>Generate it and paste it here. It is saved only encrypted with your password.</li>
        </ol>
      </details>
    </div>`
}

export function mountAdminPage(section: HTMLElement): void {
  section.innerHTML = `
    <div class="max-w-md mx-auto px-4 py-16">
      <div data-no-edit class="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 sm:p-7 flex flex-col gap-4 shadow-lg">
        <h1 class="text-2xl font-bold text-white">MarchHold site admin</h1>
        <div id="adminBody" class="flex flex-col gap-4"><p class="text-sm text-slate-400">Loading…</p></div>
      </div>
    </div>`
  const body = section.querySelector<HTMLElement>('#adminBody')!

  const message = (text: string, ok = false) => {
    const el = body.querySelector<HTMLElement>('#adminMsg')
    if (!el) return
    el.className = `text-sm ${ok ? 'text-emerald-300' : 'text-rose-400'}`
    el.textContent = text
  }
  const field = (form: HTMLFormElement, name: string) => (form.elements.namedItem(name) as HTMLInputElement | null)
  /** Runs a form's action with its button disabled and errors shown. */
  const onSubmit = (form: HTMLFormElement, action: () => Promise<void>) =>
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!
      const label = button.textContent
      button.disabled = true
      button.textContent = 'Please wait…'
      message('')
      try {
        await action()
      } catch (err) {
        message(errorText(err))
      } finally {
        button.disabled = false
        button.textContent = label
      }
    })
  const checkNewPassword = (form: HTMLFormElement) => {
    const password = field(form, 'password')!.value
    if (password.length < MIN_PASSWORD) throw new Error(`Use a password of at least ${MIN_PASSWORD} characters.`)
    if (password !== field(form, 'confirm')!.value) throw new Error('The two passwords are different.')
    return password
  }

  async function render(): Promise<void> {
    if (adminToken()) return renderSignedIn()
    try {
      const lock = await fetchLock()
      if (lock) renderSignIn()
      else renderSetup()
    } catch (e) {
      body.innerHTML = `<p class="text-sm text-rose-400">${esc(errorText(e))}</p>`
    }
  }

  function renderSetup(): void {
    body.innerHTML = `
      <p class="text-sm text-slate-300">Set up the admin sign-in (once). Choose a username and a strong password, and give the GitHub key that lets this page publish your edits.</p>
      <form id="adminSetup" class="flex flex-col gap-3">
        <input name="username" autocomplete="username" required placeholder="Username" class="${input}" />
        <input name="password" type="password" autocomplete="new-password" required minlength="${MIN_PASSWORD}" placeholder="Password (at least ${MIN_PASSWORD} characters)" class="${input}" />
        <input name="confirm" type="password" autocomplete="new-password" required placeholder="Password again" class="${input}" />
        ${tokenField(false)}
        ${keepBox}
        <button type="submit" class="${primary} w-fit">Save and sign in</button>
      </form>
      <p id="adminMsg" class="text-sm text-rose-400"></p>
      <p class="text-xs text-slate-500">Your browser can suggest a strong password and remember it. The password itself is never saved or sent anywhere.</p>`
    const form = body.querySelector<HTMLFormElement>('#adminSetup')!
    onSubmit(form, async () => {
      const username = field(form, 'username')!.value.trim()
      const password = checkNewPassword(form)
      const token = field(form, 'token')!.value.trim()
      await checkToken(token)
      await saveLock(token, await lockToken(username, password, token))
      rememberToken(token, field(form, 'keep')!.checked)
      renderSignedIn('Set up. From now on, sign in here with this username and password.')
    })
  }

  function renderSignIn(): void {
    body.innerHTML = `
      <p class="text-sm text-slate-400">Sign in to edit the text on this website.</p>
      <form id="adminSignIn" class="flex flex-col gap-3">
        <input name="username" autocomplete="username" required placeholder="Username" class="${input}" />
        <input name="password" type="password" autocomplete="current-password" required placeholder="Password" class="${input}" />
        ${keepBox}
        <button type="submit" class="${primary} w-fit">Sign in</button>
      </form>
      <p id="adminMsg" class="text-sm text-rose-400"></p>`
    const form = body.querySelector<HTMLFormElement>('#adminSignIn')!
    onSubmit(form, async () => {
      const lock = await fetchLock()
      if (!lock) return renderSetup()
      const token = await unlockToken(lock, field(form, 'username')!.value, field(form, 'password')!.value)
      if (!token) throw new Error('Wrong username or password.')
      rememberToken(token, field(form, 'keep')!.checked)
      renderSignedIn()
    })
  }

  function renderSignedIn(notice = ''): void {
    body.innerHTML = `
      ${notice ? `<p class="text-sm text-emerald-300">${esc(notice)}</p>` : ''}
      <p class="text-sm text-slate-300">You're signed in. Open the MarchHold page, click <b>✎ Edit text</b> in the Admin bar at the bottom, then click any text and type. <b>Publish</b> puts your changes on the website (live in about a minute).</p>
      <div class="flex flex-wrap gap-2"><a href="/" class="${plain}">Edit the MarchHold page</a></div>
      <details class="text-sm text-slate-300">
        <summary class="cursor-pointer text-slate-400 hover:text-white">Change username, password or GitHub key</summary>
        <form id="adminChange" class="flex flex-col gap-3 pt-3">
          <input name="username" autocomplete="username" required placeholder="Username (new or the same)" class="${input}" />
          <input name="password" type="password" autocomplete="new-password" required minlength="${MIN_PASSWORD}" placeholder="New password (at least ${MIN_PASSWORD} characters)" class="${input}" />
          <input name="confirm" type="password" autocomplete="new-password" required placeholder="New password again" class="${input}" />
          ${tokenField(true)}
          <button type="submit" class="${primary} w-fit">Save</button>
        </form>
      </details>
      <p id="adminMsg" class="text-sm text-rose-400"></p>
      <div><button type="button" id="adminSignOut" class="${plain}">Sign out</button></div>`
    const form = body.querySelector<HTMLFormElement>('#adminChange')!
    onSubmit(form, async () => {
      const username = field(form, 'username')!.value.trim()
      const password = checkNewPassword(form)
      const token = field(form, 'token')!.value.trim() || adminToken()!
      await checkToken(token)
      await saveLock(token, await lockToken(username, password, token))
      rememberToken(token, !!localStorage.getItem(ADMIN_TOKEN_KEY))
      renderSignedIn('Saved. Use the new username and password from now on (the site needs about a minute to update).')
    })
    body.querySelector('#adminSignOut')!.addEventListener('click', () => {
      if (localStorage.getItem(ADMIN_DRAFT_KEY) && !confirm('You have unpublished edits in this browser. Sign out and throw them away?')) return
      localStorage.removeItem(ADMIN_DRAFT_KEY)
      forgetToken()
      renderSignIn()
      message('Signed out.', true)
    })
  }

  void render()
}

mountAdminPage(document.querySelector<HTMLElement>('#app')!)
