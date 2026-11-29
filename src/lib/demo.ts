import type { Bill, Product } from '../types'

const PRODUCTS: Omit<Product, 'id' | 'active'>[] = [
  { name: 'Sugar 1kg', barcode: '8901001', price: 140, cost: 132, unit: 'piece' },
  { name: 'Cooking Oil 1L', barcode: '8901002', price: 620, cost: 590, unit: 'piece' },
  { name: 'Atta (loose)', barcode: '8901003', price: 140, cost: 120, unit: 'kg' },
  { name: 'Rice Basmati (loose)', barcode: '8901004', price: 280, cost: 255, unit: 'kg' },
  { name: 'Dal Masoor (loose)', barcode: '8901005', price: 300, cost: 275, unit: 'kg' },
  { name: 'Chana (loose)', barcode: '8901006', price: 160, cost: 145, unit: 'kg' },
  { name: 'Tea 190g', barcode: '8901007', price: 550, cost: 520, unit: 'piece' },
  { name: 'Milk 1L', barcode: '8901008', price: 240, cost: 230, unit: 'piece' },
  { name: 'Eggs (dozen)', barcode: '8901009', price: 420, cost: 400, unit: 'piece' },
  { name: 'Soap', barcode: '8901010', price: 120, cost: 95, unit: 'piece' },
  { name: 'Shampoo 340ml', barcode: '8901011', price: 380, cost: 340, unit: 'piece' },
  { name: 'Biscuits Family', barcode: '8901012', price: 200, cost: 175, unit: 'piece' },
  { name: 'Ketchup 500g', barcode: '8901013', price: 280, cost: 240, unit: 'piece' },
  { name: 'Ghee 1kg', barcode: '8901014', price: 1450, cost: 1380, unit: 'piece' },
  { name: 'Banana (loose)', barcode: '8901015', price: 180, cost: 160, unit: 'kg' },
]

const uid = () => Math.random().toString(36).slice(2, 10)
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

export function demoProducts(): (Product & { id: string })[] {
  return PRODUCTS.map((p, i) => ({ ...p, id: `demo-p${i + 1}`, active: true }))
}

export function demoBills(products: Product[], count = 90): Bill[] {
  const bills: Bill[] = []
  for (let i = 0; i < count; i++) {
    // spread over last 30 days, more recent = more bills
    const daysAgo = Math.floor(Math.pow(Math.random(), 1.4) * 30)
    const date = new Date(Date.now() - daysAgo * 86400000 - Math.random() * 3600000)
    const nItems = 1 + Math.floor(Math.random() * 5)
    const used = new Set<string>()
    const items: Bill['items'] = []
    let subtotal = 0
    for (let j = 0; j < nItems; j++) {
      const p = pick(products)
      if (used.has(p.name)) continue
      used.add(p.name)
      let qty = 1
      let amount: number
      if (p.unit === 'kg') { qty = Math.round((0.5 + Math.random() * 4) * 100) / 100; amount = Math.round(qty * p.price * 100) / 100 }
      else if (p.unit === 'g') { qty = Math.round((200 + Math.random() * 2000) / 50) * 50; amount = Math.round((qty / 1000) * p.price * 100) / 100 }
      else { amount = p.price; qty = 1 }
      const costQty = p.unit === 'g' ? qty / 1000 : qty
      items.push({ name: p.name, qty, unit: p.unit, price: p.price, cost: p.cost, amount })
      subtotal += amount
      void costQty
    }
    if (!items.length) continue
    subtotal = Math.round(subtotal * 100) / 100
    const hasDiscount = Math.random() < 0.35
    const discountType: Bill['discountType'] = hasDiscount ? (Math.random() < 0.5 ? 'pct' : 'flat') : 'none'
    const discountValue = discountType === 'pct' ? pick([5, 10, 15]) : discountType === 'flat' ? pick([20, 50, 100]) : 0
    const discountAmount = discountType === 'pct' ? Math.round(subtotal * discountValue) / 100 : Math.min(discountValue, subtotal)
    const total = Math.round((subtotal - discountAmount) * 100) / 100
    const r = Math.random()
    const payMethod: Bill['payMethod'] = r < 0.55 ? 'cash' : r < 0.9 ? 'qr' : 'credit'
    bills.push({
      id: uid(), no: 0, date: date.toISOString(), items, subtotal,
      discountType, discountValue, discountAmount, total, payMethod,
      customer: payMethod === 'credit' ? pick(['Ali Raza', 'Bilal Khan', 'Usman', 'Imran Sheikh', '']) : undefined,
    })
  }
  // sort oldest→newest then assign bill numbers
  bills.sort((a, b) => a.date.localeCompare(b.date))
  bills.forEach((b, i) => (b.no = i + 1))
  return bills.reverse()
}
