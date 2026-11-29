import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { initSync } from './lib/sync'
import { useStore } from './store'

initSync()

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
  const [needRefresh, setNeedRefresh] = useState(false)
  useEffect(() => {
    const updateSW = registerSW({
      onNeedRefresh: () => setNeedRefresh(true),
      onRegisteredSW: (_url, r) => {
        r?.update()
        const onVis = () => document.visibilityState === 'visible' && r?.update()
        document.addEventListener('visibilitychange', onVis)
        return () => document.removeEventListener('visibilitychange', onVis)
      },
    })
    ;(window as unknown as { __updateSW?: () => void }).__updateSW = updateSW
  }, [])
  if (!needRefresh) return null
  return (
    <button
      onClick={() => window.location.reload()}
      className="fixed top-16 inset-x-0 z-[60] mx-auto w-fit px-5 py-2.5 rounded-full bg-secondary text-white text-sm font-bold shadow-xl animate-toast cursor-pointer"
    >
      New version available, tap to update
    </button>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Gate />
    <UpdatePrompt />
  </StrictMode>,
)
