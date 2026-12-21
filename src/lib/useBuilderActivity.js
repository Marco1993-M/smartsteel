import { useEffect } from "react"
import { trackBuilderFunnelEvent } from "./builderAnalytics"

export function useBuilderActivity(builder, selector, ready = true, priceReady = builder === "ground_mount") {
  useEffect(() => {
    const root = ready && document.querySelector(selector)
    if (!root || !window.IntersectionObserver) return
    let visible = false
    let interaction = 0
    let active = 0
    let engaged = false
    const signal = () => {
      if (visible && !document.hidden) trackBuilderFunnelEvent(builder, "builder_visible")
      else interaction = 0
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      signal()
    })
    observer.observe(root)
    const priceObserver = new IntersectionObserver(entries => {
      if (!document.hidden && entries.some(entry => entry.intersectionRatio >= 0.5)) {
        trackBuilderFunnelEvent(builder, "pricing_displayed", { measurement: "visible" }, { dedupeKey: "visible-price" })
      }
    }, { threshold: 0.5 })
    if (builder !== "warehouse" && priceReady) {
      document.querySelectorAll("[data-solar-price]").forEach(node => priceObserver.observe(node))
    }
    const touch = event => {
      if (event.isTrusted && visible && !document.hidden) interaction = Date.now()
    }
    const actions = ["pointerdown", "keydown", "wheel", "touchmove"]
    actions.forEach(name => root.addEventListener(name, touch, { passive: true }))
    document.addEventListener("visibilitychange", signal)
    const timer = setInterval(() => {
      if (!engaged && visible && !document.hidden && Date.now() - interaction < 15000 && ++active >= 10) {
        engaged = true
        trackBuilderFunnelEvent(builder, "builder_engaged")
      }
    }, 1000)
    return () => {
      clearInterval(timer)
      observer.disconnect()
      priceObserver.disconnect()
      actions.forEach(name => root.removeEventListener(name, touch))
      document.removeEventListener("visibilitychange", signal)
    }
  }, [builder, selector, ready, priceReady])
}
