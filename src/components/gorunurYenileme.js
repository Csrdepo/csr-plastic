export function gorunurYenileme(load, ms, ortam = globalThis) {
  let active = true, busy = false
  const doc = ortam.document, win = ortam.window || ortam
  async function run() {
    if (!active || busy || doc?.hidden || ortam.navigator?.onLine === false) return
    busy = true
    try { await load() } finally { busy = false }
  }
  const tick = () => { void run().catch(() => {}) } // caller owns visible error handling
  tick()
  const timer = ortam.setInterval(tick, ms)
  doc?.addEventListener('visibilitychange', tick)
  win.addEventListener('focus', tick)
  win.addEventListener('online', tick)
  return () => {
    active = false
    ortam.clearInterval(timer)
    doc?.removeEventListener('visibilitychange', tick)
    win.removeEventListener('focus', tick)
    win.removeEventListener('online', tick)
  }
}
