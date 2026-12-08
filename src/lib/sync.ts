import { sb, supabaseConfigError } from './supabase'
import { defaultSettings, useStore } from '../store'
import type { Bill, InventoryItem, Product, Settings } from '../types'

let initialized = false
let started = false
let applyingRemote = false
let syncRunning = false
let pendingFlushAfterRun = false
let flushTimer: ReturnType<typeof setTimeout> | undefined
let retryTimer: ReturnType<typeof setTimeout> | undefined
let retryAttempt = 0

const RETRY_DELAYS_MS = [10_000, 30_000, 60_000, 120_000]

export const OFFLINE_SYNC_MESSAGE =
  "You're offline or the connection is weak. Your data is safe on this device and will sync automatically."

// Accumulated dirty queues — ensures rapid updates within the debounce window
// are never dropped and deleted records are propagated to Supabase.
const dirtyProductIds = new Set<string>()
const deletedProductIds = new Set<string>()
const dirtyBillIds = new Set<string>()
const deletedBillIds = new Set<string>()
const dirtyInventoryIds = new Set<string>()
const deletedInventoryIds = new Set<string>()
let settingsDirty = false

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

const safeNum = (v: unknown, fallback = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

// tenant id — unique per shop install; generated lazily after IDB hydration
export function ensureShopId(): string {
  let id = useStore.getState().settings.shopId.trim()
  if (!id) {
    id = generateUuid()
    applyingRemote = true
    try {
      useStore.getState().updateSettings({ shopId: id })
    } finally {
      applyingRemote = false
    }
  }
  return id
}

function sameProduct(a: Product, b: Product): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.barcode === b.barcode &&
    a.price === b.price &&
    a.cost === b.cost &&
    a.unit === b.unit &&
    a.active === b.active
  )
}

function sameInventory(a: InventoryItem, b: InventoryItem): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.sku === b.sku &&
    a.stockPcs === b.stockPcs &&
    a.costPrice === b.costPrice &&
    a.costUnit === b.costUnit &&
    a.salePrice === b.salePrice &&
    a.saleUnit === b.saleUnit &&
    a.lowStockAt === b.lowStockAt &&
    a.notes === b.notes &&
    a.updatedAt === b.updatedAt
  )
}

function remoteIsNewer(remote: InventoryItem, local: InventoryItem): boolean {
  const rt = Date.parse(remote.updatedAt)
  const lt = Date.parse(local.updatedAt)
  if (!Number.isFinite(rt)) return false
  return !Number.isFinite(lt) || rt > lt
}

const productRow = (p: Product, sid: string, now: string) => ({
  id: p.id,
  shop_id: sid,
  name: p.name,
  barcode: p.barcode || null,
  price: safeNum(p.price),
  cost: safeNum(p.cost),
  unit: p.unit,
  active: p.active !== false,
  updated_at: now,
})

const inventoryRow = (i: InventoryItem, sid: string, now: string) => ({
  id: i.id,
  shop_id: sid,
  name: i.name,
  sku: i.sku || null,
  stock_pcs: Math.max(0, Math.round(safeNum(i.stockPcs))),
  cost_price: safeNum(i.costPrice),
  cost_unit: i.costUnit === 'dozen' ? 'dozen' : 'piece',
  sale_price: safeNum(i.salePrice),
  sale_unit: i.saleUnit === 'dozen' ? 'dozen' : 'piece',
  low_stock_at: Math.max(0, Math.round(safeNum(i.lowStockAt))),
  notes: i.notes || null,
  updated_at: i.updatedAt || now,
})

const billRow = (b: Bill, sid: string, now: string) => ({
  id: b.id,
  shop_id: sid,
  no: Math.max(1, Math.floor(safeNum(b.no, 1))),
  date: b.date,
  items: b.items,
  subtotal: safeNum(b.subtotal),
  discount_type: b.discountType,
  discount_value: safeNum(b.discountValue),
  discount_amount: safeNum(b.discountAmount),
  total: safeNum(b.total),
  pay_method: b.payMethod,
  customer: b.customer ?? null,
  updated_at: now,
})

export function isNetworkError(err: unknown): boolean {
  if (!err) return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const obj = err as { name?: string; message?: string }
  const msg = obj.message || (err instanceof Error ? err.message : String(err))
  const lower = msg.toLowerCase()
  const name = obj.name || (err instanceof Error ? err.name : '')
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('aborted') ||
    name === 'AbortError' ||
    name === 'TimeoutError'
  )
}

function formatSupabaseError(err: unknown): string {
  if (!err) return 'Unknown Supabase sync error.'
  const obj = err as { code?: string; message?: string; status?: number }
  const msg = obj.message || (err instanceof Error ? err.message : String(err))
  const lower = msg.toLowerCase()
  if (isNetworkError(err)) {
    return OFFLINE_SYNC_MESSAGE
  }
  if (obj.code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    return `Supabase permission denied (RLS): ${msg}`
  }
  if (obj.code === '42P01' || lower.includes('does not exist')) {
    return 'Supabase tables are missing. Apply supabase/migrations/0001_init.sql to your database.'
  }
  if (obj.status === 401 || obj.code === 'PGRST301' || lower.includes('invalid api key') || lower.includes('jwt')) {
    return 'Supabase rejected the API key. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  }
  return `Cloud sync error: ${msg}`
}

function clearCorePendingQueues() {
  dirtyProductIds.clear()
  deletedProductIds.clear()
  dirtyBillIds.clear()
  deletedBillIds.clear()
  settingsDirty = false
}

function clearPendingQueues() {
  clearCorePendingQueues()
  dirtyInventoryIds.clear()
  deletedInventoryIds.clear()
}

function hasPendingWork(): boolean {
  return (
    dirtyProductIds.size > 0 ||
    deletedProductIds.size > 0 ||
    dirtyBillIds.size > 0 ||
    deletedBillIds.size > 0 ||
    dirtyInventoryIds.size > 0 ||
    deletedInventoryIds.size > 0 ||
    settingsDirty
  )
}

function clearRetryTimer() {
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = undefined
  }
}

function noteSyncSuccess() {
  retryAttempt = 0
  clearRetryTimer()
}

function noteSyncFailure(err: unknown) {
  if (isNetworkError(err)) {
    scheduleNetworkRetry()
  } else {
    // RLS / auth / missing-table errors will not fix themselves — never retry
    // them automatically or let an old network timer fire again.
    retryAttempt = 0
    clearRetryTimer()
  }
}

function scheduleNetworkRetry() {
  if (!sb) return
  if (retryTimer) return // never stack retry timers
  const delay = RETRY_DELAYS_MS[Math.min(retryAttempt, RETRY_DELAYS_MS.length - 1)]
  retryAttempt += 1
  retryTimer = setTimeout(() => {
    retryTimer = undefined
    if (!sb) return
    if (useStore.getState().demoMode) {
      retryAttempt = 0
      return
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      scheduleNetworkRetry()
      return
    }
    void (hasPendingWork() ? flushPending() : syncNow())
  }, delay)
}

function scheduleFlush(delayMs = 800) {
  if (!sb) return
  if (flushTimer) clearTimeout(flushTimer)
  flushTimer = setTimeout(() => {
    flushTimer = undefined
    void flushPending()
  }, delayMs)
}

export async function flushPending(): Promise<boolean> {
  if (!sb) return false
  const state = useStore.getState()
  if (state.demoMode) {
    useStore.getState().setSyncState({ syncStatus: 'paused', syncError: null })
    return true
  }
  if (!hasPendingWork()) return true
  if (syncRunning) {
    pendingFlushAfterRun = true
    return true
  }

  syncRunning = true
  useStore.getState().setSyncState({ syncStatus: 'syncing', syncError: null })

  // Snapshot and clear queues before async work so concurrent edits are queued cleanly
  const prodUpsertIds = [...dirtyProductIds]
  const prodDeleteIds = [...deletedProductIds]
  const billUpsertIds = [...dirtyBillIds]
  const billDeleteIds = [...deletedBillIds]
  const invUpsertIds = [...dirtyInventoryIds]
  const invDeleteIds = [...deletedInventoryIds]
  const pushSettings = settingsDirty

  clearCorePendingQueues()
  dirtyInventoryIds.clear()
  deletedInventoryIds.clear()

  try {
    const sid = ensureShopId()
    const cur = useStore.getState()
    const now = new Date().toISOString()
    const prodById = new Map(cur.products.map((p) => [p.id, p]))
    const billById = new Map(cur.bills.map((b) => [b.id, b]))
    const invById = new Map(cur.inventory.map((i) => [i.id, i]))

    const prodsToUpsert = prodUpsertIds
      .map((id) => prodById.get(id))
      .filter((p): p is Product => Boolean(p))
      .map((p) => productRow(p, sid, now))

    const billsToUpsert = billUpsertIds
      .map((id) => billById.get(id))
      .filter((b): b is Bill => Boolean(b))
      .map((b) => billRow(b, sid, now))

    const invToUpsert = invUpsertIds
      .map((id) => invById.get(id))
      .filter((i): i is InventoryItem => Boolean(i))
      .map((i) => inventoryRow(i, sid, now))

    const ops: PromiseLike<{ error: unknown }>[] = []
    if (prodsToUpsert.length) {
      ops.push(sb.from('products').upsert(prodsToUpsert, { onConflict: 'shop_id,id' }))
    }
    if (prodDeleteIds.length) {
      ops.push(sb.from('products').delete().eq('shop_id', sid).in('id', prodDeleteIds))
    }
    if (billsToUpsert.length) {
      ops.push(sb.from('bills').upsert(billsToUpsert, { onConflict: 'shop_id,id' }))
    }
    if (billDeleteIds.length) {
      ops.push(sb.from('bills').delete().eq('shop_id', sid).in('id', billDeleteIds))
    }
    if (pushSettings) {
      ops.push(
        sb.from('settings').upsert(
          { shop_id: sid, data: cur.settings, updated_at: now },
          { onConflict: 'shop_id' },
        ),
      )
    }

    const results = await Promise.all(ops)
    for (const res of results) {
      if (res.error) throw res.error
    }

    // Inventory is isolated: a missing/erroring table must never block products,
    // bills or settings from syncing.
    let inventoryError: unknown = null
    if (invToUpsert.length || invDeleteIds.length) {
      const invOps: PromiseLike<{ error: unknown }>[] = []
      if (invToUpsert.length) {
        invOps.push(sb.from('inventory_items').upsert(invToUpsert, { onConflict: 'shop_id,id' }))
      }
      if (invDeleteIds.length) {
        invOps.push(sb.from('inventory_items').delete().eq('shop_id', sid).in('id', invDeleteIds))
      }
      try {
        const invResults = await Promise.all(invOps)
        for (const res of invResults) {
          if (res.error) throw res.error
        }
      } catch (err) {
        inventoryError = err
        for (const id of invUpsertIds) if (!deletedInventoryIds.has(id)) dirtyInventoryIds.add(id)
        for (const id of invDeleteIds) if (!dirtyInventoryIds.has(id)) deletedInventoryIds.add(id)
      }
    }

    if (inventoryError) {
      const message = formatSupabaseError(inventoryError)
      console.warn('hisabok inventory sync push failed:', inventoryError)
      useStore.getState().setSyncState({ syncStatus: 'error', syncError: message, lastSyncedAt: now })
      noteSyncFailure(inventoryError)
      return false
    }

    noteSyncSuccess()
    useStore.getState().setSyncState({
      syncStatus: 'synced',
      syncError: null,
      lastSyncedAt: now,
    })
    return true
  } catch (err) {
    // Re-queue failed items so the next retry or reconnect pushes them without data loss
    for (const id of prodUpsertIds) if (!deletedProductIds.has(id)) dirtyProductIds.add(id)
    for (const id of prodDeleteIds) if (!dirtyProductIds.has(id)) deletedProductIds.add(id)
    for (const id of billUpsertIds) if (!deletedBillIds.has(id)) dirtyBillIds.add(id)
    for (const id of billDeleteIds) if (!dirtyBillIds.has(id)) deletedBillIds.add(id)
    for (const id of invUpsertIds) if (!deletedInventoryIds.has(id)) dirtyInventoryIds.add(id)
    for (const id of invDeleteIds) if (!dirtyInventoryIds.has(id)) deletedInventoryIds.add(id)
    if (pushSettings) settingsDirty = true

    const message = formatSupabaseError(err)
    console.warn('hisabok sync push failed:', err)
    useStore.getState().setSyncState({ syncStatus: 'error', syncError: message })
    noteSyncFailure(err)
    return false
  } finally {
    syncRunning = false
    if (pendingFlushAfterRun) {
      pendingFlushAfterRun = false
      scheduleFlush(200)
    }
  }
}

function mapRemoteProduct(r: Record<string, unknown>): Product {
  return {
    id: String(r.id),
    name: String(r.name ?? ''),
    barcode: r.barcode ? String(r.barcode) : '',
    price: safeNum(r.price),
    cost: safeNum(r.cost),
    unit: (r.unit as Product['unit']) || 'piece',
    active: r.active !== false,
  }
}

function mapRemoteBill(r: Record<string, unknown>): Bill {
  return {
    id: String(r.id),
    no: Math.max(1, Math.floor(safeNum(r.no, 1))),
    date: String(r.date),
    items: Array.isArray(r.items) ? (r.items as Bill['items']) : [],
    subtotal: safeNum(r.subtotal),
    discountType: (r.discount_type as Bill['discountType']) || 'none',
    discountValue: safeNum(r.discount_value),
    discountAmount: safeNum(r.discount_amount),
    total: safeNum(r.total),
    payMethod: (r.pay_method as Bill['payMethod']) || 'cash',
    customer: r.customer ? String(r.customer) : undefined,
  }
}

function mapRemoteInventory(r: Record<string, unknown>): InventoryItem {
  return {
    id: String(r.id),
    name: String(r.name ?? ''),
    sku: r.sku ? String(r.sku) : '',
    stockPcs: Math.max(0, Math.round(safeNum(r.stock_pcs))),
    costPrice: Math.max(0, safeNum(r.cost_price)),
    costUnit: r.cost_unit === 'dozen' ? 'dozen' : 'piece',
    salePrice: Math.max(0, safeNum(r.sale_price)),
    saleUnit: r.sale_unit === 'dozen' ? 'dozen' : 'piece',
    lowStockAt: Math.max(0, Math.round(safeNum(r.low_stock_at))),
    notes: r.notes ? String(r.notes) : '',
    updatedAt: r.updated_at ? String(r.updated_at) : new Date(0).toISOString(),
  }
}

export async function syncNow(): Promise<{ ok: boolean; error?: string }> {
  if (!sb) {
    if (supabaseConfigError) {
      useStore.getState().setSyncState({ syncStatus: 'error', syncError: supabaseConfigError })
      return { ok: false, error: supabaseConfigError }
    }
    useStore.getState().setSyncState({ syncStatus: 'disabled', syncError: null })
    return { ok: false, error: 'Supabase is not configured.' }
  }

  if (useStore.getState().demoMode) {
    useStore.getState().setSyncState({ syncStatus: 'paused', syncError: null })
    return { ok: true }
  }

  if (syncRunning) return { ok: true }
  syncRunning = true
  useStore.getState().setSyncState({ syncStatus: 'syncing', syncError: null })

  try {
    const sid = ensureShopId()
    const [prodRes, billRes, setRes, invRes] = await Promise.all([
      sb.from('products').select('*').eq('shop_id', sid),
      sb.from('bills').select('*').eq('shop_id', sid).order('no', { ascending: false }).limit(2000),
      sb.from('settings').select('data').eq('shop_id', sid).maybeSingle(),
      sb.from('inventory_items').select('*').eq('shop_id', sid),
    ])
    if (prodRes.error) throw prodRes.error
    if (billRes.error) throw billRes.error
    if (setRes.error) throw setRes.error

    const inventoryPullError: unknown = invRes.error ?? null
    const remoteInventory = inventoryPullError
      ? []
      : (invRes.data ?? []).map((r) => mapRemoteInventory(r as Record<string, unknown>))
    const remoteProds = (prodRes.data ?? []).map((r) => mapRemoteProduct(r as Record<string, unknown>))
    const remoteBills = (billRes.data ?? []).map((r) => mapRemoteBill(r as Record<string, unknown>))
    const remoteSettings = (setRes.data?.data as Partial<Settings> | undefined) ?? undefined

    const s = useStore.getState()
    const remoteProdById = new Map(remoteProds.map((p) => [p.id, p]))
    const localProdIds = new Set(s.products.map((p) => p.id))

    // Merge remote products: add remote-only (unless locally deleted) and adopt remote
    // edits for items that aren't locally dirty.
    let prodsChanged = false
    const mergedProds: Product[] = s.products.map((local) => {
      const remote = remoteProdById.get(local.id)
      if (remote && !dirtyProductIds.has(local.id) && !sameProduct(local, remote)) {
        prodsChanged = true
        return remote
      }
      return local
    })
    for (const rp of remoteProds) {
      if (!localProdIds.has(rp.id) && !deletedProductIds.has(rp.id)) {
        mergedProds.push(rp)
        prodsChanged = true
      }
    }

    const localBillIds = new Set(s.bills.map((b) => b.id))
    const remoteOnlyBills = remoteBills.filter((rb) => !localBillIds.has(rb.id) && !deletedBillIds.has(rb.id))

    // Merge remote inventory: remote-only items are added (unless locally deleted),
    // and the newer updated_at wins for items that are not locally dirty.
    const remoteInvById = new Map(remoteInventory.map((i) => [i.id, i]))
    const localInvIds = new Set(s.inventory.map((i) => i.id))
    let invChanged = false
    const mergedInv: InventoryItem[] = s.inventory.map((local) => {
      const remote = remoteInvById.get(local.id)
      if (remote && !dirtyInventoryIds.has(local.id) && remoteIsNewer(remote, local)) {
        invChanged = true
        return remote
      }
      return local
    })
    for (const ri of remoteInventory) {
      if (!localInvIds.has(ri.id) && !deletedInventoryIds.has(ri.id)) {
        mergedInv.push(ri)
        invChanged = true
      }
    }

    let mergedSettings: Settings | null = null
    if (remoteSettings && !settingsDirty) {
      const cur = s.settings
      const next: Settings = { ...cur }
      let changed = false
      for (const k of Object.keys(cur) as (keyof Settings)[]) {
        if (k === 'shopId') continue
        const rv = remoteSettings[k]
        const lv = cur[k]
        const empty = lv === '' || lv === undefined || (k === 'shopName' && lv === 'My Shop')
        if (empty && rv !== undefined && rv !== '') {
          ;(next as unknown as Record<string, unknown>)[k] = rv
          changed = true
        }
      }
      if (changed) mergedSettings = next
    }

    if (prodsChanged || invChanged || remoteOnlyBills.length > 0 || mergedSettings) {
      applyingRemote = true
      try {
        const patch: Partial<ReturnType<typeof useStore.getState>> = {}
        if (prodsChanged) patch.products = mergedProds
        if (invChanged) patch.inventory = mergedInv
        if (remoteOnlyBills.length > 0) {
          const allBills = [...s.bills, ...remoteOnlyBills].sort((a, b) => b.no - a.no)
          const maxNo = allBills.reduce((m, b) => Math.max(m, b.no), 0)
          patch.bills = allBills
          patch.billSeq = Math.max(s.billSeq, maxNo + 1)
        }
        if (mergedSettings) patch.settings = mergedSettings
        useStore.setState(patch)
      } finally {
        applyingRemote = false
      }
    }

    // Push local-only + pending dirty changes and deletes up to Supabase
    const afterMerge = useStore.getState()
    const now = new Date().toISOString()
    const remoteBillIds = new Set(remoteBills.map((b) => b.id))

    const prodIdsToPush = new Set<string>(dirtyProductIds)
    for (const p of afterMerge.products) {
      if (!remoteProdById.has(p.id)) prodIdsToPush.add(p.id)
    }
    const billIdsToPush = new Set<string>(dirtyBillIds)
    for (const b of afterMerge.bills) {
      if (!remoteBillIds.has(b.id)) billIdsToPush.add(b.id)
    }
    const remoteInvIds = new Set(remoteInventory.map((i) => i.id))
    const invIdsToPush = new Set<string>(dirtyInventoryIds)
    if (!inventoryPullError) {
      for (const i of afterMerge.inventory) {
        if (!remoteInvIds.has(i.id)) invIdsToPush.add(i.id)
      }
    }

    const prodsToPush = afterMerge.products
      .filter((p) => prodIdsToPush.has(p.id))
      .map((p) => productRow(p, sid, now))
    const billsToPush = afterMerge.bills
      .filter((b) => billIdsToPush.has(b.id))
      .map((b) => billRow(b, sid, now))
    const invToPush = inventoryPullError
      ? []
      : afterMerge.inventory.filter((i) => invIdsToPush.has(i.id)).map((i) => inventoryRow(i, sid, now))
    const prodDeletes = [...deletedProductIds]
    const billDeletes = [...deletedBillIds]
    const invDeletes = inventoryPullError ? [] : [...deletedInventoryIds]
    const shouldPushSettings = settingsDirty || !setRes.data

    const ops: PromiseLike<{ error: unknown }>[] = []
    if (prodsToPush.length) {
      ops.push(sb.from('products').upsert(prodsToPush, { onConflict: 'shop_id,id' }))
    }
    if (prodDeletes.length) {
      ops.push(sb.from('products').delete().eq('shop_id', sid).in('id', prodDeletes))
    }
    if (billsToPush.length) {
      ops.push(sb.from('bills').upsert(billsToPush, { onConflict: 'shop_id,id' }))
    }
    if (billDeletes.length) {
      ops.push(sb.from('bills').delete().eq('shop_id', sid).in('id', billDeletes))
    }
    if (shouldPushSettings) {
      ops.push(
        sb.from('settings').upsert(
          { shop_id: sid, data: afterMerge.settings, updated_at: now },
          { onConflict: 'shop_id' },
        ),
      )
    }

    const pushResults = await Promise.all(ops)
    for (const res of pushResults) {
      if (res.error) throw res.error
    }

    // Inventory push is isolated so a missing/erroring table cannot block the
    // products/bills/settings push above.
    let inventoryError: unknown = inventoryPullError
    if (!inventoryPullError && (invToPush.length || invDeletes.length)) {
      const invOps: PromiseLike<{ error: unknown }>[] = []
      if (invToPush.length) {
        invOps.push(sb.from('inventory_items').upsert(invToPush, { onConflict: 'shop_id,id' }))
      }
      if (invDeletes.length) {
        invOps.push(sb.from('inventory_items').delete().eq('shop_id', sid).in('id', invDeletes))
      }
      try {
        const invResults = await Promise.all(invOps)
        for (const res of invResults) {
          if (res.error) throw res.error
        }
      } catch (err) {
        inventoryError = err
      }
    }

    clearCorePendingQueues()
    if (!inventoryError) {
      dirtyInventoryIds.clear()
      deletedInventoryIds.clear()
    }

    const inventoryMessage = inventoryError ? formatSupabaseError(inventoryError) : null
    if (inventoryMessage) {
      console.warn('hisabok inventory sync failed:', inventoryError)
      useStore.getState().setSyncState({ syncStatus: 'error', syncError: inventoryMessage, lastSyncedAt: now })
      noteSyncFailure(inventoryError)
      return { ok: false, error: inventoryMessage }
    }

    noteSyncSuccess()
    useStore.getState().setSyncState({
      syncStatus: 'synced',
      syncError: null,
      lastSyncedAt: now,
    })
    return { ok: true }
  } catch (err) {
    const message = formatSupabaseError(err)
    console.warn('hisabok sync failed:', err)
    useStore.getState().setSyncState({ syncStatus: 'error', syncError: message })
    noteSyncFailure(err)
    return { ok: false, error: message }
  } finally {
    syncRunning = false
    if (pendingFlushAfterRun) {
      pendingFlushAfterRun = false
      scheduleFlush(200)
    }
  }
}

export async function switchShopId(rawId: string): Promise<{ ok: boolean; error?: string }> {
  const nextId = rawId.trim()
  if (!nextId) return { ok: false, error: 'Enter a valid Shop ID.' }
  if (!sb) {
    useStore.getState().updateSettings({ shopId: nextId })
    return { ok: true }
  }

  useStore.getState().setSyncState({ syncStatus: 'syncing', syncError: null })
  try {
    const [prodRes, billRes, setRes, invRes] = await Promise.all([
      sb.from('products').select('*').eq('shop_id', nextId),
      sb.from('bills').select('*').eq('shop_id', nextId).order('no', { ascending: false }).limit(2000),
      sb.from('settings').select('data').eq('shop_id', nextId).maybeSingle(),
      sb.from('inventory_items').select('*').eq('shop_id', nextId),
    ])
    if (prodRes.error) throw prodRes.error
    if (billRes.error) throw billRes.error
    if (setRes.error) throw setRes.error

    // Inventory load is isolated: a missing/erroring table must not block
    // switching to the new shop's products/bills/settings.
    const inventoryError: unknown = invRes.error ?? null
    const remoteInventory = inventoryError
      ? []
      : (invRes.data ?? []).map((r) => mapRemoteInventory(r as Record<string, unknown>))
    const remoteProds = (prodRes.data ?? []).map((r) => mapRemoteProduct(r as Record<string, unknown>))
    const remoteBills = (billRes.data ?? []).map((r) => mapRemoteBill(r as Record<string, unknown>))
    const remoteSettings = (setRes.data?.data as Partial<Settings> | undefined) ?? undefined
    const maxNo = remoteBills.reduce((m, b) => Math.max(m, b.no), 0)

    clearPendingQueues()
    applyingRemote = true
    try {
      const curSettings = useStore.getState().settings
      useStore.setState({
        products: remoteProds,
        inventory: remoteInventory,
        bills: remoteBills,
        cart: [],
        billSeq: maxNo + 1,
        demoMode: false,
        preDemo: null,
        settings: {
          ...defaultSettings,
          language: curSettings.language,
          ...(remoteSettings ?? {}),
          shopId: nextId,
        },
      })
    } finally {
      applyingRemote = false
    }

    useStore.getState().setSyncState({
      syncStatus: inventoryError ? 'error' : 'synced',
      syncError: inventoryError ? formatSupabaseError(inventoryError) : null,
      lastSyncedAt: new Date().toISOString(),
    })
    return { ok: true }
  } catch (err) {
    const message = formatSupabaseError(err)
    useStore.getState().setSyncState({ syncStatus: 'error', syncError: message })
    return { ok: false, error: message }
  }
}

export async function resetShopData(): Promise<{ ok: boolean; error?: string }> {
  const sid = useStore.getState().settings.shopId
  const wasDemo = useStore.getState().demoMode
  const remoteRes = wasDemo ? { ok: true } : await clearRemoteShopData(sid)
  applyingRemote = true
  try {
    useStore.getState().resetAll()
  } finally {
    applyingRemote = false
  }
  clearPendingQueues()
  return remoteRes
}

export async function clearRemoteShopData(targetShopId?: string): Promise<{ ok: boolean; error?: string }> {
  clearPendingQueues()
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = undefined
  }
  if (!sb) return { ok: true }
  const sid = (targetShopId ?? useStore.getState().settings.shopId).trim()
  if (!sid) return { ok: true }

  try {
    const results = await Promise.all([
      sb.from('products').delete().eq('shop_id', sid),
      sb.from('bills').delete().eq('shop_id', sid),
      sb.from('settings').delete().eq('shop_id', sid),
    ])
    for (const res of results) {
      if (res.error) throw res.error
    }

    // Inventory wipe is isolated: core shop data is still cleared even if the
    // inventory table is missing or errors.
    let inventoryError: unknown = null
    try {
      const invRes = await sb.from('inventory_items').delete().eq('shop_id', sid)
      if (invRes.error) throw invRes.error
    } catch (err) {
      inventoryError = err
    }

    if (inventoryError) {
      const message = formatSupabaseError(inventoryError)
      console.warn('hisabok inventory wipe failed:', inventoryError)
      useStore.getState().setSyncState({ syncStatus: 'error', syncError: message })
      return { ok: false, error: message }
    }

    return { ok: true }
  } catch (err) {
    const message = formatSupabaseError(err)
    useStore.getState().setSyncState({ syncStatus: 'error', syncError: message })
    return { ok: false, error: message }
  }
}

function startAfterHydration() {
  if (started) return
  started = true

  if (supabaseConfigError) {
    useStore.getState().setSyncState({ syncStatus: 'error', syncError: supabaseConfigError })
    return
  }
  if (!sb) {
    useStore.getState().setSyncState({ syncStatus: 'disabled', syncError: null })
    return
  }

  // Track incremental changes cleanly after hydration has settled
  useStore.subscribe((state, prev) => {
    if (applyingRemote) return

    // Entering or staying in demo mode: never push demo records to Supabase
    if (state.demoMode) {
      if (!prev.demoMode) {
        if (flushTimer) {
          clearTimeout(flushTimer)
          flushTimer = undefined
        }
        clearPendingQueues()
        useStore.getState().setSyncState({ syncStatus: 'paused', syncError: null })
      }
      return
    }

    // Exiting demo mode: discard demo diffs and sync real shop cleanly
    if (prev.demoMode && !state.demoMode) {
      clearPendingQueues()
      void syncNow()
      return
    }

    let touched = false

    if (state.products !== prev.products) {
      const prevMap = new Map(prev.products.map((p) => [p.id, p]))
      const currIds = new Set<string>()
      for (const p of state.products) {
        currIds.add(p.id)
        const old = prevMap.get(p.id)
        if (!old || !sameProduct(p, old)) {
          dirtyProductIds.add(p.id)
          deletedProductIds.delete(p.id)
          touched = true
        }
      }
      for (const old of prev.products) {
        if (!currIds.has(old.id)) {
          deletedProductIds.add(old.id)
          dirtyProductIds.delete(old.id)
          touched = true
        }
      }
    }

    if (state.inventory !== prev.inventory) {
      const prevMap = new Map(prev.inventory.map((i) => [i.id, i]))
      const currIds = new Set<string>()
      for (const i of state.inventory) {
        currIds.add(i.id)
        const old = prevMap.get(i.id)
        if (!old || !sameInventory(i, old)) {
          dirtyInventoryIds.add(i.id)
          deletedInventoryIds.delete(i.id)
          touched = true
        }
      }
      for (const old of prev.inventory) {
        if (!currIds.has(old.id)) {
          deletedInventoryIds.add(old.id)
          dirtyInventoryIds.delete(old.id)
          touched = true
        }
      }
    }

    if (state.bills !== prev.bills) {
      const prevIds = new Set(prev.bills.map((b) => b.id))
      const currIds = new Set<string>()
      for (const b of state.bills) {
        currIds.add(b.id)
        if (!prevIds.has(b.id)) {
          dirtyBillIds.add(b.id)
          deletedBillIds.delete(b.id)
          touched = true
        }
      }
      for (const old of prev.bills) {
        if (!currIds.has(old.id)) {
          deletedBillIds.add(old.id)
          dirtyBillIds.delete(old.id)
          touched = true
        }
      }
    }

    if (state.settings !== prev.settings) {
      settingsDirty = true
      touched = true
    }

    if (touched) scheduleFlush(800)
  })

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      if (!useStore.getState().demoMode) {
        void (hasPendingWork() ? flushPending() : syncNow())
      }
    })
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return
      if (useStore.getState().demoMode) return
      const st = useStore.getState()
      const lastNetworkError = st.syncStatus === 'error' && st.syncError === OFFLINE_SYNC_MESSAGE
      if (!lastNetworkError && !hasPendingWork()) return
      void (hasPendingWork() ? flushPending() : syncNow())
    })
  }

  if (useStore.getState().demoMode) {
    useStore.getState().setSyncState({ syncStatus: 'paused', syncError: null })
  } else {
    void syncNow()
  }
}

export function initSync() {
  if (initialized) return
  initialized = true

  if (useStore.persist.hasHydrated()) {
    startAfterHydration()
  } else {
    const unsub = useStore.persist.onFinishHydration(() => {
      unsub()
      startAfterHydration()
    })
  }
}
