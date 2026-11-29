import { useRef, useState } from 'react'
import { useStore } from '../store'
import { useLang } from '../useLang'
import { connectPrinter, disconnectPrinter, printLines, usbSupported } from '../lib/escpos'
import { btSupported, connectBtPrinter, disconnectBtPrinter } from '../lib/blepos'
import { printReceiptLines } from '../lib/printer'

export default function SettingsScreen() {
  const { t } = useLang()
  const settings = useStore((s) => s.settings)
  const { updateSettings, importAll, resetAll } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const fileQrRef = useRef<HTMLInputElement>(null)
  const [printerName, setPrinterName] = useState('')
  const [btName, setBtName] = useState('')
  const [printerBusy, setPrinterBusy] = useState(false)
  const [printerMsg, setPrinterMsg] = useState('')
  const users = useStore((s) => s.users)
  const sessionUserId = useStore((s) => s.sessionUserId)
  const logout = useStore((s) => s.logout)

  const set = (k: keyof typeof settings, v: string) => updateSettings({ [k]: v } as never)

  const exportData = () => {
    const data = {
      products: useStore.getState().products,
      bills: useStore.getState().bills,
      settings: useStore.getState().settings,
      billSeq: useStore.getState().billSeq,
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'hisabok-backup.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importData = (file: File) => {
    const r = new FileReader()
    r.onload = () => {
      try {
        const data = JSON.parse(String(r.result))
        if (data.products && data.bills) importAll(data)
        alert('Imported')
      } catch {
        alert('Invalid file')
      }
    }
    r.readAsText(file)
  }

  const Field = ({ k, label, placeholder }: { k: keyof typeof settings; label: string; placeholder?: string }) => (
    <div className="mb-3">
      <label className="block text-sm font-medium mb-1">{label}</label>
      <input
        value={String(settings[k] ?? '')}
        onChange={(e) => set(k, e.target.value)}
        placeholder={placeholder}
        className="w-full border border-border rounded-xl px-3 py-3 text-sm bg-card focus:outline-none focus:ring-2 focus:ring-primary"
      />
    </div>
  )

  return (
    <div className="px-4 pt-3 pb-6">
      <section className="card-ios p-4 mb-4">
        <h3 className="font-bold mb-3">{t('shopName')}</h3>
        <Field k="shopName" label={t('shopName')} />
        <Field k="phone" label={t('phone')} />
        <Field k="address" label={t('address')} />
        <Field k="footer" label={t('footerNote')} />
      </section>

      <section className="card-ios p-4 mb-4">
        <h3 className="font-bold mb-1">{t('paymentQr')}</h3>
        <p className="text-xs text-muted-foreground mb-3">{t('scanToPay')}</p>
        <Field k="upiId" label={t('upiId')} placeholder="name@bank" />
        <Field k="jazzcashAccount" label={t('jazzcash')} />
        <Field k="easypaisaAccount" label={t('easypaisa')} />
        <Field k="bankIban" label={t('bankIban')} />
        <Field k="bankTitle" label={t('bankTitle')} />
        <Field k="paymentLinkTemplate" label={t('paymentLink')} placeholder="https://...?amount={amount}" />

        <div className="mt-4">
          <label className="block text-sm font-medium mb-1">{t('qrUpload')}</label>
          <p className="text-xs text-muted-foreground mb-2">{t('qrUploadHint')}</p>
          {settings.qrImage ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={settings.qrImage} alt="Payment QR" className="w-24 h-24 rounded-xl border border-border object-contain bg-white p-1" />
              <div className="flex flex-col gap-2">
                <button onClick={() => fileQrRef.current?.click()} className="px-3 py-2 rounded-lg bg-muted text-sm font-semibold cursor-pointer">{t('edit')}</button>
                <button onClick={() => updateSettings({ qrImage: '' })} className="px-3 py-2 rounded-lg text-destructive text-sm font-semibold cursor-pointer">{t('delete')}</button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => fileQrRef.current?.click()}
              className="w-full py-4 rounded-xl border-2 border-dashed border-border text-sm font-semibold text-muted-foreground cursor-pointer hover:border-primary"
            >
              {t('qrUpload')}
            </button>
          )}
          <input
            ref={fileQrRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              const img = new Image()
              const url = URL.createObjectURL(file)
              img.onload = () => {
                const canvas = document.createElement('canvas')
                const scale = Math.min(1, 800 / Math.max(img.width, img.height))
                canvas.width = img.width * scale
                canvas.height = img.height * scale
                canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
                URL.revokeObjectURL(url)
                updateSettings({ qrImage: canvas.toDataURL('image/png') })
              }
              img.src = url
              e.target.value = ''
            }}
          />
        </div>
      </section>

      <section className="card-ios p-4 mb-4">
        <h3 className="font-bold mb-3">{t('language')}</h3>
        <div className="grid grid-cols-2 gap-2">
          {(['en', 'ur'] as const).map((l) => (
            <button
              key={l}
              onClick={() => updateSettings({ language: l })}
              className={`py-3 rounded-xl font-semibold cursor-pointer border-2 ${
                settings.language === l ? 'border-primary bg-primary/10 text-secondary' : 'border-border text-muted-foreground'
              }`}
            >
              {l === 'en' ? t('english') : t('urdu')}
            </button>
          ))}
        </div>
      </section>

      <section className="card-ios p-4 mb-4">
        <h3 className="font-bold mb-1">{t('printer')}</h3>
        <p className="text-xs text-muted-foreground mb-3">{t('printerHint')}</p>
        {usbSupported ? (
          <div className="flex items-center gap-2">
            {printerName ? (
              <>
                <span className="flex-1 text-sm font-semibold text-primary">● {printerName}</span>
                <button
                  onClick={() => { disconnectPrinter(); setPrinterName('') }}
                  className="px-3 py-2 rounded-lg border border-border text-sm font-semibold cursor-pointer"
                >
                  {t('disconnectPrinter')}
                </button>
              </>
            ) : (
              <button
                disabled={printerBusy}
                onClick={async () => {
                  setPrinterBusy(true); setPrinterMsg('')
                  try {
                    const name = await connectPrinter()
                    setPrinterName(name)
                  } catch (e) { setPrinterMsg((e as Error).message) }
                  setPrinterBusy(false)
                }}
                className="flex-1 py-3 rounded-xl bg-secondary text-white text-sm font-bold cursor-pointer"
              >
                {printerBusy ? '…' : t('connectPrinter')}
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground bg-muted rounded-xl p-3">{t('printerUnsupported')}</p>
        )}
        {printerName && (
          <button
            onClick={async () => {
              setPrinterBusy(true)
              try {
                await printLines([
                  settings.shopName || 'Hisabok',
                  '--------------------------------',
                  'TEST PRINT OK',
                  new Date().toLocaleString(),
                  '--------------------------------',
                ])
              } catch (e) { setPrinterMsg((e as Error).message) }
              setPrinterBusy(false)
            }}
            className="mt-2 w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer"
          >
            {t('testPrint')}
          </button>
        )}
        {printerMsg && <p className="text-xs text-destructive mt-2">{printerMsg}</p>}

        {/* Bluetooth printer */}
        <div className="mt-4 pt-4 border-t border-border">
          <div className="text-sm font-bold mb-1">{t('btPrinter')}</div>
          <p className="text-xs text-muted-foreground mb-2">{t('btPrinterHint')}</p>
          {btSupported ? (
            <div className="flex items-center gap-2">
              {btName ? (
                <>
                  <span className="flex-1 text-sm font-semibold text-primary">● {btName}</span>
                  <button onClick={() => { disconnectBtPrinter(); setBtName('') }} className="px-3 py-2 rounded-lg border border-border text-sm font-semibold cursor-pointer">{t('disconnectPrinter')}</button>
                </>
              ) : (
                <button
                  disabled={printerBusy}
                  onClick={async () => {
                    setPrinterBusy(true); setPrinterMsg('')
                    try { setBtName(await connectBtPrinter()) }
                    catch (e) { setPrinterMsg((e as Error).message) }
                    setPrinterBusy(false)
                  }}
                  className="flex-1 py-3 rounded-xl bg-secondary text-white text-sm font-bold cursor-pointer"
                >
                  {printerBusy ? '…' : t('connectBtPrinter')}
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground bg-muted rounded-xl p-3">{t('btUnsupported')}</p>
          )}
          {(btName || printerName) && (
            <button
              onClick={async () => {
                setPrinterBusy(true)
                try {
                  await printReceiptLines([settings.shopName || 'Hisabok', '--------------------------------', 'TEST PRINT OK', new Date().toLocaleString(), '--------------------------------'])
                } catch (e) { setPrinterMsg((e as Error).message) }
                setPrinterBusy(false)
              }}
              className="mt-2 w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer"
            >
              {t('testPrint')}
            </button>
          )}
        </div>
      </section>

      {/* Account */}
      <section className="card-ios p-4 mb-4">
        <h3 className="font-bold mb-3">{t('account')}</h3>
        {(() => {
          const me = users.find((u) => u.id === sessionUserId)
          return (
            <div className="flex items-center gap-3 mb-3">
              <span className="w-11 h-11 rounded-2xl bg-primary/10 text-primary grid place-items-center font-extrabold text-lg">
                {me?.name.charAt(0).toUpperCase()}
              </span>
              <div className="flex-1">
                <div className="font-bold">{me?.name}</div>
                <div className="text-xs text-muted-foreground capitalize">{me?.role} · {t('localAccount')}</div>
              </div>
            </div>
          )
        })()}
        <div className="grid grid-cols-2 gap-2">
          <button onClick={logout} className="py-3 rounded-xl border border-border text-sm font-bold cursor-pointer">{t('switchUser')}</button>
          <button onClick={() => { logout(); setTimeout(() => { /* auth screen shows; add-user is there */ }, 50) }} className="py-3 rounded-xl bg-primary/10 text-primary text-sm font-bold cursor-pointer">{t('addUser')}</button>
        </div>
      </section>

      <section className="card-ios p-4 mb-4">
        <h3 className="font-bold mb-3">Data</h3>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={exportData} className="py-3 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer">{t('exportData')}</button>
          <button onClick={() => fileRef.current?.click()} className="py-3 rounded-xl border border-border text-sm font-semibold cursor-pointer">{t('importData')}</button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
          <button
            onClick={() => { if (confirm(t('confirmReset'))) resetAll() }}
            className="col-span-2 py-3 rounded-xl bg-destructive/10 text-destructive text-sm font-semibold cursor-pointer"
          >
            {t('resetAll')}
          </button>
        </div>
      </section>
    </div>
  )
}
