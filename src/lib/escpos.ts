// ESC/POS thermal printing over WebUSB (desktop Chrome/Edge).
// On Android, window.print() → Android print dialog → thermal printer is the reliable path.

let device: USBDevice | null = null
let iface: number | null = null

export const usbSupported = typeof navigator !== 'undefined' && 'usb' in navigator

export function printerConnected() {
  return !!device
}

export async function connectPrinter(): Promise<string> {
  if (!usbSupported) throw new Error('WebUSB not supported on this device')
  device = await navigator.usb.requestDevice({
    filters: [{ classCode: 7 }], // printer class
  })
  await device.open()
  if (device.configuration === null) await device.selectConfiguration(1)
  // claim first printer interface (usually 0, sometimes 1)
  for (const intf of device.configuration!.interfaces) {
    if (intf.alternate.endpoints.some((e) => e.direction === 'out')) {
      iface = intf.interfaceNumber
      await device.claimInterface(iface)
      break
    }
  }
  if (iface === null) throw new Error('No writable interface found')
  return device.productName || 'Thermal printer'
}

export async function disconnectPrinter() {
  try {
    if (device && iface !== null) await device.releaseInterface(iface)
    await device?.close()
  } catch { /* noop */ }
  device = null
  iface = null
}

function escPosText(lines: string[]): Uint8Array {
  const enc = new TextEncoder()
  const parts: Uint8Array[] = [new Uint8Array([0x1b, 0x40])] // ESC @ init
  const body = lines.join('\n') + '\n\n\n'
  parts.push(enc.encode(body))
  parts.push(new Uint8Array([0x1d, 0x56, 0x42, 0x00])) // partial cut
  const total = parts.reduce((n, p) => n + p.length, 0)
  const out = new Uint8Array(total)
  let off = 0
  for (const p of parts) { out.set(p, off); off += p.length }
  return out
}

export async function usbSendRaw(data: Uint8Array): Promise<void> {
  if (!device || iface === null) throw new Error('No USB printer connected')
  for (let i = 0; i < data.length; i += 4096) {
    const chunk = new Uint8Array(data.slice(i, i + 4096))
    await device.transferOut(iface, chunk)
  }
}

export async function printLines(lines: string[]): Promise<void> {
  if (!device || iface === null) throw new Error('No printer connected')
  const data = escPosText(lines)
  await usbSendRaw(data)
}
