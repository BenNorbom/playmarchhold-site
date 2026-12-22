import './marchhold.css'
import { esc } from '../layout'
import { SITE_CONTENT } from '../siteContent'
import { SUPABASE_ANON_KEY, SUPABASE_URL, mountBeta } from './beta'

const MEDIA = '/images/marchhold/'
const CLIPS = '/videos/marchhold/'

const playIcon = '<path d="M8 5v14l11-7z" fill="currentColor"/>'

function icon(path: string): string {
  return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${path}</svg>`
}

function clip(file: string, label: string): string {
  return `<div class="mh-clip">
    <video playsinline preload="none" poster="${MEDIA}${file}.webp"
      data-clip="${file}" aria-label="${esc(label)}"></video>
    <button class="mh-clip__toggle" type="button" aria-label="Play ${esc(label)}">${icon(playIcon)}</button>
    <span class="mh-clip__status" role="status" hidden></span>
  </div>`
}


function image(file: string, alt: string, width: number, height: number): string {
  return `<img src="${MEDIA}${file}.webp" alt="${esc(alt)}" width="${width}"
     height="${height}" loading="lazy" decoding="async">`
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
      ${clip(file, title)}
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
          ${clip('crownfell-breach-the-hold', game.heroCaption)}
          <figcaption class="mh-wrap">${copy('heroCaption', game.heroCaption)}</figcaption>
        </figure>
      </section>

      <section id="marchhold-gameplay" class="mh-wrap mh-showcase" aria-labelledby="marchhold-gameplay-title">
        <h2 class="mh-section-title" id="marchhold-gameplay-title">${gameplay}</h2>
        ${feature('economy', 'harrow-vale-a-hold-grows')}
        ${feature('stone', 'stonebreak-raid-at-the-bronze-mine', true)}
        ${feature('bronze', 'wheatwold-cavalry-against-pikes')}
        ${feature('iron', 'ridgeback-hold-the-ramp', true)}
        ${feature('ram', 'thanesmoor-rams-at-the-gate')}
      </section>

      <section id="marchhold-online" aria-label="${esc(game.playTitle)}">
        <div class="mh-online-grid mh-wrap">
          <article class="mh-online-card">
            ${image('ranked-menu', 'The MarchHold Ranked menu with Play below Your Rank', 1280, 720)}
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

  mountClips(section)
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

// Every clip plays muted while at least half of it is on screen and pauses once scrolled away.
// A clip the visitor pauses or unmutes is theirs from then on; only one clip plays at a time
// with sound. Reduced motion turns automatic play off.
function mountClips(section: HTMLElement): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const mobile = window.matchMedia('(max-width: 767px)')
  const videos = Array.from(section.querySelectorAll<HTMLVideoElement>('video[data-clip]'))
  const visible = new Set<HTMLVideoElement>()
  const manual = new Set<HTMLVideoElement>()
  const pagePaused = new Set<HTMLVideoElement>()

  function start(video: HTMLVideoElement, muted: boolean): Promise<void> {
    if (!video.hasAttribute('src') || video.error) {
      video.src = `${CLIPS}${video.dataset.clip}${mobile.matches ? '-mobile' : ''}.mp4`
    }
    video.muted = muted
    return video.play()
  }

  function pauseForPage(video: HTMLVideoElement): void {
    if (video.paused) return
    pagePaused.add(video)
    video.pause()
  }

  function update(video: HTMLVideoElement): void {
    if (manual.has(video)) {
      if (!visible.has(video)) pauseForPage(video)
      return
    }
    if (!visible.has(video) || document.hidden || reducedMotion.matches) {
      pauseForPage(video)
      return
    }
    if (video.paused) {
      void start(video, true).catch((error: DOMException) => {
        if (error.name !== 'AbortError') manual.add(video)
      })
    }
  }

  const updateAll = () => { for (const video of videos) update(video) }

  for (const video of videos) {
    video.loop = true
    const button = video.parentElement!.querySelector<HTMLButtonElement>('button')!
    const status = video.parentElement!.querySelector<HTMLElement>('[role="status"]')!
    const unavailable = () => {
      video.controls = false
      button.hidden = false
      status.textContent = 'Video unavailable. Try again.'
      status.hidden = false
    }

    button.addEventListener('click', () => {
      manual.add(video)
      status.hidden = true
      void start(video, false).then(() => video.focus()).catch((error: DOMException) => {
        if (error.name !== 'AbortError') unavailable()
      })
    })
    video.addEventListener('playing', () => {
      video.controls = true
      button.hidden = true
      status.hidden = true
    })
    video.addEventListener('pause', () => {
      if (!pagePaused.delete(video)) manual.add(video)
    })
    video.addEventListener('volumechange', () => {
      if (video.muted) return
      manual.add(video)
      for (const other of videos) {
        if (other !== video && !other.muted) other.muted = true
      }
    })
    video.addEventListener('error', unavailable)
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const video = entry.target as HTMLVideoElement
      if (entry.isIntersecting) visible.add(video)
      else visible.delete(video)
      update(video)
    }
  }, { threshold: 0.5 })
  for (const video of videos) observer.observe(video)
  reducedMotion.addEventListener('change', updateAll)
  document.addEventListener('visibilitychange', updateAll)
}
