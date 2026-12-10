import './style.css'
import { initMobileAdaptation } from './mobileMode'
import { mountMarchHold } from './pages/marchhold'

initMobileAdaptation()

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = '<div id="page-section"></div>'
const section = document.querySelector<HTMLElement>('#page-section')!
mountMarchHold(section)

if (location.hash && !location.hash.includes('access_token=') && !location.hash.includes('error=')) {
  const targetId = decodeURIComponent(location.hash.slice(1))
  if (targetId) document.getElementById(targetId)?.scrollIntoView()
}
