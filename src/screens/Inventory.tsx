import { memo, useCallback, useMemo, useState, type FormEvent } from 'react'
import { useStore } from '../store'
import { useLang } from '../useLang'
import type { InventoryItem, StockUnit } from '../types'
import type { TKey } from '../i18n'
import {
  PCS_PER_DOZEN,
  formatStock,
  isLowStock,
  itemMargin,
  stockValue,
  toPieces,
} from '../lib/inventory'

const round2 = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : 0)
const money = (n: number) => `Rs ${round2(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
const pct = (n: number) => `${round2(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}%`
const numeric = (v: string) => Math.max(0, parseFloat(v) || 0)

function SummaryCard({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <div className="bg-card border border-border rounded-2xl px-3 py-2.5 min-w-0">
      <div className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground truncate">{label}</div>
      <div className={`text-sm font-extrabold mt-0.5 truncate ${bad ? 'text-destructive' : ''}`}>{value}</div>
    </div>
  )
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  ariaLabel?: string
}) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
            value === o.value ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const InventoryRow = memo(function InventoryRow({
  item,
  t,
  onEdit,
  onDelete,
  onAdjust,
}: {
  item: InventoryItem
  t: (k: TKey) => string
  onEdit: (item: InventoryItem) => void
  onDelete: (item: InventoryItem) => void
  onAdjust: (item: InventoryItem, mode: 'add' | 'remove') => void
}) {
  const m = itemMargin(item)
  const low = isLowStock(item)
  const unitName = (u: StockUnit) => (u === 'dozen' ? t('dozen') : t('pieces'))

  return (
    <li className="bg-card border border-border rounded-2xl p-3">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm truncate">{item.name}</span>
            {low && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">
                {t('lowStock')}
              </span>
            )}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {item.sku ? <span className="me-1.5">{t('sku')}: {item.sku} ·</span> : null}
            {t('stock')}: <span className="font-semibold text-foreground">{formatStock(item.stockPcs)}</span>{' '}
            <span className="text-muted-foreground">({item.stockPcs} {t('pcs')})</span>
          </div>
        </div>
        <div className="flex gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="px-2.5 py-1.5 rounded-lg bg-muted text-primary text-xs font-semibold cursor-pointer"
          >
            {t('edit')}
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="px-2 py-1.5 rounded-lg text-destructive text-xs font-semibold cursor-pointer"
          >
            {t('delete')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2 text-xs">
        <div>
          {t('cost')}: <span className="font-semibold">{money(item.costPrice)}</span>
          <span className="text-muted-foreground"> / {unitName(item.costUnit)}</span>
        </div>
        <div>
          {t('salePrice')}: <span className="font-semibold">{money(item.salePrice)}</span>
          <span className="text-muted-foreground"> / {unitName(item.saleUnit)}</span>
        </div>
        <div className="col-span-2 text-muted-foreground">
          {t('profit')}:{' '}
          <span className={`font-semibold ${m.profitPcs >= 0 ? 'text-primary' : 'text-destructive'}`}>
            {money(m.profitPcs)}
          </span>{' '}
          / {t('pieces')} ·{' '}
          <span className={m.profitPcs >= 0 ? 'text-primary' : 'text-destructive'}>
            {money(m.profitPcs * PCS_PER_DOZEN)}
          </span>{' '}
          / {t('dozen')} · <span className="font-semibold text-foreground">{pct(m.marginPct)}</span> {t('margin')}
        </div>
      </div>

      <div className="flex gap-2 mt-2.5">
        <button
          type="button"
          onClick={() => onAdjust(item, 'add')}
          className="flex-1 py-2 rounded-xl bg-primary/10 text-primary text-xs font-bold cursor-pointer"
        >
          + {t('addStock')}
        </button>
        <button
          type="button"
          onClick={() => onAdjust(item, 'remove')}
          className="flex-1 py-2 rounded-xl bg-muted text-secondary text-xs font-bold cursor-pointer"
        >
          − {t('removeStock')}
        </button>
      </div>
    </li>
  )
})

function InventoryFormModal({ item, onClose }: { item: InventoryItem | null; onClose: () => void }) {
  const { t } = useLang()
  const addInventory = useStore((s) => s.addInventory)
  const updateInventory = useStore((s) => s.updateInventory)

  const [name, setName] = useState(item?.name ?? '')
  const [sku, setSku] = useState(item?.sku ?? '')
  const [qty, setQty] = useState(item?.stockPcs ?? 0)
  const [qtyUnit, setQtyUnit] = useState<StockUnit>('piece')
  const [costPrice, setCostPrice] = useState(item?.costPrice ?? 0)
  const [costUnit, setCostUnit] = useState<StockUnit>(item?.costUnit ?? 'piece')
  const [salePrice, setSalePrice] = useState(item?.salePrice ?? 0)
  const [saleUnit, setSaleUnit] = useState<StockUnit>(item?.saleUnit ?? 'piece')
  const [lowStockAt, setLowStockAt] = useState(item?.lowStockAt ?? 0)
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [error, setError] = useState('')

  const m = itemMargin({ costPrice, costUnit, salePrice, saleUnit })
  const stockPcs = toPieces(qty, qtyUnit)

  const stockOptions: { value: StockUnit; label: string }[] = [
    { value: 'piece', label: t('pieces') },
    { value: 'dozen', label: t('dozen') },
  ]
  const priceOptions: { value: StockUnit; label: string }[] = [
    { value: 'piece', label: t('perPiece') },
    { value: 'dozen', label: t('perDozen') },
  ]

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError(t('nameRequired'))
      return
    }
    if (![qty, costPrice, salePrice, lowStockAt].every((n) => Number.isFinite(n) && n >= 0)) {
      setError(t('invalidNumber'))
      return
    }
    const data = {
      name: name.trim(),
      sku: sku.trim(),
      stockPcs,
      costPrice,
      costUnit,
      salePrice,
      saleUnit,
      lowStockAt: Math.floor(lowStockAt),
      notes: notes.trim(),
    }
    if (item) updateInventory(item.id, data)
    else addInventory(data)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 animate-slide-up max-h-[90dvh] overflow-y-auto"
      >
        <h2 className="text-lg font-bold mb-4">{item ? t('edit') : t('addItem')}</h2>

        <label className="block text-sm font-medium mb-1">{t('name')}</label>
        <input
          autoFocus
          value={name}
          onChange={(e) => {
            setError('')
            setName(e.target.value)
          }}
          className="w-full border border-border rounded-xl px-3 py-3 text-base mb-3 focus:outline-none focus:ring-2 focus:ring-primary"
        />

        <label className="block text-sm font-medium mb-1">
          {t('sku')} ({t('optional')})
        </label>
        <input
          value={sku}
          onChange={(e) => setSku(e.target.value)}
          placeholder={t('barcode')}
          className="w-full border border-border rounded-xl px-3 py-3 text-base mb-3 focus:outline-none focus:ring-2 focus:ring-primary"
        />

        <label className="block text-sm font-medium mb-1">{t('openingStock')}</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={qty || ''}
            onChange={(e) => setQty(numeric(e.target.value))}
            className="w-full border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <Segmented value={qtyUnit} options={stockOptions} onChange={setQtyUnit} ariaLabel={t('stock')} />
        </div>
        <p className="text-[11px] text-muted-foreground mt-1 mb-3">
          = {stockPcs} {t('pcs')}
          {item ? ` · ${t('currentStock')}: ${formatStock(item.stockPcs)} (${item.stockPcs} ${t('pcs')})` : ''}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">{t('cost')} (Rs)</label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={costPrice || ''}
              onChange={(e) => setCostPrice(numeric(e.target.value))}
              className="w-full border border-border rounded-xl px-3 py-3 text-base mb-1.5 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <Segmented value={costUnit} options={priceOptions} onChange={setCostUnit} ariaLabel={t('cost')} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">{t('salePrice')} (Rs)</label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={salePrice || ''}
              onChange={(e) => setSalePrice(numeric(e.target.value))}
              className="w-full border border-border rounded-xl px-3 py-3 text-base mb-1.5 focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <Segmented value={saleUnit} options={priceOptions} onChange={setSaleUnit} ariaLabel={t('salePrice')} />
          </div>
        </div>

        <div className="mt-3 rounded-xl bg-muted/60 p-3 text-xs space-y-1">
          <div className="text-sm font-bold mb-1">{t('marginPreview')}</div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">{t('costPerPiece')}</span>
            <span className="font-semibold">{money(m.costPcs)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">{t('salePerPiece')}</span>
            <span className="font-semibold">{money(m.salePcs)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">{t('profitPerPiece')}</span>
            <span className={`font-semibold ${m.profitPcs >= 0 ? 'text-primary' : 'text-destructive'}`}>
              {money(m.profitPcs)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">{t('margin')}</span>
            <span className="font-semibold">{pct(m.marginPct)}</span>
          </div>
        </div>

        <label className="block text-sm font-medium mt-3 mb-1">
          {t('lowStockAlert')} ({t('pieces')}, {t('optional')})
        </label>
        <input
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={lowStockAt || ''}
          onChange={(e) => setLowStockAt(numeric(e.target.value))}
          placeholder="0"
          className="w-full border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <p className="text-[11px] text-muted-foreground mt-1 mb-3">{t('lowStockHint')}</p>

        <label className="block text-sm font-medium mb-1">
          {t('notes')} ({t('optional')})
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary resize-none"
        />

        {error && <p className="text-sm text-destructive mt-3 font-medium">{error}</p>}

        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3.5 rounded-xl border border-border font-semibold cursor-pointer"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            className="flex-1 py-3.5 rounded-xl bg-accent text-secondary font-bold cursor-pointer"
          >
            {t('save')}
          </button>
        </div>
      </form>
    </div>
  )
}

function AdjustStockSheet({
  item,
  mode,
  onClose,
}: {
  item: InventoryItem
  mode: 'add' | 'remove'
  onClose: () => void
}) {
  const { t } = useLang()
  const adjustStock = useStore((s) => s.adjustStock)
  const [qty, setQty] = useState(1)
  const [unit, setUnit] = useState<StockUnit>('piece')

  const pcs = toPieces(qty, unit)
  const options: { value: StockUnit; label: string }[] = [
    { value: 'piece', label: t('pieces') },
    { value: 'dozen', label: t('dozen') },
  ]

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (pcs <= 0) return
    adjustStock(item.id, mode === 'add' ? pcs : -pcs)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 animate-slide-up"
      >
        <h2 className="text-lg font-bold">{mode === 'add' ? t('addStock') : t('removeStock')}</h2>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          {item.name} · {t('currentStock')}: {formatStock(item.stockPcs)} ({item.stockPcs} {t('pcs')})
        </p>

        <label className="block text-sm font-medium mb-1">{t('quantity')}</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            autoFocus
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={qty || ''}
            onChange={(e) => setQty(numeric(e.target.value))}
            className="w-full border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <Segmented value={unit} options={options} onChange={setUnit} ariaLabel={t('unit')} />
        </div>
        <p className="text-xs text-primary font-bold mt-2">
          = {pcs} {t('pcs')}
        </p>

        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl border border-border font-semibold cursor-pointer"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            disabled={pcs <= 0}
            className={`flex-1 py-3 rounded-xl text-white font-bold cursor-pointer disabled:opacity-40 ${
              mode === 'add' ? 'bg-primary' : 'bg-destructive'
            }`}
          >
            {mode === 'add' ? t('addStock') : t('removeStock')}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function Inventory() {
  const { t } = useLang()
  const inventory = useStore((s) => s.inventory)
  const deleteInventory = useStore((s) => s.deleteInventory)

  const [query, setQuery] = useState('')
  const [form, setForm] = useState<InventoryItem | 'new' | null>(null)
  const [adjust, setAdjust] = useState<{ item: InventoryItem; mode: 'add' | 'remove' } | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return inventory
    return inventory.filter((i) => i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q))
  }, [inventory, query])

  const totals = useMemo(() => stockValue(inventory), [inventory])
  const lowCount = useMemo(() => inventory.filter(isLowStock).length, [inventory])

  const handleDelete = useCallback(
    (item: InventoryItem) => {
      if (!confirm(`${t('delete')} "${item.name}"?`)) return
      deleteInventory(item.id)
    },
    [deleteInventory, t],
  )

  const handleAdjust = useCallback((item: InventoryItem, mode: 'add' | 'remove') => {
    setAdjust({ item, mode })
  }, [])

  return (
    <div className="px-4 pt-3 pb-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 mb-3">
        <SummaryCard label={t('itemsCount')} value={String(inventory.length)} />
        <SummaryCard label={t('stockValueCost')} value={money(totals.cost)} />
        <SummaryCard label={t('stockValueSale')} value={money(totals.sale)} />
        <SummaryCard label={t('potentialProfit')} value={money(totals.profit)} bad={totals.profit < 0} />
        <SummaryCard label={t('lowStock')} value={String(lowCount)} bad={lowCount > 0} />
      </div>

      <div className="flex gap-2 mb-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('searchInventory')}
          className="flex-1 border border-border rounded-xl px-3 py-3 text-sm bg-card focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="button"
          onClick={() => setForm('new')}
          className="px-4 rounded-xl bg-accent text-secondary font-semibold text-sm cursor-pointer"
        >
          + {t('addItem')}
        </button>
      </div>

      <ul className="space-y-2">
        {filtered.map((item) => (
          <InventoryRow
            key={item.id}
            item={item}
            t={t}
            onEdit={setForm}
            onDelete={handleDelete}
            onAdjust={handleAdjust}
          />
        ))}
        {filtered.length === 0 && (
          <li className="text-center text-muted-foreground text-sm py-8">
            {inventory.length === 0 ? t('noInventory') : t('noInventoryMatch')}
          </li>
        )}
      </ul>

      {form !== null && (
        <InventoryFormModal
          key={form === 'new' ? 'new' : form.id}
          item={form === 'new' ? null : form}
          onClose={() => setForm(null)}
        />
      )}

      {adjust && (
        <AdjustStockSheet
          key={`${adjust.item.id}-${adjust.mode}`}
          item={adjust.item}
          mode={adjust.mode}
          onClose={() => setAdjust(null)}
        />
      )}
    </div>
  )
}
