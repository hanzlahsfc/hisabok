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
  { name: 'Potato (loose)', barcode: '8901016', price: 90, cost: 75, unit: 'kg' },
  { name: 'Onion (loose)', barcode: '8901017', price: 110, cost: 95, unit: 'kg' },
  { name: 'Tomato (loose)', barcode: '8901018', price: 140, cost: 120, unit: 'kg' },
  { name: 'Lentils 1kg', barcode: '8901019', price: 320, cost: 295, unit: 'piece' },
  { name: 'Flour 10kg', barcode: '8901020', price: 1250, cost: 1180, unit: 'piece' },
  { name: 'Basmati Rice 5kg', barcode: '8901021', price: 1350, cost: 1280, unit: 'piece' },
  { name: 'Sugar 5kg', barcode: '8901022', price: 650, cost: 615, unit: 'piece' },
  { name: 'Oil 5L', barcode: '8901023', price: 2850, cost: 2720, unit: 'piece' },
  { name: 'Cola 1.5L', barcode: '8901024', price: 220, cost: 185, unit: 'piece' },
  { name: 'Juice 1L', barcode: '8901025', price: 260, cost: 215, unit: 'piece' },
  { name: 'Chips 200g', barcode: '8901026', price: 150, cost: 120, unit: 'piece' },
  { name: 'Biscuits Tea-time', barcode: '8901027', price: 100, cost: 80, unit: 'piece' },
  { name: 'Detergent 1kg', barcode: '8901028', price: 480, cost: 430, unit: 'piece' },
  { name: 'Toothpaste', barcode: '8901029', price: 230, cost: 195, unit: 'piece' },
  { name: 'Notebook A5', barcode: '8901030', price: 120, cost: 85, unit: 'piece' },
  { name: 'Pen (pack)', barcode: '8901031', price: 90, cost: 60, unit: 'piece' },
  { name: 'Batteries AA', barcode: '8901032', price: 350, cost: 300, unit: 'piece' },
  { name: 'Candle', barcode: '8901033', price: 80, cost: 55, unit: 'piece' },
  { name: 'Salt 1kg', barcode: '8901034', price: 110, cost: 95, unit: 'piece' },
  { name: 'Turmeric 100g', barcode: '8901035', price: 180, cost: 150, unit: 'piece' },
  { name: 'Chili Powder 100g', barcode: '8901036', price: 200, cost: 170, unit: 'piece' },
  { name: 'Ghee 500g', barcode: '8901037', price: 780, cost: 740, unit: 'piece' },
  { name: 'Cream 200ml', barcode: '8901038', price: 160, cost: 135, unit: 'piece' },
  { name: 'Yogurt 1kg', barcode: '8901039', price: 380, cost: 350, unit: 'piece' },
  { name: 'Butter 200g', barcode: '8901040', price: 520, cost: 480, unit: 'piece' },
]

const uid = () => Math.random().toString(36).slice(2, 10)
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

export function demoProducts(): (Product & { id: string })[] {
  return PRODUCTS.map((p, i) => ({ ...p, id: `demo-p${i + 1}`, active: true }))
}

export function demoBills(products: Product[], count = 220): Bill[] {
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
