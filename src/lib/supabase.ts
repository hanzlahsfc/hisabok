import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || ''
const rawKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  ''

let client: SupabaseClient | null = null
let configError: string | null = null

const ATTEMPT_TIMEOUT_MS = 20_000
const RETRY_DELAYS_MS = [600, 1800, 4500]
const RETRYABLE_STATUSES = new Set([408, 429, 502, 503, 504])

function isNetworkTypeError(err: unknown): boolean {
  if (!(err instanceof Error)) return false
  const lower = err.message.toLowerCase()
  return (
    lower.includes('failed to fetch') ||
    lower.includes('load failed') ||
    lower.includes('networkerror')
  )
}

function backoffDelay(attempt: number): number {
  const base = RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]
  // Jitter between 80% and 120% of the base delay so retries don't cluster.
  return Math.round(base * (0.8 + Math.random() * 0.4))
}

function sleep(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The operation was aborted.', 'AbortError'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('The operation was aborted.', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

// Resilient fetch for flaky mobile networks: per-attempt timeout, retry with
// exponential backoff + jitter, and fail-fast when the browser is offline.
export async function resilientFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const requestSignal = input instanceof Request ? input.signal : undefined
  const callerSignal = init?.signal ?? requestSignal

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new TypeError('Failed to fetch')
  }

  for (let attempt = 0; ; attempt++) {
    if (callerSignal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError')
    }

    const controller = new AbortController()
    let timedOut = false
    const onCallerAbort = () => controller.abort()
    callerSignal?.addEventListener('abort', onCallerAbort, { once: true })
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, ATTEMPT_TIMEOUT_MS)

    try {
      const response = await fetch(input, { ...init, signal: controller.signal })
      if (RETRYABLE_STATUSES.has(response.status) && attempt < RETRY_DELAYS_MS.length) {
        throw Object.assign(new Error(`Retryable HTTP ${response.status}`), {
          retryableStatus: response.status,
        })
      }
      return response
    } catch (err) {
      // A caller-initiated abort is never retried.
      if (callerSignal?.aborted) throw err

      const retryable =
        timedOut ||
        isNetworkTypeError(err) ||
        (typeof err === 'object' && err !== null && 'retryableStatus' in err)

      if (!retryable || attempt >= RETRY_DELAYS_MS.length) {
        if (timedOut) throw new DOMException('The request timed out.', 'TimeoutError')
        throw err
      }

      await sleep(backoffDelay(attempt), callerSignal)
    } finally {
      clearTimeout(timer)
      callerSignal?.removeEventListener('abort', onCallerAbort)
    }
  }
}

if (rawUrl || rawKey) {
  if (!rawUrl || !rawKey) {
    configError =
      'Incomplete Supabase configuration: both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set.'
  } else {
    try {
      const parsed = new URL(rawUrl)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        configError = 'Invalid VITE_SUPABASE_URL: must start with https:// or http://.'
      } else {
        client = createClient(rawUrl, rawKey, { global: { fetch: resilientFetch } })
      }
    } catch {
      configError = 'Invalid VITE_SUPABASE_URL: please check your environment configuration.'
    }
  }
}

export const sb: SupabaseClient | null = client
export const syncEnabled = !!client
export const supabaseConfigError: string | null = configError
