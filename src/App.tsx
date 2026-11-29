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
  const { t } = useLang()
  const shopName = useStore((s) => s.settings.shopName)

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
          <div className="w-10 h-10 rounded-2xl bg-accent grid place-items-center font-extrabold text-secondary shadow-[0_2px_10px_rgba(0,0,0,0.15)]" aria-hidden="true">
            ह
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24">
        {tab === 'billing' && <Billing />}
        {tab === 'products' && <Products />}
        {tab === 'history' && <History />}
        {tab === 'settings' && <SettingsScreen />}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-md border-t border-border" aria-label="Main">
        <div className="max-w-lg mx-auto grid grid-cols-4">
          {TABS.map((tb) => (
            <button
              key={tb.id}
              onClick={() => setTab(tb.id)}
              aria-current={tab === tb.id ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold cursor-pointer min-h-[58px] justify-center rounded-t-xl transition-all ${
                tab === tb.id ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              <span className={`transition-transform duration-200 ${tab === tb.id ? 'scale-110 -translate-y-0.5' : ''}`}>
                <Icon d={tb.icon} />
              </span>
              {t(tb.key)}
            </button>
          ))}
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </nav>
    </div>
  )
}
