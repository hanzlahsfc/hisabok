import { useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { useStore } from '../store'
import { useLang } from '../useLang'
import { paymentOptions } from '../lib/payment'
import type { Bill } from '../types'

export default function CheckoutSheet({
  open,
  subtotal,
  onClose,
  onDone,
}: {
  open: boolean
  subtotal: number
  onClose: () => void
  onDone: (bill: Bill) => void
}) {
  const { t } = useLang()
  const settings = useStore((s) => s.settings)
  const checkout = useStore((s) => s.checkout)
  const billSeq = useStore((s) => s.billSeq)

  const [discountType, setDiscountType] = useState<'none' | 'pct' | 'flat'>('none')
  const [discountValue, setDiscountValue] = useState(0)
  const [customer, setCustomer] = useState('')
  const [payMethod, setPayMethod] = useState<'cash' | 'qr' | 'credit'>('cash')
  const [cashReceived, setCashReceived] = useState('')
  const [showQr, setShowQr] = useState<string | null>(null)
  const [qrImg, setQrImg] = useState('')
  const [genMode, setGenMode] = useState(false)

  const discountAmount = useMemo(() => {
    if (discountType === 'pct') return (subtotal * discountValue) / 100
    if (discountType === 'flat') return discountValue
    return 0
  }, [discountType, discountValue, subtotal])
  const total = Math.max(0, Math.round((subtotal - Math.min(discountAmount, subtotal)) * 100) / 100)

  const payOpts = useMemo(() => paymentOptions(settings, total, billSeq), [settings, total, billSeq])

  if (!open) return null

  const finish = (method: 'cash' | 'qr' | 'credit') => {
    const bill = checkout(method, discountType, discountValue, customer || undefined)
    onDone(bill)
  }

  const showQrFor = async (payload: string) => {
    setShowQr(payload)
    setQrImg(await QRCode.toDataURL(payload, { width: 320, margin: 1 }))
  }

  const change = payMethod === 'cash' && cashReceived ? parseFloat(cashReceived) - total : 0

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 animate-slide-up max-h-[92dvh] overflow-y-auto">
        <h2 className="text-lg font-bold mb-3">{t('charge')}</h2>

        <div className="flex justify-between text-sm mb-1">
          <span className="text-muted-foreground">{t('subtotal')}</span>
          <span className="font-semibold">Rs {subtotal.toLocaleString('en-PK')}</span>
        </div>

        <div className="flex gap-2 my-3">
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as typeof discountType)}
            className="border border-border rounded-xl px-3 py-2.5 text-sm bg-card focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label={t('discount')}
          >
            <option value="none">{t('discount')}: —</option>
            <option value="pct">{t('discount')} %</option>
            <option value="flat">{t('discount')} Rs</option>
          </select>
          {discountType !== 'none' && (
            <input
              type="number" inputMode="decimal" min="0" step="any" autoFocus
              value={discountValue || ''}
              onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
              placeholder={discountType === 'pct' ? 'e.g. 10' : 'Rs'}
              className="flex-1 border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          )}
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between text-sm text-accent font-medium mb-1">
            <span>{t('discount')}</span>
            <span>-Rs {Math.min(discountAmount, subtotal).toLocaleString('en-PK')}</span>
          </div>
        )}

        <div className="flex justify-between items-baseline border-t border-border pt-2 mt-2 mb-4">
          <span className="font-bold text-lg">{t('total')}</span>
          <span className="font-bold text-2xl text-accent">Rs {total.toLocaleString('en-PK')}</span>
        </div>

        <input
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
          placeholder={t('customer')}
          className="w-full border border-border rounded-xl px-3 py-3 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-accent"
        />

        {/* payment method */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {(['cash', 'qr', 'credit'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setPayMethod(m)}
              className={`py-3 rounded-xl font-semibold text-sm cursor-pointer border-2 transition-colors ${
                payMethod === m ? 'border-accent bg-accent/10 text-accent-dark' : 'border-border text-muted-foreground'
              }`}
            >
              {m === 'cash' ? t('payCash') : m === 'qr' ? t('payQr') : t('payCredit')}
            </button>
          ))}
        </div>

        {payMethod === 'cash' && (
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">{t('cashReceived')}</label>
            <input
              type="number" inputMode="decimal" min="0" step="any"
              value={cashReceived}
              onChange={(e) => setCashReceived(e.target.value)}
              className="w-full border border-border rounded-xl px-3 py-3 text-base focus:outline-none focus:ring-2 focus:ring-accent"
            />
            {change > 0 && (
              <div className="text-sm text-accent font-semibold mt-1">{t('change')}: Rs {change.toLocaleString('en-PK')}</div>
            )}
          </div>
        )}

        {payMethod === 'qr' && (
          <div className="mb-4">
            {settings.qrImage && !genMode ? (
              <div className="bg-white rounded-2xl border border-border p-4 text-center animate-pop shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={settings.qrImage} alt={t('paymentQr')} className="mx-auto w-52 h-52 object-contain" />
                <div className="mt-2 text-lg font-extrabold text-primary">
                  Rs {total.toLocaleString('en-PK')}
                </div>
                <div className="text-xs text-muted-foreground">{t('scanToPay')}</div>
                {payOpts.length > 0 && (
                  <button onClick={() => setGenMode(true)} className="mt-2 text-xs text-primary font-semibold cursor-pointer underline">
                    {t('useGeneratedQr')}
                  </button>
                )}
                <button onClick={() => finish('qr')} className="mt-3 w-full py-3.5 rounded-xl bg-accent text-primary-dark font-extrabold cursor-pointer">
                  {t('paymentDone')}
                </button>
              </div>
            ) : payOpts.length === 0 && !settings.qrImage ? (
              <p className="text-sm text-muted-foreground bg-muted rounded-xl p-3">
                {t('paymentQr')} — {t('settings')}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {payOpts.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => showQrFor(o.payload)}
                    className="border border-border rounded-xl p-3 text-start cursor-pointer hover:border-primary"
                  >
                    <div className="font-semibold text-sm">{o.label}</div>
                    <div className="text-xs text-muted-foreground truncate">{o.detail}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* QR display */}
        {showQr && qrImg && (
          <div className="mb-4 bg-muted rounded-xl p-4 text-center animate-pop">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrImg} alt="Payment QR" className="mx-auto w-56 h-56" />
            <div className="text-xs break-all text-muted-foreground mt-2">{showQr.slice(0, 80)}…</div>
            <button onClick={() => finish('qr')} className="mt-3 w-full py-3 rounded-xl bg-accent text-primary-dark font-bold cursor-pointer">
              {t('paymentDone')}
            </button>
          </div>
        )}

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3.5 rounded-xl border border-border font-semibold cursor-pointer">
            {t('cancel')}
          </button>
          {payMethod !== 'qr' && (
            <button
              onClick={() => finish(payMethod)}
              className="flex-1 py-3.5 rounded-xl bg-accent text-primary-dark font-bold cursor-pointer"
            >
              {t('save')} — Rs {total.toLocaleString('en-PK')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
