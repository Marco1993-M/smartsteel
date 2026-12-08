"use client"

import { useEffect } from "react"

export function useVisiblePolling(refresh, intervalMs, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined

    const controller = new AbortController()
    let timer
    let lastRefresh = -Infinity
    let refreshing = false

    function schedule() {
      window.clearTimeout(timer)
      if (controller.signal.aborted || document.visibilityState !== "visible" || refreshing) return
      timer = window.setTimeout(run, Math.max(0, intervalMs - (performance.now() - lastRefresh)))
    }

    async function run() {
      if (controller.signal.aborted || document.visibilityState !== "visible" || refreshing) return
      lastRefresh = performance.now()
      refreshing = true
      try {
        await refresh(controller.signal)
      } finally {
        refreshing = false
        schedule()
      }
    }

    schedule()
    document.addEventListener("visibilitychange", schedule)
    window.addEventListener("focus", schedule)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", schedule)
      window.removeEventListener("focus", schedule)
    }
  }, [refresh, intervalMs, enabled])
}
