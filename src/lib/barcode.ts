import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser'

let controls: IScannerControls | undefined

export async function startScan(
  videoEl: HTMLVideoElement,
  onResult: (text: string) => void,
  onError?: (err: Error) => void,
): Promise<() => void> {
  stopScan()
  const reader = new BrowserQRCodeReader()
  try {
    controls = await reader.decodeFromVideoDevice(undefined, videoEl, (result, err) => {
      if (result) onResult(result.getText())
      else if (err && !(err as { name?: string }).name?.includes('NotFound')) onError?.(err as Error)
    })
  } catch (e) {
    onError?.(e as Error)
    return () => {}
  }
  return () => stopScan()
}

export function stopScan() {
  controls?.stop()
  controls = undefined
}
