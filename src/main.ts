import './style.css'
import { initMobileAdaptation } from './mobileMode'
import { mountMarchHold } from './pages/marchhold'
import { BUILT_CONTENT, adminToken, applyEdits, readDraft, readPending, setSiteContent } from './siteContent'

initMobileAdaptation()

// In the signed-in owner's browser only: what they just published (until the rebuilt site has it)
// and their unpublished edits. Everyone else sees the built text.
const admin = !!adminToken()
if (admin) setSiteContent(applyEdits(applyEdits(BUILT_CONTENT, readPending()), readDraft()))

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = '<div id="page-section"></div>'
const section = document.querySelector<HTMLElement>('#page-section')!
mountMarchHold(section)

if (location.hash && !location.hash.includes('access_token=') && !location.hash.includes('error=')) {
  const targetId = decodeURIComponent(location.hash.slice(1))
  if (targetId) document.getElementById(targetId)?.scrollIntoView()
}

// Only the owner, signed in on /admin/, loads the editor; visitors never download it.
if (admin) void import('./admin/editor').then((m) => m.mountAdminEditor())
