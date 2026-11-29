import { useState } from 'react'
import type { Unit } from '../types'
import { useLang } from '../useLang'
import { randomBarcode } from '../lib/labels'

export interface ItemForm {
  name: string
  unit: Unit
  price: number
  cost: number
  qty: number
  barcode: string
}

export default function ItemModal({
  open,
  title,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean
  title: string
  initial?: Partial<ItemForm>
  onClose: () => void
  onSubmit: (v: ItemForm) => void
}) {
  const { t } = useLang()
  const [f, setF] = useState<ItemForm>(() => ({
    name: initial?.name ?? '',
    unit: initial?.unit ?? 'kg',
    price: initial?.price ?? 0,
    cost: initial?.cost ?? 0,
    qty: initial?.qty ?? 1,
    barcode: initial?.barcode ?? '',
  }))
  const [showBarcode, setShowBarcode] = useState(false)

  if (!open) return null

  const set = (k: keyof ItemForm, v: string | number) => setF((p) => ({ ...p, [k]: v }))
  const valid = f.name.trim().length > 0 && f.price > 0

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 animate-slide-up max-h-[90dvh] overflow-y-auto">
        <h2 className="text-lg font-bold mb-4">{title}</h2>

        <label className="block text-sm font-medium mb-1">{t('name')}</label>
        <input
          autoFocus
          value={f.name}
          onChange={(e) => set('name', e.target.value)}
          className="w-full border border-border rounded-xl px-3 py-3 text-base mb-3 focus:outline-none focus:ring-2 focus:ring-primary"
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">{t('price')} (Rs)</label>
            <input
              type="number" inputMode="decimal" min="0" step="any"
              value={f.price || ''}
              onChange={(e) => set('price', parseFloat(e.target.value) || 0)}
              className="w-full border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">{t('cost')} ({t('optional')})</label>
            <input
              type="number" inputMode="decimal" min="0" step="any"
              value={f.cost || ''}
              onChange={(e) => set('cost', parseFloat(e.target.value) || 0)}
              className="w-full border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1 mb-3">{t('costPriceHint')}</p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">{t('unit')}</label>
            <select
              value={f.unit}
              onChange={(e) => set('unit', e.target.value as Unit)}
              className="w-full border border-border rounded-xl px-3 py-3 text-base bg-card focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="piece">{t('piece')}</option>
              <option value="kg">{t('kg')} · {t('price')} / kg</option>
              <option value="g">{t('g')} · {t('price')} / kg</option>
              <option value="rupees">{t('rupees')}</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">{t('qty')}</label>
            <input
              type="number" inputMode="decimal" min="0" step="any"
              value={f.qty || ''}
              onChange={(e) => set('qty', parseFloat(e.target.value) || 0)}
              className="w-full border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        <button
          onClick={() => setShowBarcode((v) => !v)}
          className="mt-4 text-sm text-primary font-medium cursor-pointer"
        >
          {showBarcode ? '▾' : '▸'} {t('barcode')} ({t('optional')})
        </button>
        {showBarcode && (
          <div className="mt-2 flex gap-2">
            <input
              value={f.barcode}
              onChange={(e) => set('barcode', e.target.value)}
              placeholder={t('barcode')}
              className="flex-1 border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              onClick={() => set('barcode', randomBarcode())}
              className="px-4 rounded-xl bg-muted text-primary font-medium cursor-pointer"
            >
              {t('generateBarcode')}
            </button>
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-3.5 rounded-xl border border-border font-semibold cursor-pointer">
            {t('cancel')}
          </button>
          <button
            disabled={!valid}
            onClick={() => onSubmit(f)}
            className="flex-1 py-3.5 rounded-xl bg-accent text-secondary font-bold cursor-pointer disabled:opacity-40"
          >
            {t('save')}
          </button>
        </div>
      </div>
    </div>
  )
}
