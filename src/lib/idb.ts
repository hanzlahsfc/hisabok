// IndexedDB-backed storage for zustand persist — localStorage's ~5MB cap
// is too small for years of bills + embedded QR images across many shops.

const DB_NAME = 'hisabok'
const STORE = 'kv'
const LS_KEY = 'hisabok-store' // legacy localStorage key to migrate from

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(key)
    req.onsuccess = () => resolve(req.result ?? null)
    req.onerror = () => reject(req.error)
  })
}

async function idbSet(key: string, value: string) {
  const db = await openDb()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function idbDel(key: string) {
  const db = await openDb()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export const idbStorage = {
  async getItem(name: string): Promise<string | null> {
    let v = await idbGet(name)
    if (v == null) {
      // one-time migration from localStorage
      const legacy = localStorage.getItem(LS_KEY)
      if (legacy) {
        await idbSet(name, legacy)
        localStorage.removeItem(LS_KEY)
        v = legacy
      }
    }
    return v
  },
  async setItem(name: string, value: string) {
    await idbSet(name, value)
  },
  async removeItem(name: string) {
    await idbDel(name)
  },
}
