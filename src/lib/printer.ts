import { btConnected, btPrintLines } from './blepos'
import { printerConnected, printLines } from './escpos'

export function anyPrinterConnected() {
  return btConnected() || printerConnected()
}

export async function printReceiptLines(lines: string[]): Promise<void> {
  if (btConnected()) return btPrintLines(lines)
  if (printerConnected()) return printLines(lines)
  throw new Error('No printer connected')
}
