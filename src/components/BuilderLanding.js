"use client"

import { useEffect } from "react"
import { captureLanding } from "../lib/builderAnalytics"

export default function BuilderLanding() {
  useEffect(() => {
    if (!location.pathname.startsWith("/os")) {
      try { captureLanding() } catch { /* Storage may be disabled. */ }
    }
  }, [])
  return null
}
