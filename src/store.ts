import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { idbStorage } from './lib/idb'
import { hashPin } from './lib/auth'
import type { Bill, CartLine, Product, Settings, ShopUser, Unit } from './types'
import { demoBills, demoProducts } from './lib/demo'

const uid = () => Math.random().toString(36).slice(2, 10)

interface State {
  products: Product[]
  cart: CartLine[]
  bills: Bill[]
  settings: Settings
  billSeq: number
  demoMode: boolean
  users: ShopUser[]
  sessionUserId: string | null
  lastUserId: string | null // remembered for auto-resume on next launch
  // actions
  addProduct: (p: Omit<Product, 'id' | 'active'> & { id?: string }) => Product
  updateProduct: (id: string, patch: Partial<Product>) => void
  deleteProduct: (id: string) => void
  findByBarcode: (code: string) => Product | undefined
  addToCart: (p: Product, qty?: number) => void
  addCustomToCart: (name: string, unit: Unit, price: number, cost: number, qty?: number) => void
  setQty: (key: string, qty: number) => void
  removeLine: (key: string) => void
  clearCart: () => void
  checkout: (payMethod: Bill['payMethod'], discountType: Bill['discountType'], discountValue: number, customer?: string) => Bill
  updateSettings: (patch: Partial<Settings>) => void
  importAll: (data: { products: Product[]; bills: Bill[]; settings: Settings; billSeq: number }) => void
  loadDemo: () => void
  clearDemo: () => void
  createUser: (name: string, pin: string, role?: ShopUser['role']) => Promise<ShopUser>
  login: (userId: string, pin: string) => Promise<boolean>
  logout: () => void
  resumeSession: () => void
  resetAll: () => void
}

const defaultSettings: Settings = {
  shopId: '',
  shopName: 'My Shop',
  shopLogo: '',
  receiptTransport: '',
  labelTransport: '',
  phone: '',
  address: '',
  footer: 'Thank you! / شکریہ',
  upiId: '',
  jazzcashAccount: '',
  easypaisaAccount: '',
  bankIban: '',
  bankTitle: '',
  paymentLinkTemplate: '',
  qrImage: '',
  currency: 'PKR',
  language: 'en',
}

// 'g' unit: price is per kg, qty is in grams → amount = qty/1000 × price
// 'rupees' unit: qty IS the rupee amount → amount = qty
export const calcAmount = (l: { qty: number; price: number; unit: Unit }) =>
  Math.round(
    (l.unit === 'g' ? (l.qty / 1000) * l.price : l.unit === 'rupees' ? l.qty : l.qty * l.price) * 100,
  ) / 100

export const lineAmount = calcAmount

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      products: [
        { id: 'p1', name: 'Sugar 1kg', barcode: '8901001', price: 140, cost: 132, unit: 'piece', active: true },
        { id: 'p2', name: 'Cooking Oil 1L', barcode: '8901002', price: 620, cost: 590, unit: 'piece', active: true },
        { id: 'p3', name: 'Atta (loose)', barcode: '8901003', price: 140, cost: 120, unit: 'kg', active: true },
        { id: 'p4', name: 'Rice (loose)', barcode: '8901004', price: 160, cost: 140, unit: 'kg', active: true },
        { id: 'p5', name: 'Dal (loose)', barcode: '', price: 260, cost: 230, unit: 'kg', active: true },
      ],
      cart: [],
      bills: [],
      billSeq: 1,
      demoMode: false,
      users: [],
      sessionUserId: null,
      lastUserId: null,
      settings: defaultSettings,

      addProduct: (p) => {
        const product: Product = { ...p, id: p.id ?? uid(), active: true }
        set((s) => ({ products: [...s.products, product] }))
        return product
      },

      updateProduct: (id, patch) =>
        set((s) => ({ products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),

      deleteProduct: (id) =>
        set((s) => ({ products: s.products.filter((p) => p.id !== id) })),

      findByBarcode: (code) => get().products.find((p) => p.barcode === code && p.active),

      addToCart: (p, qty = 1) =>
        set((s) => {
          const existing = s.cart.find((l) => l.productId === p.id)
          if (existing) {
            return {
              cart: s.cart.map((l) =>
                l.key === existing.key ? { ...l, qty: l.qty + qty } : l,
              ),
            }
          }
          return {
            cart: [
              ...s.cart,
              {
                key: uid(),
                productId: p.id,
                name: p.name,
                unit: p.unit,
                qty,
                price: p.price,
                cost: p.cost,
              },
            ],
          }
        }),

      addCustomToCart: (name, unit, price, cost, qty = 1) =>
        set((s) => ({
          cart: [
            ...s.cart,
            { key: uid(), name, unit, qty, price, cost },
          ],
        })),

      setQty: (key, qty) =>
        set((s) => ({
          cart:
            qty <= 0
              ? s.cart.filter((l) => l.key !== key)
              : s.cart.map((l) => (l.key === key ? { ...l, qty } : l)),
        })),

      removeLine: (key) => set((s) => ({ cart: s.cart.filter((l) => l.key !== key) })),

      clearCart: () => set({ cart: [] }),

      checkout: (payMethod, discountType, discountValue, customer) => {
        const s = get()
        const subtotal = Math.round(s.cart.reduce((a, l) => a + calcAmount(l), 0) * 100) / 100
        let discountAmount = 0
        if (discountType === 'pct') discountAmount = (subtotal * discountValue) / 100
        if (discountType === 'flat') discountAmount = discountValue
        discountAmount = Math.min(Math.round(discountAmount * 100) / 100, subtotal)
        const total = Math.round((subtotal - discountAmount) * 100) / 100

        const bill: Bill = {
          id: uid(),
          no: s.billSeq,
          date: new Date().toISOString(),
          items: s.cart.map((l) => ({
            name: l.name,
            qty: l.qty,
            unit: l.unit,
            price: l.price,
            cost: l.cost,
            amount: calcAmount(l),
          })),
          subtotal,
          discountType,
          discountValue,
          discountAmount,
          total,
          payMethod,
          customer,
        }
        set({ bills: [bill, ...s.bills], billSeq: s.billSeq + 1, cart: [] })
        return bill
      },

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      importAll: (data) => set({ ...data }),

      loadDemo: () => {
        const products = demoProducts()
        const bills = demoBills(products)
        set({
          products,
          bills,
          cart: [],
          billSeq: bills.length + 1,
          demoMode: true,
          settings: {
            ...defaultSettings,
            shopName: 'Al-Barkat General Store',
            phone: '0300-1234567',
            address: 'Main Bazaar, Lahore',
            footer: 'Shukriya! Visit again',
          },
        })
      },

      clearDemo: () => set({ demoMode: false }),

      createUser: async (name, pin, role = 'staff') => {
        const user: ShopUser = { id: uid(), name: name.trim(), pinHash: await hashPin(pin), role, createdAt: new Date().toISOString() }
        set((s) => ({ users: [...s.users, user] }))
        return user
      },

      login: async (userId, pin) => {
        const u = get().users.find((x) => x.id === userId)
        if (!u) return false
        const hash = await hashPin(pin)
        // legacy plaintext PIN → upgrade to hash on successful login
        const ok = u.pinHash ? u.pinHash === hash : u.pin === pin
        if (!ok) return false
        if (!u.pinHash) {
          set((s) => ({ users: s.users.map((x) => (x.id === u.id ? { ...x, pinHash: hash, pin: undefined } : x)) }))
        }
        set({ sessionUserId: userId, lastUserId: userId })
        return true
      },

      resumeSession: () => {
        const { lastUserId, users, sessionUserId } = get()
        if (sessionUserId || !lastUserId) return
        if (users.some((u) => u.id === lastUserId)) set({ sessionUserId: lastUserId })
      },

      logout: () => set({ sessionUserId: null, lastUserId: null }),

      resetAll: () => set({ products: [], cart: [], bills: [], billSeq: 1, demoMode: false, users: [], sessionUserId: null, settings: defaultSettings }),
    }),
    {
      name: 'hisabok-store',
      storage: createJSONStorage(() => idbStorage),
    },
  ),
)
