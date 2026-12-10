import './marchhold.css'
import { esc } from '../layout'
import { SITE_CONTENT } from '../siteContent'

const MEDIA = '/images/marchhold/'
const CLIPS = '/videos/marchhold/'
const SUPABASE_URL = 'https://rbuxmccdkgevfnzlmoue.supabase.co'
const SUPABASE_ANON_KEY = 'sb_publishable_0axNtFXyYeJrQuyIGJDhfA_fPhkUPUN'

const playIcon = '<path d="M8 5v14l11-7z" fill="currentColor"/>'
const pauseIcon = '<path d="M8 5v14m8-14v14" stroke="currentColor" stroke-width="3"/>'

function icon(path: string): string {
  return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${path}</svg>`
}

function clip(file: string, label: string, hero = false): string {
  return `<div class="mh-clip${hero ? ' mh-clip--hero' : ''}">
    <video muted playsinline loop preload="none" poster="${MEDIA}${file}.webp"
      data-clip="${file}" aria-label="${esc(label)}"></video>
    <button class="mh-clip__toggle" type="button" aria-label="Play ${esc(label)}">${icon(playIcon)}</button>
    <span class="mh-clip__status" role="status" hidden>Video unavailable</span>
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
  const download = `<a class="mh-button" href="${esc(game.installer)}">${copy('download', game.download)}</a>`
  const note = (key: 'battle' | 'build' | 'orders', field: 'title' | 'text') =>
    copy(`gameplay.${key}.${field}`, game.gameplay[key][field])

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
          ${clip('archer-volley', 'archer volley', true)}
          <figcaption class="mh-wrap">${copy('heroCaption', game.heroCaption)}</figcaption>
        </figure>
      </section>

      <section id="marchhold-gameplay" class="mh-wrap mh-showcase" aria-labelledby="marchhold-gameplay-title">
        <h2 class="mh-section-title" id="marchhold-gameplay-title">${gameplay}</h2>
        <div class="mh-feature">
          <div class="mh-feature__copy">
            <h3>${note('battle', 'title')}</h3>
            <p>${note('battle', 'text')}</p>
          </div>
          ${clip('cavalry-charge', 'cavalry and infantry clash')}
        </div>
        <div class="mh-feature mh-feature--reverse">
          <div class="mh-feature__copy">
            <h3>${note('build', 'title')}</h3>
            <p>${note('build', 'text')}</p>
            <figure class="mh-order">
              ${image('typed-order', 'The order “gather wood” typed for selected villagers', 560, 104)}
              <figcaption>${note('orders', 'text')}</figcaption>
            </figure>
          </div>
          ${clip('build-camp', 'village orders and construction')}
        </div>
      </section>

      <section id="marchhold-online" aria-labelledby="marchhold-online-title">
        <div class="mh-online-banner">
          ${image('battle-line', '', 1600, 900)}
          <div class="mh-wrap"><h2 id="marchhold-online-title">${howToPlay}</h2></div>
        </div>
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
            <p>v${copy('version', game.version)} · ${copy('size', game.size)} <span class="mh-download__requirements">${copy('requirements', game.requirements)}</span></p>
          </div>
          <div class="mh-actions">${download}<a class="mh-link" href="${esc(game.notes)}">${copy('releaseNotes', game.releaseNotes)}</a></div>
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
  mountAccountLink(section)
}

function mountAccountLink(section: HTMLElement): void {
  if (!location.hash || location.hash.length < 2) return
  const params = new URLSearchParams(location.hash.slice(1))
  const token = params.get('access_token')
  const err = params.get('error')
  const errCode = params.get('error_code')
  const errDesc = params.get('error_description')
  const linkType = params.get('type')
  if (!token && !err && !errCode) return

  history.replaceState(null, '', location.pathname + location.search)
  const banner = document.createElement('div')
  banner.className = 'mh-account-banner mh-wrap'
  const header = section.querySelector('header')
  header?.insertAdjacentElement('afterend', banner)

  if (!token) {
    const expired = errCode === 'otp_expired'
    banner.innerHTML = `<div class="mh-account-card mh-account-card--error">
      <strong>Account link error</strong>
      <p>${esc(expired ? 'That email link has expired or was already used. Request a new one inside MarchHold.' : (errDesc ?? 'That email link did not work.'))}</p>
    </div>`
    return
  }

  if (linkType !== 'recovery') {
    banner.innerHTML = `<div class="mh-account-card">
      <strong>Email confirmed</strong>
      <p>Your MarchHold account is verified. Return to MarchHold and sign in with your email and password.</p>
    </div>`
    return
  }

  banner.innerHTML = `<form class="mh-account-card mh-account-form">
    <strong>Set a new MarchHold password</strong>
    <p>Choose a new password (at least 8 characters), then sign in inside MarchHold.</p>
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
      status.textContent = 'Password updated! You can now sign in inside MarchHold.'
    } catch (error) {
      status.textContent = (error as Error).message
      submit.disabled = false
    }
  })
}

function mountClips(section: HTMLElement): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const narrowScreen = window.matchMedia('(max-width: 767px)')
  const clips = Array.from(section.querySelectorAll<HTMLVideoElement>('video[data-clip]'), (video) => ({
    video,
    button: video.parentElement!.querySelector<HTMLButtonElement>('button')!,
    status: video.parentElement!.querySelector<HTMLElement>('[role="status"]')!,
    visible: 0,
    pausedByViewer: false,
    blocked: false,
  }))
  type Clip = typeof clips[number]
  let active: Clip | undefined
  let manual: Clip | undefined

  function setButton(item: Clip, playing: boolean): void {
    item.button.innerHTML = icon(playing ? pauseIcon : playIcon)
    item.button.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${item.video.getAttribute('aria-label')}`)
  }

  function start(item: Clip): void {
    const { video } = item
    if (!video.hasAttribute('src')) {
      video.src = `${CLIPS}${video.dataset.clip}${narrowScreen.matches ? '-mobile' : ''}.mp4`
    }
    // A pending play() can be interrupted by scrolling or a user pause.
    void video.play().catch((error: DOMException) => {
      if (active !== item || error.name === 'AbortError') return
      item.blocked = true
      setButton(item, false)
    })
  }

  function updatePlayback(): void {
    const visible = (item: Clip) => item.visible >= 0.45
    const allowed = (item: Clip) => !item.pausedByViewer && !item.blocked && !item.video.error
    if (manual && !visible(manual)) manual = undefined
    const next = document.hidden ? undefined : manual ?? (reducedMotion.matches ? undefined :
      clips.filter((item) => visible(item) && allowed(item)).sort((a, b) => b.visible - a.visible)[0])

    if (active === next) return
    active?.video.pause()
    active = next
    if (next) start(next)
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const item = clips.find(({ video }) => video === entry.target)!
      item.visible = entry.isIntersecting ? entry.intersectionRatio : 0
    }
    updatePlayback()
  }, { threshold: [0, 0.25, 0.45, 0.6, 0.75, 0.9, 1] })

  for (const item of clips) {
    const { video, button, status } = item
    video.addEventListener('playing', () => setButton(item, true))
    video.addEventListener('pause', () => setButton(item, false))
    video.addEventListener('error', () => {
      item.blocked = true
      button.hidden = true
      status.hidden = false
      if (manual === item) manual = undefined
      updatePlayback()
    })
    button.addEventListener('click', () => {
      if (active === item && !item.blocked) {
        item.pausedByViewer = true
        manual = undefined
        updatePlayback()
        return
      }

      item.blocked = false
      item.pausedByViewer = false
      manual = item
      if (active === item) start(item)
      else updatePlayback()
    })
    observer.observe(video)
  }

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) manual = undefined
    updatePlayback()
  })
  document.addEventListener('visibilitychange', updatePlayback)
}
