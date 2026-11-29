import JsBarcode from 'jsbarcode'

export function renderBarcode(svg: SVGSVGElement, value: string) {
  JsBarcode(svg, value, {
    format: 'CODE128',
    displayValue: true,
    fontSize: 14,
    height: 40,
    margin: 0,
    width: 1.6,
  })
}

export function randomBarcode() {
  return String(Math.floor(100000000000 + Math.random() * 900000000000))
}
