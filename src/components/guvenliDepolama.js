// Local cache failures must never change the outcome of a server mutation.
export function jsonOku(storage, key, fallback = null) {
  try { const raw = storage.getItem(key); return raw === null ? fallback : JSON.parse(raw) }
  catch { return fallback }
}
export function jsonYaz(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); return true }
  catch { return false }
}
export function tarayiciDeposu() {
  try { return globalThis.localStorage } catch { return null }
}
