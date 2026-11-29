import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { initSync } from './lib/sync'

initSync()

function UpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(false)
  useEffect(() => {
    const updateSW = registerSW({
      onNeedRefresh: () => setNeedRefresh(true),
      onRegisteredSW: (_url, r) => {
        // check for updates hourly + on visibility return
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
      New version available — tap to update
    </button>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <UpdatePrompt />
  </StrictMode>,
)
