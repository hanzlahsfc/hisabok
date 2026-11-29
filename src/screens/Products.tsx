import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { useLang } from '../useLang'
import type { Product } from '../types'
import ItemModal, { type ItemForm } from '../components/ItemModal'
import { renderBarcode, randomBarcode } from '../lib/labels'
import { printTag } from '../lib/labelpos'
import { anyPrinterConnected } from '../lib/printer'
import { unitLabel, emojiOf } from '../lib/bill'
import { Skeleton, useSkeleton } from '../components/Skeleton'

function BarcodeSvg({ value, height = 36 }: { value: string; height?: number }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (ref.current && value) renderBarcode(ref.current, value)
  }, [value])
  return <svg ref={ref} height={height} className="max-w-full" />
}

export default function Products() {
  const { t, lang } = useLang()
  const products = useStore((s) => s.products)
  const { addProduct, updateProduct, deleteProduct } = useStore()
  const [query, setQuery] = useState('')
  const [edit, setEdit] = useState<Product | 'new' | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [labelSize, setLabelSize] = useState<'small' | 'medium'>('small')
  const loading = useSkeleton(450)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => !q || p.name.toLowerCase().includes(q) || p.barcode.includes(q))
  }, [products, query])

  const onSubmit = (f: ItemForm) => {
    if (edit === 'new') {
      addProduct({ name: f.name, barcode: f.barcode, price: f.price, cost: f.cost, unit: f.unit })
    } else if (edit) {
      updateProduct(edit.id, { name: f.name, barcode: f.barcode, price: f.price, cost: f.cost, unit: f.unit })
    }
    setEdit(null)
  }

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const printLabels = async () => {
    if (!anyPrinterConnected()) {
      alert('Connect a label printer first (Settings → Thermal Printer)')
      return
    }
    const ids = selected.size ? [...selected] : filtered.map((p) => p.id)
    const items = products.filter((p) => ids.includes(p.id) && p.barcode)
    for (const p of items) {
      try { await printTag(p, lang) } catch (e) { console.warn('label print failed', e) }
    }
    setSelected(new Set())
  }

  return (
    <div className="px-4 pt-3">
      <div className="flex gap-2 mb-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search')}
          className="flex-1 border border-border rounded-xl px-3 py-3 text-sm bg-card focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button onClick={() => setEdit('new')} className="px-4 rounded-xl bg-accent text-secondary font-semibold text-sm cursor-pointer">
          + {t('addItem')}
        </button>
      </div>

      {/* label print controls */}
      <div className="flex items-center gap-2 mb-3 text-sm">
        <label className="flex items-center gap-1.5 text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={selected.size === filtered.length && filtered.length > 0} onChange={(e) => setSelected(e.target.checked ? new Set(filtered.map((p) => p.id)) : new Set())} />
          {t('selectAll')}
        </label>
        <select value={labelSize} onChange={(e) => setLabelSize(e.target.value as 'small' | 'medium')} className="border border-border rounded-lg px-2 py-1.5 text-xs bg-card" aria-label={t('labelSize')}>
          <option value="small">{t('labelSmall')}</option>
          <option value="medium">{t('labelMedium')}</option>
        </select>
        <button
          onClick={() => void printLabels()}
          disabled={!anyPrinterConnected()}
          title={anyPrinterConnected() ? '' : 'Connect a printer in Settings first'}
          className="ml-auto px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
        >
          {t('printLabels')}
        </button>
      </div>

      <ul className="space-y-2">
        {loading
          ? [0, 1, 2, 3, 4].map((i) => (
              <li key={i} className="bg-card border border-border rounded-2xl p-3 flex items-center gap-3">
                <Skeleton className="w-8 h-8 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="w-14 h-8" />
              </li>
            ))
          : filtered.map((p, i) => (
          <li key={p.id} className="bg-card border border-border rounded-2xl p-3 flex items-center gap-3 animate-fade" style={{ animationDelay: `${Math.min(i, 10) * 25}ms` }}>
            <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={t('selectAll')} />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm truncate">
                {emojiOf(p.name) && <span className="text-base me-1">{emojiOf(p.name)}</span>}
                {p.name.replace(emojiOf(p.name), '')}
              </div>
              <div className="text-xs text-muted-foreground">
                Rs {p.price}/{unitLabel(p.unit, lang)}
                {p.barcode ? ` · ${p.barcode}` : ` · ${t('noBarcode')}`}
                {p.cost ? ` · cost Rs ${p.cost}` : ''}
              </div>
              {p.barcode && (
                <div className="mt-1 opacity-80"><BarcodeSvg value={p.barcode} height={28} /></div>
              )}
            </div>
            <button onClick={() => setEdit(p)} className="px-3 py-2 rounded-lg bg-muted text-primary text-xs font-semibold cursor-pointer">{t('edit')}</button>
            <button onClick={() => { if (confirm(`${t('delete')} "${p.name}"?`)) deleteProduct(p.id) }} className="px-3 py-2 rounded-lg text-destructive text-xs font-semibold cursor-pointer">{t('delete')}</button>
          </li>
        ))}
        {filtered.length === 0 && <li className="text-center text-muted-foreground text-sm py-8">{t('noBills')}</li>}
      </ul>

      <ItemModal
        key={edit === 'new' ? 'new' : edit?.id ?? 'closed'}
        open={edit !== null}
        title={edit === 'new' ? t('addItem') : t('edit')}
        initial={edit && edit !== 'new' ? { name: edit.name, unit: edit.unit, price: edit.price, cost: edit.cost, barcode: edit.barcode } : { unit: 'kg', barcode: randomBarcode() }}
        onClose={() => setEdit(null)}
        onSubmit={onSubmit}
      />
    </div>
  )
}
