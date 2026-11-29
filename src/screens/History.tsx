import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { useLang } from '../useLang'
import type { Bill } from '../types'
import { whatsappUrl } from '../lib/bill'
import ReceiptModal from '../components/ReceiptModal'

// profit: BillItem.cost is stored at checkout; for 'g' cost is per-kg too

export default function History() {
  const { t } = useLang()
  const bills = useStore((s) => s.bills)
  const settings = useStore((s) => s.settings)
  const [range, setRange] = useState<'7' | '30' | 'all'>('all')
  const [view, setView] = useState<Bill | null>(null)

  const filtered = useMemo(() => {
    if (range === 'all') return bills
    const days = parseInt(range)
    const cutoff = Date.now() - days * 86400000
    return bills.filter((b) => new Date(b.date).getTime() >= cutoff)
  }, [bills, range])

  const stats = useMemo(() => {
    const revenue = filtered.reduce((a, b) => a + b.total, 0)
    const profit = filtered.reduce((a, b) => {
      const itemsProfit = b.items.reduce((x, it) => {
        const cost = it.cost ?? it.price
        const qty = it.unit === 'g' ? it.qty / 1000 : it.qty
        return x + (it.price - cost) * qty
      }, 0)
      // discount share reduces profit proportionally
      const share = b.subtotal > 0 ? b.discountAmount / b.subtotal : 0
      return a + itemsProfit * (1 - share)
    }, 0)
    return { revenue, profit, count: filtered.length }
  }, [filtered])

  return (
    <div className="px-4 pt-3">
      <div className="grid grid-cols-3 gap-2 mb-3">
        {(['7', '30', 'all'] as const).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
              range === r ? 'bg-primary text-white' : 'bg-card border border-border text-muted-foreground'
            }`}
          >
            {r === '7' ? t('last7') : r === '30' ? t('last30') : t('allTime')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="rounded-2xl p-3 text-center border border-border" style={{ background: 'var(--color-pastel-mint)' }}>
          <div className="text-xs font-semibold text-secondary/70">{t('revenue')}</div>
          <div className="font-extrabold text-secondary">Rs {stats.revenue.toLocaleString('en-PK')}</div>
        </div>
        <div className="rounded-2xl p-3 text-center border border-border" style={{ background: 'var(--color-pastel-butter)' }}>
          <div className="text-xs font-semibold text-secondary/70">{t('profit')}</div>
          <div className="font-extrabold text-secondary">Rs {Math.round(stats.profit).toLocaleString('en-PK')}</div>
        </div>
        <div className="rounded-2xl p-3 text-center border border-border" style={{ background: 'var(--color-pastel-sky)' }}>
          <div className="text-xs font-semibold text-secondary/70">{t('bills')}</div>
          <div className="font-extrabold text-secondary">{stats.count}</div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground mb-3">{t('profitHint')}</p>

      <ul className="space-y-2">
        {filtered.map((b) => (
          <li key={b.id} className="bg-card border border-border rounded-xl p-3">
            <button onClick={() => setView(b)} className="w-full text-start cursor-pointer">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-sm">{t('billNo')} {b.no}</span>
                <span className="font-bold text-primary">Rs {b.total.toLocaleString('en-PK')}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {new Date(b.date).toLocaleString('en-PK')} · {b.items.length} {t('itemsSold')} ·{' '}
                {b.payMethod === 'cash' ? t('payCash') : b.payMethod === 'qr' ? t('payQr') : t('payCredit')}
                {b.customer ? ` · ${b.customer}` : ''}
              </div>
            </button>
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => window.open(whatsappUrl(b, settings), '_blank')}
                className="flex-1 py-2 rounded-lg bg-[#25D366]/10 text-[#128C4B] text-xs font-semibold cursor-pointer"
              >
                {t('whatsapp')}
              </button>
            </div>
          </li>
        ))}
        {filtered.length === 0 && <li className="text-center text-muted-foreground text-sm py-10">{t('noBills')}</li>}
      </ul>

      <ReceiptModal bill={view} settings={settings} onClose={() => setView(null)} />
    </div>
  )
}
