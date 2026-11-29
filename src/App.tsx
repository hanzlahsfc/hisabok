import { useEffect, useState } from 'react'
import { useStore } from './store'
import { useLang } from './useLang'
import Billing from './screens/Billing'
import Products from './screens/Products'
import History from './screens/History'
import SettingsScreen from './screens/Settings'
import type { TKey } from './i18n'

const TABS: { id: string; icon: string; key: TKey }[] = [
  { id: 'billing', icon: 'M3 3h2l2.4 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 7H6', key: 'billing' },
  { id: 'products', icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4', key: 'products' },
  { id: 'history', icon: 'M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0', key: 'history' },
  { id: 'settings', icon: 'M10.3 4.3a1.7 1.7 0 0 1 3.4 0 1.7 1.7 0 0 0 2.6 1 1.7 1.7 0 0 1 2.4 2.4 1.7 1.7 0 0 0 1 2.6 1.7 1.7 0 0 1 0 3.4 1.7 1.7 0 0 0-1 2.6 1.7 1.7 0 0 1-2.4 2.4 1.7 1.7 0 0 0-2.6 1 1.7 1.7 0 0 1-3.4 0 1.7 1.7 0 0 0-2.6-1 1.7 1.7 0 0 1-2.4-2.4 1.7 1.7 0 0 0-1-2.6 1.7 1.7 0 0 1 0-3.4 1.7 1.7 0 0 0 1-2.6 1.7 1.7 0 0 1 2.4-2.4 1.7 1.7 0 0 0 2.6-1', key: 'settings' },
]

function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

export default function App() {
  const [tab, setTab] = useState('billing')
  const lang = useStore((s) => s.settings.language)
  const demoMode = useStore((s) => s.demoMode)
  const loadDemo = useStore((s) => s.loadDemo)
  const clearDemo = useStore((s) => s.clearDemo)
  const { t } = useLang()
  const shopName = useStore((s) => s.settings.shopName)

  const toggleDemo = () => {
    if (demoMode) {
      if (confirm('Exit demo mode? Demo data stays on this device.')) clearDemo()
    } else {
      if (confirm('Load demo data? This replaces current products and bills on this device.')) {
        loadDemo()
        setTab('billing')
      }
    }
  }

  useEffect(() => {
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr'
    document.documentElement.lang = lang === 'ur' ? 'ur' : 'en'
  }, [lang])

  return (
    <div id="app-root" className="min-h-dvh flex flex-col max-w-lg mx-auto bg-background">
      <header className="sticky top-0 z-40 text-white px-4 pt-4 pb-5 safe-top relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #17807d 0%, #0f5f5d 100%)' }}>
        <div className="blob blob-lime-mint w-[300px] h-[300px] -top-24 -right-20 opacity-70" />
        <div className="blob w-40 h-40 -bottom-16 -left-10" style={{ background: 'radial-gradient(circle, rgba(212,245,107,0.25), transparent 70%)', filter: 'blur(40px)' }} />
        <div className="max-w-lg mx-auto flex items-center justify-between relative">
          <div>
            <div className="font-extrabold text-[22px] leading-tight tracking-[-0.02em]">{shopName || t('appName')}</div>
            <div className="text-[11px] text-teal-100/90 font-medium">{t('appName')} · {t('tagline')}</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleDemo}
              className={`text-[10px] font-extrabold px-2.5 py-1.5 rounded-full cursor-pointer transition-all ${
                demoMode
                  ? 'bg-accent text-secondary'
                  : 'bg-white/15 text-white/90 border border-white/25 hover:bg-white/25'
              }`}
              title="Demo mode"
            >
              {demoMode ? 'DEMO ✕' : 'DEMO'}
            </button>
            <div className="w-10 h-10 rounded-2xl bg-accent grid place-items-center shadow-[0_2px_10px_rgba(0,0,0,0.15)]" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#14161a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>
            </svg>
          </div>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-28" key={tab}>
        <div className="animate-fade h-full">
          {tab === 'billing' && <Billing />}
          {tab === 'products' && <Products />}
          {tab === 'history' && <History />}
          {tab === 'settings' && <SettingsScreen />}
        </div>
      </main>

      {/* floating pill nav */}
      <nav className="fixed bottom-4 inset-x-4 z-40" aria-label="Main">
        <div className="max-w-lg mx-auto">
          <div className="bg-white/90 backdrop-blur-xl border border-border rounded-[26px] shadow-[0_12px_40px_rgba(20,22,26,0.16)] grid grid-cols-4 px-2 py-2">
            {TABS.map((tb) => {
              const active = tab === tb.id
              return (
                <button
                  key={tb.id}
                  onClick={() => setTab(tb.id)}
                  aria-current={active ? 'page' : undefined}
                  className="relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-bold cursor-pointer rounded-[18px] transition-all duration-200"
                >
                  <span
                    className={`grid place-items-center w-11 h-7 rounded-full transition-all duration-300 ${
                      active ? 'bg-primary text-white shadow-[0_4px_12px_rgba(23,128,125,0.4)] -translate-y-0.5' : 'text-muted-foreground'
                    }`}
                  >
                    <Icon d={tb.icon} size={20} />
                  </span>
                  <span className={active ? 'text-primary' : 'text-muted-foreground'}>{t(tb.key)}</span>
                </button>
              )
            })}
          </div>
          <div className="h-[env(safe-area-inset-bottom)]" />
        </div>
      </nav>
    </div>
  )
}
