import { sb } from './supabase'
import { useStore } from '../store'
import type { Bill, Product, Settings } from '../types'

let started = false
let timer: ReturnType<typeof setTimeout> | undefined

// tenant id — unique per shop install; generated lazily on first sync
function shopId(): string {
  let id = useStore.getState().settings.shopId
  if (!id) {
    id = crypto.randomUUID()
    useStore.getState().updateSettings({ shopId: id })
  }
  return id
}

const productRow = (p: Product) => ({
  id: p.id, shop_id: shopId(), name: p.name, barcode: p.barcode, price: p.price, cost: p.cost, unit: p.unit, active: p.active,
})
const billRow = (b: Bill) => ({
  id: b.id, shop_id: shopId(), no: b.no, date: b.date, items: b.items, subtotal: b.subtotal,
  discount_type: b.discountType, discount_value: b.discountValue,
  discount_amount: b.discountAmount, total: b.total, pay_method: b.payMethod, customer: b.customer ?? null,
})

async function pull() {
  if (!sb) return
  const sid = shopId()
  const [{ data: prods }, { data: bills }, { data: settingsRow }] = await Promise.all([
    sb.from('products').select('*').eq('shop_id', sid),
    sb.from('bills').select('*').eq('shop_id', sid).order('no', { ascending: false }).limit(2000),
    sb.from('settings').select('data').eq('shop_id', sid).maybeSingle(),
  ])
  const s = useStore.getState()

  // merge remote-only rows into local (local wins on id conflicts)
  const localProdIds = new Set(s.products.map((p) => p.id))
  const remoteOnlyProds = (prods ?? [])
    .filter((r) => !localProdIds.has(r.id))
    .map((r) => ({ id: r.id, name: r.name, barcode: r.barcode ?? '', price: Number(r.price), cost: Number(r.cost ?? 0), unit: r.unit, active: r.active !== false }) as Product)
  if (remoteOnlyProds.length) {
    useStore.setState({ products: [...useStore.getState().products, ...remoteOnlyProds] })
  }

  const localBillIds = new Set(s.bills.map((b) => b.id))
  const remoteOnlyBills = (bills ?? [])
    .filter((r) => !localBillIds.has(r.id))
    .map((r) => ({
      id: r.id, no: r.no, date: r.date, items: r.items, subtotal: Number(r.subtotal),
      discountType: r.discount_type, discountValue: Number(r.discount_value),
      discountAmount: Number(r.discount_amount), total: Number(r.total),
      payMethod: r.pay_method, customer: r.customer ?? undefined,
    }) as Bill)
  if (remoteOnlyBills.length) {
    const merged = [...useStore.getState().bills, ...remoteOnlyBills].sort((a, b) => b.no - a.no)
    const maxNo = Math.max(...merged.map((b) => b.no), 0)
    useStore.setState({ bills: merged, billSeq: Math.max(useStore.getState().billSeq, maxNo + 1) })
  }

  if (settingsRow?.data) {
    const remote = settingsRow.data as Settings
    // remote settings fill only empty local fields
    const cur = useStore.getState().settings
    const merged: Settings = { ...cur }
    for (const k of Object.keys(cur) as (keyof Settings)[]) {
      const rv = remote[k]
      const lv = cur[k]
      const empty = lv === '' || lv === undefined || (k === 'shopName' && lv === 'My Shop')
      if (empty && rv !== undefined && rv !== '') (merged as unknown as Record<string, unknown>)[k] = rv
    }
    useStore.setState({ settings: merged })
  }

  // push anything local-only up
  pushNow()
}

async function pushNow() {
  if (!sb) return
  const s = useStore.getState()
  const sid = shopId()
  const [{ data: rp }, { data: rb }] = await Promise.all([
    sb.from('products').select('id').eq('shop_id', sid),
    sb.from('bills').select('id').eq('shop_id', sid),
  ])
  const rProd = new Set((rp ?? []).map((r) => r.id))
  const rBill = new Set((rb ?? []).map((r) => r.id))

  const newProds = s.products.filter((p) => !rProd.has(p.id)).map(productRow)
  const newBills = s.bills.filter((b) => !rBill.has(b.id)).map(billRow)
  const jobs: PromiseLike<unknown>[] = []
  if (newProds.length) jobs.push(sb.from('products').upsert(newProds))
  if (newBills.length) jobs.push(sb.from('bills').upsert(newBills))
  jobs.push(sb.from('settings').upsert({ shop_id: sid, data: s.settings }))
  await Promise.all(jobs)
}

export function initSync() {
  if (!sb || started) return
  started = true
  pull().catch((e) => console.warn('hisabok sync pull failed', e))

  useStore.subscribe((state, prev) => {
    const changed =
      state.products !== prev.products ||
      state.bills !== prev.bills ||
      state.settings !== prev.settings ||
      state.billSeq !== prev.billSeq
    if (!changed) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      // incremental: upsert changed products, new bills, settings
      const jobs: PromiseLike<unknown>[] = [sb!.from('settings').upsert({ shop_id: shopId(), data: state.settings })]
      const changedProds = state.products.filter((p) => !prev.products.some((q) => q.id === p.id && JSON.stringify(q) === JSON.stringify(p)))
      if (changedProds.length) jobs.push(sb!.from('products').upsert(changedProds.map(productRow)))
      const newBills = state.bills.filter((b) => !prev.bills.some((q) => q.id === b.id))
      if (newBills.length) jobs.push(sb!.from('bills').upsert(newBills.map(billRow)))
      Promise.all(jobs).catch((e) => console.warn('hisabok sync push failed', e))
    }, 800)
  })
}
