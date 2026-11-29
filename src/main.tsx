import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { initSync } from './lib/sync'
import { useStore } from './store'

initSync()

// Surface fatal errors on screen instead of a silent white page
window.addEventListener('error', (e) => {
  const el = document.getElementById('root')
  if (el && !el.hasChildNodes()) {
    el.innerHTML = `<div style="padding:24px;font-family:sans-serif"><h2>Something went wrong</h2><pre style="white-space:pre-wrap;color:#b91c1c">${String(e.message)}\n${String(e.error?.stack || '')}</pre></div>`
  }
})
window.addEventListener('unhandledrejection', (e) => {
  console.error('unhandled rejection', e.reason)
})

// Register SW at module level — must run even if React crashes, otherwise
// a broken deploy can never self-update and users stay white-screened forever.
const updateSW = registerSW({
  onNeedRefresh: () => {
    // apply the waiting SW once; guard against reload loops
    if (sessionStorage.getItem('sw-reloaded')) return
    sessionStorage.setItem('sw-reloaded', '1')
    window.location.reload()
  },
  onRegisteredSW: (_url, r) => {
    r?.update()
    const onVis = () => document.visibilityState === 'visible' && r?.update()
    document.addEventListener('visibilitychange', onVis)
  },
})
void updateSW
// clear the reload guard shortly after a successful boot so future updates work
setTimeout(() => sessionStorage.removeItem('sw-reloaded'), 10000)

function Splash() {
  return (
    <div className="min-h-dvh grid place-items-center" style={{ background: 'linear-gradient(160deg, #17807d, #0f5f5d)' }}>
      <div className="text-center">
        <div className="w-20 h-20 mx-auto rounded-[24px] bg-[#d4f56b] grid place-items-center animate-pulse shadow-2xl mb-4">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#14161a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>
          </svg>
        </div>
        <div className="text-white/80 text-sm font-bold tracking-wide">Hisabok · حسابوک</div>
      </div>
    </div>
  )
}

function Gate() {
  const [hydrated, setHydrated] = useState(useStore.persist.hasHydrated())
  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setHydrated(true))
    // safety: never hang on splash if hydration fails
    const t = setTimeout(() => setHydrated(true), 4000)
    return () => { unsub(); clearTimeout(t) }
  }, [])
  return hydrated ? <App /> : <Splash />
}

function UpdatePrompt() {
  return null // SW auto-updates at module level now
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Gate />
    <UpdatePrompt />
  </StrictMode>,
)
