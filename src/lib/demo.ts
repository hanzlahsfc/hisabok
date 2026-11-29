import type { Bill, Product } from '../types'

// Al-Barkat General Store — kirana essentials
const PRODUCTS: Omit<Product, 'id' | 'active'>[] = [
  { name: '🍚 Atta 10kg', barcode: '8802001', price: 2850, cost: 2700, unit: 'piece' },
  { name: '🍚 Basmati Rice 5kg', barcode: '8802002', price: 1450, cost: 1380, unit: 'piece' },
  { name: '🍚 IRRI Rice 10kg', barcode: '8802003', price: 3200, cost: 3050, unit: 'piece' },
  { name: '🫘 Masoor Dal 1kg', barcode: '8802004', price: 380, cost: 345, unit: 'piece' },
  { name: '🫘 Chana Dal 1kg', barcode: '8802005', price: 320, cost: 290, unit: 'piece' },
  { name: '🫘 Moong Dal 1kg', barcode: '8802006', price: 340, cost: 310, unit: 'piece' },
  { name: '🫘 Rajma 1kg', barcode: '8802007', price: 420, cost: 385, unit: 'piece' },
  { name: '🫘 Chole 1kg', barcode: '8802008', price: 450, cost: 410, unit: 'piece' },
  { name: '🧂 Salt 1kg', barcode: '8802009', price: 120, cost: 100, unit: 'piece' },
  { name: '🌶️ Red Chilli Powder 100g', barcode: '8802010', price: 220, cost: 185, unit: 'piece' },
  { name: '🟡 Turmeric Powder 100g', barcode: '8802011', price: 180, cost: 150, unit: 'piece' },
  { name: '🧄 Garlic (loose)', barcode: '8802012', price: 250, cost: 200, unit: 'kg' },
  { name: '🧅 Onion (loose)', barcode: '8802013', price: 90, cost: 75, unit: 'kg' },
  { name: '🍅 Tomato (loose)', barcode: '8802014', price: 120, cost: 100, unit: 'kg' },
  { name: '🥔 Potato (loose)', barcode: '8802015', price: 45, cost: 35, unit: 'kg' },
  { name: '🍌 Banana (loose)', barcode: '8802016', price: 140, cost: 120, unit: 'kg' },
  { name: '🍎 Apple (loose)', barcode: '8802017', price: 180, cost: 155, unit: 'kg' },
  { name: '🍊 Orange (loose)', barcode: '8802018', price: 160, cost: 135, unit: 'kg' },
  { name: '🍋 Lemon (loose)', barcode: '8802019', price: 130, cost: 105, unit: 'kg' },
  { name: '🥛 Milk 1L', barcode: '8802020', price: 230, cost: 215, unit: 'piece' },
  { name: '🥛 Milk 500ml', barcode: '8802021', price: 125, cost: 112, unit: 'piece' },
  { name: '🧈 Butter 200g', barcode: '8802022', price: 480, cost: 440, unit: 'piece' },
  { name: '🧀 Cheese Block 200g', barcode: '8802023', price: 520, cost: 480, unit: 'piece' },
  { name: '🥚 Eggs (dozen)', barcode: '8802024', price: 380, cost: 360, unit: 'piece' },
  { name: '🍗 Chicken (loose)', barcode: '8802025', price: 650, cost: 600, unit: 'kg' },
  { name: '🐟 Fish (loose)', barcode: '8802026', price: 550, cost: 500, unit: 'kg' },
  { name: '🥩 Beef (loose)', barcode: '8802027', price: 1400, cost: 1300, unit: 'kg' },
  { name: '🥓 Sausages 250g', barcode: '8802028', price: 680, cost: 590, unit: 'piece' },
  { name: '🥫 Cooking Oil 1L', barcode: '8802029', price: 620, cost: 590, unit: 'piece' },
  { name: '🫙 Ghee 500g', barcode: '8802030', price: 750, cost: 700, unit: 'piece' },
  { name: '🍯 Honey 500g', barcode: '8802031', price: 650, cost: 560, unit: 'piece' },
  { name: '🥜 Peanut Butter 340g', barcode: '8802032', price: 480, cost: 420, unit: 'piece' },
  { name: '🍞 Bread Loaf', barcode: '8802033', price: 110, cost: 90, unit: 'piece' },
  { name: '🥐 Bun (pack 4)', barcode: '8802034', price: 120, cost: 95, unit: 'piece' },
  { name: '🧁 Cake Slice', barcode: '8802035', price: 180, cost: 140, unit: 'piece' },
  { name: '🍪 Biscuits Family', barcode: '8802036', price: 200, cost: 175, unit: 'piece' },
  { name: '🍫 Chocolate Bar', barcode: '8802037', price: 150, cost: 120, unit: 'piece' },
  { name: '🍬 Candy Pack', barcode: '8802038', price: 90, cost: 65, unit: 'piece' },
  { name: '🥤 Cold Drink 300ml', barcode: '8802039', price: 110, cost: 85, unit: 'piece' },
  { name: '🥤 Cold Drink 1.5L', barcode: '8802040', price: 220, cost: 175, unit: 'piece' },
  { name: '🧃 Juice 1L', barcode: '8802041', price: 260, cost: 210, unit: 'piece' },
  { name: '☕ Tea 190g', barcode: '8802042', price: 550, cost: 500, unit: 'piece' },
  { name: '☕ Coffee 100g', barcode: '8802043', price: 480, cost: 420, unit: 'piece' },
  { name: '🧃 Sharbat 200ml', barcode: '8802044', price: 95, cost: 70, unit: 'piece' },
  { name: '🧻 Toilet Paper', barcode: '8802045', price: 420, cost: 360, unit: 'piece' },
  { name: '🧼 Soap Bar', barcode: '8802046', price: 130, cost: 95, unit: 'piece' },
  { name: '🧴 Shampoo 340ml', barcode: '8802047', price: 380, cost: 340, unit: 'piece' },
  { name: '🧻 Tissue Pack', barcode: '8802048', price: 150, cost: 110, unit: 'piece' },
  { name: '📄 Notebook', barcode: '8802049', price: 120, cost: 85, unit: 'piece' },
  { name: '🖊️ Pen (pack)', barcode: '8802050', price: 90, cost: 60, unit: 'piece' },
]

const uid = () => Math.random().toString(36).slice(2, 10)
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]

export function demoProducts(): (Product & { id: string })[] {
  return PRODUCTS.map((p, i) => ({ ...p, id: `demo-p${i + 1}`, active: true }))
}

export function demoBills(products: Product[], count = 280): Bill[] {
  const bills: Bill[] = []
  for (let i = 0; i < count; i++) {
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
      items.push({ name: p.name, qty, unit: p.unit, price: p.price, cost: p.cost, amount })
      subtotal += amount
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
      customer: payMethod === 'credit' ? pick(['Ali Raza', 'Bilal Khan', 'Usman Tariq', 'Imran Sheikh', '']) : undefined,
    })
  }
  bills.sort((a, b) => a.date.localeCompare(b.date))
  bills.forEach((b, i) => (b.no = i + 1))
  return bills.reverse()
}
