import { useEffect, useRef, useState } from 'react'
import { startScan, stopScan } from '../lib/barcode'
import { useLang } from '../useLang'

export default function ScanModal({
  open,
  onClose,
  onScan,
}: {
  open: boolean
  onClose: () => void
  onScan: (code: string) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const { t } = useLang()

  useEffect(() => {
    if (!open || !videoRef.current) return
    let stop: (() => void) | undefined
    startScan(
      videoRef.current,
      (code) => {
        onScan(code)
        onClose()
      },
      (e) => setError(e.message || 'Camera error'),
    ).then((s) => (stop = s))
    return () => {
      stop?.()
      stopScan()
    }
  }, [open, onScan, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex flex-col" role="dialog" aria-modal="true" aria-label={t('scan')}>
      <div className="flex items-center justify-between p-4 text-white">
        <div className="font-semibold">{t('scanHint')}</div>
        <button onClick={onClose} className="w-11 h-11 grid place-items-center rounded-full bg-white/10 cursor-pointer" aria-label={t('cancel')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div className="flex-1 relative overflow-hidden">
        <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
        <div className="absolute inset-x-8 top-1/2 h-0.5 bg-accent/80 shadow-[0_0_12px_2px_rgba(5,150,105,0.8)]" />
      </div>
      {error && <div className="p-4 text-red-300 text-sm text-center bg-black/60">{error} — {t('scanHint')}</div>}
    </div>
  )
}
