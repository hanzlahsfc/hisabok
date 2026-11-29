import { useMemo, useRef, useState } from 'react'
import { calcAmount, useStore } from '../store'
import { useLang } from '../useLang'
import type { Bill } from '../types'
import ScanModal from '../components/ScanModal'
import ItemModal, { type ItemForm } from '../components/ItemModal'
import CheckoutSheet from '../components/CheckoutSheet'
import ReceiptModal from '../components/ReceiptModal'
import { unitLabel, emojiOf } from '../lib/bill'
import { Skeleton, useSkeleton } from '../components/Skeleton'

export default function Billing() {
  const { t, lang } = useLang()
  const cart = useStore((s) => s.cart)
  const products = useStore((s) => s.products)
  const settings = useStore((s) => s.settings)
  const { addToCart, addCustomToCart, addProduct, setQty, removeLine, clearCart, findByBarcode } = useStore()

  const [scanOpen, setScanOpen] = useState(false)
  const [itemOpen, setItemOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [receipt, setReceipt] = useState<Bill | null>(null)
  const [query, setQuery] = useState('')
  const [toast, setToast] = useState('')
  const loading = useSkeleton(450)

  const subtotal = useMemo(() => Math.round(cart.reduce((a, l) => a + calcAmount(l), 0) * 100) / 100, [cart])

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 1600)
  }

  const handleScan = (code: string) => {
    const p = findByBarcode(code.trim())
    if (p) {
      addToCart(p)
      showToast(`+ ${p.name}`)
    } else {
      // unknown barcode → prompt to create product with this barcode
      setItemOpen(true)
      pendingBarcode.current = code.trim()
    }
  }

  const pendingBarcode = useRef('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return products.filter(
      (p) => p.active && (p.name.toLowerCase().includes(q) || p.barcode.includes(q)),
    ).slice(0, 6)
  }, [query, products])

  const onItemSubmit = (f: ItemForm) => {
    addCustomToCart(f.name, f.unit, f.price, f.cost, f.qty)
    setItemOpen(false)
  }

  return (
    <div className="px-4 pt-3">
      {/* subtotal strip — pastel tiles like History */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="rounded-2xl p-3 text-center border border-border" style={{ background: 'var(--color-pastel-mint)' }}>
          <div className="text-[11px] font-bold text-secondary/70">{t('subtotal')}</div>
          <div className="font-extrabold text-secondary text-sm">Rs {subtotal.toLocaleString('en-PK')}</div>
        </div>
        <div className="rounded-2xl p-3 text-center border border-border" style={{ background: 'var(--color-pastel-butter)' }}>
          <div className="text-[11px] font-bold text-secondary/70">{t('qty')}</div>
          <div className="font-extrabold text-secondary text-sm">{cart.reduce((a, l) => a + l.qty, 0)}</div>
        </div>
        <div className="rounded-2xl p-3 text-center border border-border" style={{ background: 'var(--color-pastel-sky)' }}>
          <div className="text-[11px] font-bold text-secondary/70">{t('total')}</div>
          <div className="font-extrabold text-secondary text-sm">Rs {subtotal.toLocaleString('en-PK')}</div>
        </div>
      </div>

      {/* big centered scan button */}
      <button
        onClick={() => setScanOpen(true)}
        className="w-full max-w-xs mx-auto flex items-center justify-center gap-2.5 bg-primary text-white rounded-[22px] px-6 py-4 font-extrabold text-base cursor-pointer min-h-[60px] shadow-[0_8px_24px_rgba(23,128,125,0.35)] active:scale-[0.97] transition-transform mb-3"
        aria-label={t('scan')}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 7V5a2 2 0 0 1 2-2h2m10 0h2a2 2 0 0 1 2 2v2m0 10v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2m4-4h6m-3-3v6"/></svg>
        {t('scan')}
      </button>

      {/* search row */}
      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search')}
            className="w-full border border-border rounded-xl px-3 py-3.5 text-sm bg-card focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {filtered.length > 0 && (
            <div className="absolute z-30 inset-x-0 top-full mt-1 bg-card border border-border rounded-xl shadow-lg divide-y divide-border">
              {filtered.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    addToCart(p)
                    setQuery('')
                  }}
                  className="w-full flex justify-between px-3 py-2.5 text-sm cursor-pointer hover:bg-muted"
                >
                  <span className="font-medium">{p.name}</span>
                  <span className="text-muted-foreground">Rs {p.price}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[1fr_330px] lg:gap-4 lg:items-start">
      <div>
      {loading ? (
        <div className="card-ios p-3 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="flex-1 h-10" />
              <Skeleton className="w-24 h-10" />
              <Skeleton className="w-16 h-6" />
            </div>
          ))}
        </div>
      ) : (
      /* cart */
      <div className="card-ios overflow-hidden">
        {cart.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-sm">{t('emptyCart')}</div>
        ) : (
          <ul className="divide-y divide-border">
            {cart.map((l, i) => {
              const amount = calcAmount(l)
              return (
                <li key={l.key} className="px-3 py-2.5 flex items-center gap-2 animate-fade" style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{l.name}</div>
                    <div className="text-xs text-muted-foreground">
                      Rs {l.unit === 'rupees' ? ', ' : l.price}/{unitLabel(l.unit, lang)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setQty(l.key, Math.round((l.qty - (l.unit === 'g' ? 50 : l.unit === 'kg' ? 0.25 : 1)) * 100) / 100)} className="w-9 h-9 rounded-lg bg-muted font-bold cursor-pointer" aria-label="-">−</button>
                    <input
                      value={l.qty}
                      inputMode="decimal"
                      onChange={(e) => setQty(l.key, parseFloat(e.target.value) || 0)}
                      className="w-16 text-center border border-border rounded-lg py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      aria-label={t('qty')}
                    />
                    <button onClick={() => setQty(l.key, Math.round((l.qty + (l.unit === 'g' ? 50 : l.unit === 'kg' ? 0.25 : 1)) * 100) / 100)} className="w-9 h-9 rounded-lg bg-muted font-bold cursor-pointer" aria-label="+">+</button>
                  </div>
                  <div className="w-20 text-end font-semibold text-sm">Rs {amount.toLocaleString('en-PK')}</div>
                  <button onClick={() => removeLine(l.key)} className="w-9 h-9 grid place-items-center text-destructive cursor-pointer" aria-label={t('delete')}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M8 6V4h8v2m1 0-1 14H8L7 6"/></svg>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      )}

      {/* actions */}
      <div className="grid grid-cols-3 gap-2 mt-3">
        <button onClick={() => setItemOpen(true)} className="py-3.5 rounded-2xl bg-secondary text-white font-bold text-sm cursor-pointer shadow-sm">
          + {t('customItem')}
        </button>
        <button onClick={clearCart} disabled={cart.length === 0} className="py-3.5 rounded-2xl bg-card border border-border font-bold text-sm cursor-pointer disabled:opacity-40">
          {t('clear')}
        </button>
        <button
          onClick={() => setCheckoutOpen(true)}
          disabled={cart.length === 0}
          className="py-3.5 rounded-2xl bg-accent text-secondary font-extrabold text-sm cursor-pointer shadow-[0_4px_14px_rgba(23,128,125,0.35)] disabled:opacity-40"
        >
          {t('charge')} · Rs {subtotal.toLocaleString('en-PK')}
        </button>
      </div>
      </div>

      {/* quick-add grid · desktop only */}
      <div className="hidden lg:block">
        <div className="card-ios p-3">
          <div className="text-xs font-extrabold text-muted-foreground uppercase tracking-wide mb-2 px-1">{t('products')}</div>
          <div className="grid grid-cols-2 gap-2 max-h-[62vh] overflow-y-auto pe-1">
            {products.filter((p) => p.active).map((p) => (
              <button
                key={p.id}
                onClick={() => addToCart(p)}
                className="text-start bg-card hover:bg-primary/5 border border-border rounded-2xl p-3 cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="text-[13px] font-bold leading-tight line-clamp-2">
                  {emojiOf(p.name) && <span className="text-lg me-1">{emojiOf(p.name)}</span>}
                  {p.name.replace(emojiOf(p.name), '')}
                </div>
                <div className="mt-1.5 inline-block text-[11px] font-extrabold text-white bg-primary px-2 py-0.5 rounded-full">Rs {p.price}</div>
                <span className="text-[10px] text-muted-foreground ms-1">/{unitLabel(p.unit, lang)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      </div>

      {toast && (
        <div className="fixed bottom-24 inset-x-0 z-50 flex justify-center pointer-events-none">
          <div className="bg-secondary text-white px-5 py-2.5 rounded-full text-sm font-semibold shadow-xl animate-toast">{toast}</div>
        </div>
      )}

      <ScanModal open={scanOpen} onClose={() => setScanOpen(false)} onScan={handleScan} />
      <ItemModal
        key={pendingBarcode.current || 'custom'}
        open={itemOpen}
        title={pendingBarcode.current ? `${t('customItem')} · ${t('barcode')}: ${pendingBarcode.current}` : t('customItem')}
        initial={pendingBarcode.current ? { barcode: pendingBarcode.current, unit: 'kg' } : undefined}
        onClose={() => { setItemOpen(false); pendingBarcode.current = '' }}
        onSubmit={(f) => {
          if (pendingBarcode.current) {
            // scanned unknown barcode → save as a real product AND add to cart
            const p = addProduct({ name: f.name, barcode: f.barcode || pendingBarcode.current, price: f.price, cost: f.cost, unit: f.unit })
            addToCart(p, f.qty)
          } else {
            onItemSubmit(f)
          }
          pendingBarcode.current = ''
        }}
      />
      <CheckoutSheet
        open={checkoutOpen}
        subtotal={subtotal}
        onClose={() => setCheckoutOpen(false)}
        onDone={(b) => { setCheckoutOpen(false); setReceipt(b) }}
      />
      <ReceiptModal bill={receipt} settings={settings} onClose={() => setReceipt(null)} />
    </div>
  )
}
