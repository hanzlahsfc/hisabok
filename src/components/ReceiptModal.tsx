import { useState } from 'react'
import type { Bill, Settings } from '../types'
import { billHtml, billText, unitLabel, whatsappUrl } from '../lib/bill'
import { printerConnected, printLines } from '../lib/escpos'
import { useLang } from '../useLang'

export default function ReceiptModal({ bill, settings, onClose }: { bill: Bill | null; settings: Settings; onClose: () => void }) {
  const { t, lang } = useLang()
  const [printed, setPrinted] = useState('')

  if (!bill) return null

  const print = async () => {
    // direct ESC/POS if a USB thermal printer is connected, else browser print dialog
    if (printerConnected()) {
      try {
        await printLines(billText(bill, settings).split('\n'))
        return
      } catch { /* fall back to browser print */ }
    }
    setPrinted(billHtml(bill, settings))
    setTimeout(() => {
      document.body.classList.remove('label-print')
      window.print()
    }, 50)
  }

  const share = () => {
    const text = billText(bill, settings)
    if (navigator.share) {
      navigator.share({ title: `Bill #${bill.no}`, text }).catch(() => {})
    } else {
      window.open(whatsappUrl(bill, settings), '_blank')
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="bg-card w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 animate-slide-up max-h-[92dvh] overflow-y-auto">
        <div className="text-center mb-3">
          <div className="text-2xl">✓</div>
          <h2 className="text-lg font-bold">{t('billNo')} {bill.no}</h2>
          <div className="text-sm text-muted-foreground">
            {new Date(bill.date).toLocaleString('en-PK')} ·{' '}
            {bill.payMethod === 'cash' ? t('payCash') : bill.payMethod === 'qr' ? t('payQr') : t('payCredit')}
          </div>
        </div>

        <div className="border border-border rounded-xl divide-y divide-border text-sm mb-4">
          {bill.items.map((it, i) => (
            <div key={i} className="flex justify-between px-3 py-2">
              <span>
                {it.name}
                <span className="text-muted-foreground">
                  {' '}· {it.qty} {unitLabel(it.unit, lang)}
                </span>
              </span>
              <span className="font-medium">Rs {it.amount.toLocaleString('en-PK')}</span>
            </div>
          ))}
          <div className="flex justify-between px-3 py-2 text-muted-foreground">
            <span>{t('subtotal')}</span><span>Rs {bill.subtotal.toLocaleString('en-PK')}</span>
          </div>
          {bill.discountAmount > 0 && (
            <div className="flex justify-between px-3 py-2 text-primary">
              <span>{t('discount')}</span><span>-Rs {bill.discountAmount.toLocaleString('en-PK')}</span>
            </div>
          )}
          <div className="flex justify-between px-3 py-2 font-bold text-base">
            <span>{t('total')}</span><span className="text-primary">Rs {bill.total.toLocaleString('en-PK')}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button onClick={print} className="py-3.5 rounded-xl bg-primary text-white font-semibold cursor-pointer flex items-center justify-center gap-2">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2m-12-3h12v7H6z"/></svg>
            {t('print')}
          </button>
          <button onClick={share} className="py-3.5 rounded-xl bg-[#25D366] text-white font-semibold cursor-pointer">
            {t('whatsapp')}
          </button>
        </div>

        <button onClick={onClose} className="w-full mt-3 py-3.5 rounded-xl border border-border font-semibold cursor-pointer">
          {t('newBill')}
        </button>
      </div>

      {/* thermal print target */}
      {printed && <div id="receipt-print" dangerouslySetInnerHTML={{ __html: printed }} />}
    </div>
  )
}
