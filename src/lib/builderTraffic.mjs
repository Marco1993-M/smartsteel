export function builderTraffic(events, labels) {
  const views = new Map()
  const signals = new Map()
  for (const event of events) {
    const id = event.journey_id
    if (!signals.has(id)) signals.set(id, new Set())
    const names = signals.get(id)
    names.add(event.event_name)
    if (event.event_name === "builder_viewed" && !views.has(id)) views.set(id, event)
    if (event.event_name === "pricing_displayed" && event.properties?.measurement === "visible") names.add("seen")
    if (event.event_name === "configuration_started" && event.properties?.first_field &&
        event.properties.first_field !== "accepted_default") names.add("edit")
  }
  const rows = new Map()
  function add(group, builder, label, names, engaged) {
    const key = JSON.stringify([group, builder, label])
    if (!rows.has(key)) rows.set(key, { group, builder, label, views: 0, visible: 0, active: 0, engaged: 0, edits: 0, price: 0, clicks: 0, forms: 0, leads: 0 })
    const row = rows.get(key)
    row.views++
    row.visible += names.has("builder_visible")
    row.active += names.has("builder_engaged")
    row.engaged += engaged
    row.edits += names.has("edit")
    row.price += names.has("seen")
    row.clicks += names.has("quote_clicked")
    row.forms += names.has("lead_form_viewed")
    row.leads += names.has("lead_submit_succeeded")
    row.rate = Math.round(row.leads * 1000 / row.views) / 10
  }
  for (const [id, view] of views) {
    const p = view.properties || {}
    const names = signals.get(id)
    const engaged = ["builder_engaged", "edit", "quote_clicked", "lead_form_started"].some(name => names.has(name))
    const builder = labels[view.builder]
    const record = (group, label) => add(group, builder, label, names, engaged)
    for (const name of ["All builders", builder]) {
      add("Audience", name, "Raw", names, engaged)
      if (p.quality === "eligible") {
        add("Audience", name, "Qualified", names, engaged)
        if (engaged) add("Audience", name, "Engaged", names, engaged)
      }
    }
    const hour = new Date(Date.parse(view.occurred_at) + 7200000).toISOString().slice(0, 13).replace("T", " ")
    record("Hourly bursts", hour + ":00 SAST · " + view.device_category)
    record("Classification", ({ internal: "Internal / preview", crawler: "Crawler signature", automation: "Browser automation", eligible: "Qualified", unknown: "Missing agent" })[p.quality] || "Unclassified")
    if (p.quality !== "eligible") continue
    record("Channels", p.channel || "Unknown")
    record("Devices", view.device_category)
    record("Entry pages", view.entry_page === view.source_page && !p.tracked_click ? "Self / unknown" : view.entry_page || "Unknown")
    if (p.referrer_host) record("Referring domains", p.referrer_host)
    if (p.landing) record("Landing pages", p.landing)
    if (p.campaign) record("Campaigns", p.campaign)
    if (p.placement) record("Placements", p.placement)
  }
  return [...rows.values()].filter(row => row.group !== "Hourly bursts" || row.views >= 30)
    .sort((a, b) => b.views - a.views)
}
