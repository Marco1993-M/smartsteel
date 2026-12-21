const SESSION_KEY = "smartsteel.builder-analytics.session-v1"
const JOURNEY_PREFIX = "smartsteel.builder-analytics.journey-v1"
const ENTRY_PREFIX = "smartsteel.builder-analytics.entry-v1"
const JOURNEY_TTL_MS = 4 * 60 * 60 * 1000

export const BUILDER_TYPES = {
  warehouse: "warehouse",
  solarCarport: "solar_carport",
  groundMount: "ground_mount",
}

export const BUILDER_FUNNEL_EVENTS = {
  entryClicked: "builder_entry_clicked",
  viewed: "builder_viewed",
  quoteClicked: "quote_clicked",
  configurationStarted: "configuration_started",
  pricingDisplayed: "pricing_displayed",
  leadFormViewed: "lead_form_viewed",
  formStarted: "lead_form_started",
  validationBlocked: "lead_validation_blocked",
  submitStarted: "lead_submit_started",
  submitSucceeded: "lead_submit_succeeded",
  submitFailed: "lead_submit_failed",
  whatsappOpened: "whatsapp_opened",
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

function readJson(storage, key) {
  try { return JSON.parse(storage.getItem(key) || "null") }
  catch { return null }
}

function getSessionId() {
  const existing = window.localStorage.getItem(SESSION_KEY)
  if (existing) return existing
  const id = createId()
  window.localStorage.setItem(SESSION_KEY, id)
  return id
}

function getJourney(builder) {
  const key = `${JOURNEY_PREFIX}.${builder}`
  const current = readJson(window.sessionStorage, key)
  if (current?.id && Date.now() - Number(current.startedAt || 0) < JOURNEY_TTL_MS) return current
  const journey = { id: createId(), startedAt: Date.now() }
  window.sessionStorage.setItem(key, JSON.stringify(journey))
  return journey
}

function getDeviceCategory() {
  if (window.matchMedia("(max-width: 767px)").matches) return "mobile"
  if (window.matchMedia("(max-width: 1023px)").matches) return "tablet"
  return "desktop"
}

function cleanProperties(properties) {
  return Object.fromEntries(Object.entries(properties || {}).filter(([, value]) =>
    value !== undefined && value !== null && ["string", "number", "boolean"].includes(typeof value)
  ))
}

export function trackBuilderFunnelEvent(builder, eventName, properties = {}, options = {}) {
  try { sendEvent(builder, eventName, properties, options) } catch { /* Storage restrictions must not block quotes. */ }
}

function sendEvent(builder, eventName, properties, options) {
  if (typeof window === "undefined" || !builder || !eventName) return

  const journey = getJourney(builder)
  const onceKey = `${JOURNEY_PREFIX}.sent.${journey.id}.${eventName}`
  const eventWasRecorded = Boolean(window.sessionStorage.getItem(onceKey))
  const edit = eventName === "configuration_started" && properties.first_field && properties.first_field !== "accepted_default"
  const suffix = options.dedupeKey || (edit ? "explicit-edit" : "")
  const dedupeKey = suffix ? `${onceKey}.${suffix}` : onceKey
  if (options.once !== false && window.sessionStorage.getItem(dedupeKey)) return

  const saved = readJson(window.sessionStorage, `${ENTRY_PREFIX}.${builder}`)
  const entry = saved?.journeyId === journey.id ? saved : null
  let referrerPath = ""
  try {
    const referrer = new URL(document.referrer)
    if (referrer.origin === window.location.origin) referrerPath = referrer.pathname
  } catch {}
  const sourcePage = window.location.pathname
  const payload = {
    eventId: createId(),
    sessionId: getSessionId(),
    journeyId: journey.id,
    builder,
    eventName,
    sourcePage,
    entryPage: entry?.sourcePage || referrerPath || sourcePage,
    configurationId: options.configurationId || null,
    deviceCategory: getDeviceCategory(),
    properties: cleanProperties(eventName === "builder_viewed" ? {
      ...properties, ...captureLanding(), automated: navigator.webdriver === true,
      price_visibility_tracking: typeof IntersectionObserver !== "undefined",
      internal: localStorage.getItem("smartsteel.analytics.internal") === "1",
      tracked_click: Boolean(entry),
      placement: new URLSearchParams(location.search).get("sourcePlacement")?.match(/^[\w-]{1,60}$/)?.[0],
    } : properties),
  }

  if (typeof window.gtag === "function" && (!suffix || !eventWasRecorded)) {
    window.gtag("event", eventName, {
      builder_type: builder,
      builder_journey_id: journey.id,
      source_page: sourcePage,
      entry_page: payload.entryPage,
      ...payload.properties,
    })
  }

  window.sessionStorage.setItem(onceKey, "1")
  if (dedupeKey !== onceKey) window.sessionStorage.setItem(dedupeKey, "1")
  fetch("/api/analytics/builder-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {})
}

export function trackBuilderEntry(builder, linkText = "") {
  if (typeof window === "undefined" || !builder) return
  try { recordEntry(builder, linkText) } catch { /* Allow navigation without storage. */ }
}

function recordEntry(builder, linkText) {
  window.sessionStorage.removeItem(`${JOURNEY_PREFIX}.${builder}`)
  window.sessionStorage.setItem(`${ENTRY_PREFIX}.${builder}`, JSON.stringify({
    journeyId: getJourney(builder).id,
    sourcePage: window.location.pathname,
    recordedAt: Date.now(),
  }))
  trackBuilderFunnelEvent(builder, BUILDER_FUNNEL_EVENTS.entryClicked, { link_text: linkText }, { once: false })
}

export function captureLanding() {
  const key = "smartsteel.analytics.landing"
  const prior = readJson(sessionStorage, key)
  const params = new URLSearchParams(location.search)
  const ref = document.referrer ? new URL(document.referrer) : null
  const external = ref && ref.origin !== location.origin ? ref.hostname : ""
  const source = params.get("utm_source")?.toLowerCase() || ""
  const paid = /^(cpc|ppc|paid|paid_search)$/i.test(params.get("utm_medium"))
  if (prior && Date.now() - prior.time < JOURNEY_TTL_MS && !params.has("gclid") && !source) return prior.data
  const channel = params.has("gclid") || (paid && source === "google") ? "Google Ads"
    : /^(facebook|fb|instagram|meta)$/.test(source) || /(^|\.)(facebook|instagram)\.com$/.test(external) ? "Meta"
    : source ? "Campaign"
    : /(^|\.)google\.(com|co\.za|[a-z]{2})$/.test(external) ? "Google referral"
    : external ? "External referral" : "Direct / unknown"
  const data = { channel, referrer_host: external, landing: location.pathname,
    campaign: params.get("utm_campaign")?.match(/^[\w-]{1,60}$/)?.[0] }
  sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), data }))
  return data
}
