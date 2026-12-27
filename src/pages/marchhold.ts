import './marchhold.css'
import { esc } from '../layout'
import { SITE_CONTENT } from '../siteContent'
import { SUPABASE_ANON_KEY, SUPABASE_URL, mountBeta } from './beta'

const MEDIA = '/images/marchhold/'

function image(file: string, alt: string, kind: 'hero' | 'fight' | 'menu'): string {
  const menu = kind === 'menu'
  const loading = kind === 'hero' ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'
  return `<img class="${menu ? 'mh-menu' : 'mh-fight'}" src="${MEDIA}${file}.webp"
    alt="${esc(alt)}" width="${menu ? 1920 : 1600}" height="${menu ? 1200 : 900}" ${loading} decoding="async">`
}

export function mountMarchHold(section: HTMLElement): void {
  const game = SITE_CONTENT.marchhold
  const copy = (key: string, value: string) => `<span data-edit-key="marchhold.${key}">${esc(value)}</span>`
  const online = copy('onlineTitle', game.onlineTitle)
  const howToPlay = copy('playTitle', game.playTitle)
  const gameplay = copy('gameplayTitle', game.gameplayTitle)
  const title = copy('title', game.title)
  const download = `<a class="mh-button" href="#marchhold-download">${copy('download', game.download)}</a>`

  const feature = (key: keyof typeof game.gameplay, file: string, reverse = false): string => {
    const { title, text } = game.gameplay[key]
    return `<article class="mh-feature${reverse ? ' mh-feature--reverse' : ''}">
      <div class="mh-feature__copy">
        <h3>${copy(`gameplay.${key}.title`, title)}</h3>
        <p>${copy(`gameplay.${key}.text`, text)}</p>
      </div>
      ${image(file, title, 'fight')}
    </article>`
  }

  const mode = (key: keyof typeof game.modes): string => {
    const { title, text } = game.modes[key]
    return `<article class="mh-mode">
      <div class="mh-mode__copy">
        <h3>${copy(`modes.${key}.title`, title)}</h3>
        <p>${copy(`modes.${key}.text`, text)}</p>
      </div>
      ${image(`menu-${key}`, `${game.title} · ${title}`, 'menu')}
    </article>`
  }
  section.classList.add('mh-page')
  section.innerHTML = `
    <header class="mh-header mh-wrap">
      <a class="mh-wordmark" href="#marchhold-about">${title}</a>
      <nav aria-label="MarchHold">
        <a href="#marchhold-gameplay">${gameplay}</a>
        <a href="#marchhold-online">${howToPlay}</a>
      </nav>
      <a class="mh-button mh-button--small" href="#marchhold-download">${copy('navDownload', game.navDownload)}</a>
    </header>

    <main id="marchhold-about">
      <section aria-labelledby="marchhold-title">
        <div class="mh-hero-copy mh-wrap">
          <div>
            <p class="mh-kicker">${online}</p>
            <h1 id="marchhold-title">${copy('headline', game.headline)} ${copy('headlineEnd', game.headlineEnd)}</h1>
          </div>
          <div class="mh-hero-actions">
            <p>${copy('lead', game.lead)}</p>
            <div class="mh-actions">${download}<a class="mh-link" href="#marchhold-online">${howToPlay}</a></div>
          </div>
        </div>
        <figure class="mh-hero-media">
          ${image('fight-1', game.heroCaption, 'hero')}
          <figcaption class="mh-wrap">${copy('heroCaption', game.heroCaption)}</figcaption>
        </figure>
      </section>

      <section id="marchhold-gameplay" class="mh-wrap mh-showcase" aria-labelledby="marchhold-gameplay-title">
        <h2 class="mh-section-title" id="marchhold-gameplay-title">${gameplay}</h2>
        ${feature('fight2', 'fight-2')}
        ${feature('fight3', 'fight-3', true)}
        ${feature('fight4', 'fight-4')}
      </section>

      <section id="marchhold-modes" class="mh-wrap mh-showcase" aria-labelledby="marchhold-modes-title">
        <h2 class="mh-section-title" id="marchhold-modes-title">${copy('modesTitle', game.modesTitle)}</h2>
        ${mode('campaign')}
        ${mode('versus')}
      </section>

      <section id="marchhold-online" aria-label="${esc(game.playTitle)}">
        <div class="mh-online-grid mh-wrap">
          <article class="mh-online-card">
            ${image('menu-online', `${game.playTitle} · ${game.ranked.title}`, 'menu')}
            <div>
              <h3>${copy('ranked.title', game.ranked.title)}</h3>
              <ol>
                <li>${copy('ranked.open', game.ranked.open)}</li>
                <li>${copy('ranked.find', game.ranked.find)}</li>
                <li>${copy('ranked.ladder', game.ranked.ladder)}</li>
              </ol>
            </div>
          </article>
        </div>
      </section>

      <section class="mh-wrap" id="marchhold-download" aria-labelledby="marchhold-download-title">
        <div class="mh-download">
          <div>
            <h2 id="marchhold-download-title">${copy('downloadTitle', game.downloadTitle)}</h2>
            <p>${copy('betaLead', game.betaLead)}</p>
            <p>v${copy('version', game.version)} <span class="mh-download__requirements">${copy('requirements', game.requirements)}</span></p>
          </div>
          <div class="mh-beta" id="marchhold-beta"></div>
        </div>
      </section>
    </main>

    <footer class="mh-wrap mh-footer">
      <a class="mh-wordmark" href="#marchhold-about">${title}</a>
      <div class="mh-actions">
        <a class="mh-link" href="mailto:support@playmarchhold.com">support@playmarchhold.com</a>
        <a class="mh-link" href="https://bennorbom.github.io/">${copy('portfolioLink', game.portfolioLink)}</a>
      </div>
    </footer>`

  const beta = section.querySelector<HTMLElement>('#marchhold-beta')!
  if (!mountAccountLink(section, beta)) mountBeta(beta)
}

/**
 * Handles a Supabase email link that brought the visitor here (the token is in the URL hash):
 * a password reset shows its form; a confirmed sign-up goes on to the beta request. True when
 * the link was one of those.
 */
function mountAccountLink(section: HTMLElement, beta: HTMLElement): boolean {
  if (!location.hash || location.hash.length < 2) return false
  const params = new URLSearchParams(location.hash.slice(1))
  const token = params.get('access_token')
  const err = params.get('error')
  const errCode = params.get('error_code')
  const errDesc = params.get('error_description')
  const linkType = params.get('type')
  if (!token && !err && !errCode) return false

  history.replaceState(null, '', location.pathname + location.search)
  const banner = document.createElement('div')
  banner.className = 'mh-account-banner mh-wrap'
  const header = section.querySelector('header')
  header?.insertAdjacentElement('afterend', banner)

  if (!token) {
    const expired = errCode === 'otp_expired'
    banner.innerHTML = `<div class="mh-account-card mh-account-card--error">
      <strong>Account link error</strong>
      <p>${esc(expired ? 'That email link has expired or was already used. Sign in below, or ask for a new one.' : (errDesc ?? 'That email link did not work.'))}</p>
    </div>`
    mountBeta(beta)
    return true
  }

  if (linkType !== 'recovery') {
    banner.innerHTML = `<div class="mh-account-card">
      <strong>Email confirmed</strong>
      <p>Your MarchHold account is verified.</p>
    </div>`
    mountBeta(beta, { token, kind: linkType ?? '' })
    beta.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return true
  }
  mountBeta(beta)

  banner.innerHTML = `<form class="mh-account-card mh-account-form">
    <strong>Set a new MarchHold password</strong>
    <p>Choose a new password (at least 8 characters), then sign in below or inside MarchHold.</p>
    <div class="mh-account-row">
      <input type="password" minlength="8" required placeholder="New password (8+ characters)" autocomplete="new-password">
      <button class="mh-button mh-button--small" type="submit">Save password</button>
    </div>
    <p class="mh-account-status" role="status" hidden></p>
  </form>`

  const form = banner.querySelector<HTMLFormElement>('form')!
  const input = form.querySelector<HTMLInputElement>('input')!
  const submit = form.querySelector<HTMLButtonElement>('button')!
  const status = form.querySelector<HTMLElement>('.mh-account-status')!

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const password = input.value
    if (password.length < 8) return
    submit.disabled = true
    status.hidden = false
    status.textContent = 'Saving password…'
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        method: 'PUT',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.msg || body?.message || 'Could not update password. Request a new reset link.')
      input.value = ''
      status.textContent = 'Password updated! You can now sign in below or inside MarchHold.'
    } catch (error) {
      status.textContent = (error as Error).message
      submit.disabled = false
    }
  })
  return true
}
