import type { Bill, Settings } from '../types'
import { dict, type Lang } from '../i18n'

const t = (lang: Lang) => dict[lang]

const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{2190}-\u{21FF}\u{2300}-\u{23FF}]/gu

export function stripEmoji(s: string) {
  return s.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim()
}

export function emojiOf(name: string): string {
  const m = name.match(/^\s*(\p{Extended_Pictographic})/u)
  return m ? m[1] : ''
}

export function fmt(n: number, currency = 'PKR') {
  return `${currency === 'PKR' ? 'Rs' : currency} ${n.toLocaleString('en-PK', { maximumFractionDigits: 2 })}`
}

export function unitLabel(u: string, lang: Lang) {
  const d = t(lang)
  if (u === 'kg') return d.kg
  if (u === 'g') return d.g
  if (u === 'rupees') return d.rupees
  return d.piece
}

export function billText(bill: Bill, s: Settings) {
  const lang = s.language
  const d = t(lang)
  const cur = s.currency === 'PKR' ? 'Rs' : s.currency
  const line = '--------------------------------'
  const rows: string[] = []
  rows.push(s.shopName || 'Hisabok')
  if (s.phone) rows.push(s.phone)
  if (s.address) rows.push(s.address)
  rows.push(line)
  rows.push(`${d.billNo} ${bill.no}   ${new Date(bill.date).toLocaleString('en-PK')}`)
  if (bill.customer) rows.push(`${d.customer}: ${bill.customer}`)
  rows.push(line)
  for (const it of bill.items) {
    const qtyStr = it.unit === 'kg' || it.unit === 'g' ? `${it.qty} ${unitLabel(it.unit, lang)}` : `${it.qty}×`
    rows.push(stripEmoji(it.name))
    rows.push(`  ${qtyStr} @ ${cur} ${it.price}   = ${cur} ${it.amount}`)
  }
  rows.push(line)
  rows.push(`${d.subtotal.padEnd(20)} ${cur} ${bill.subtotal}`)
  if (bill.discountAmount > 0) {
    const dv = bill.discountType === 'pct' ? `${bill.discountValue}%` : `${cur} ${bill.discountValue}`
    rows.push(`${(d.discount + ' ' + dv).padEnd(20)} -${cur} ${bill.discountAmount}`)
  }
  rows.push(`${d.total.padEnd(20)} ${cur} ${bill.total}`)
  rows.push(line)
  rows.push(`Paid: ${bill.payMethod === 'cash' ? d.payCash : bill.payMethod === 'qr' ? d.payQr : d.payCredit}`)
  if (s.footer) rows.push(s.footer)
  rows.push('--- Hisabok ---')
  return rows.join('\n')
}

export function billHtml(bill: Bill, s: Settings) {
  const lang = s.language
  const d = t(lang)
  const cur = s.currency === 'PKR' ? 'Rs' : s.currency
  const rows = bill.items
    .map(
      (it) => `<tr>
        <td>${stripEmoji(it.name)}<br/><span style="font-size:10px">${it.qty} ${unitLabel(it.unit, lang)} × ${cur} ${it.price}</span></td>
        <td style="text-align:right;white-space:nowrap">${cur} ${it.amount}</td>
      </tr>`,
    )
    .join('')
  const dv = bill.discountType === 'pct' ? `${bill.discountValue}%` : `${cur} ${bill.discountValue}`
  return `<div dir="${lang === 'ur' ? 'rtl' : 'ltr'}" style="font-family:monospace">
    <div style="text-align:center;font-weight:bold;font-size:14px">${s.shopName || 'Hisabok'}</div>
    ${s.phone ? `<div style="text-align:center">${s.phone}</div>` : ''}
    ${s.address ? `<div style="text-align:center">${s.address}</div>` : ''}
    <hr/>
    <div>${d.billNo} ${bill.no} · ${new Date(bill.date).toLocaleString('en-PK')}</div>
    ${bill.customer ? `<div>${d.customer}: ${bill.customer}</div>` : ''}
    <table>${rows}</table>
    <hr/>
    <table>
      <tr><td>${d.subtotal}</td><td style="text-align:right">${cur} ${bill.subtotal}</td></tr>
      ${bill.discountAmount > 0 ? `<tr><td>${d.discount} (${dv})</td><td style="text-align:right">-${cur} ${bill.discountAmount}</td></tr>` : ''}
      <tr><td><b>${d.total}</b></td><td style="text-align:right"><b>${cur} ${bill.total}</b></td></tr>
    </table>
    <hr/>
    <div>Paid: ${bill.payMethod === 'cash' ? d.payCash : bill.payMethod === 'qr' ? d.payQr : d.payCredit}</div>
    ${s.footer ? `<div style="text-align:center;margin-top:4px">${s.footer}</div>` : ''}
    <div style="text-align:center;margin-top:8px">--- Hisabok ---</div>
  </div>`
}

export function whatsappUrl(bill: Bill, s: Settings) {
  return `https://wa.me/?text=${encodeURIComponent(billText(bill, s))}`
}
