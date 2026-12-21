import test from "node:test"
import assert from "node:assert/strict"
import { builderTraffic } from "../src/lib/builderTraffic.mjs"

const labels = { warehouse: "Atlas", solar_carport: "Carport", ground_mount: "Ground" }
const event = (journey_id, event_name, properties = {}, builder = "warehouse") => ({
  journey_id, event_name, properties, builder, device_category: "desktop", occurred_at: "2026-12-20T22:10:00Z",
})
const view = (id, quality, builder) => event(id, "builder_viewed", { quality, channel: "Google Ads" }, builder)

test("deduplicates and excludes flagged and legacy views without losing raw leads", () => {
  const rows = builderTraffic([
    view(1, "eligible"), view(1, "eligible"), event(1, "configuration_started", { start_source: "home_size_picker" }),
    view(2, "crawler"), view(3, "internal"), view(4), view(5, "automation"),
    view(6, "eligible", "solar_carport"), event(6, "quote_clicked", {}, "solar_carport"),
    view(7, "eligible", "ground_mount"), event(7, "builder_engaged", {}, "ground_mount"),
    ...[2, 6, 6, 99].map(id => event(id, "lead_submit_succeeded", {}, id === 6 ? "solar_carport" : "warehouse")),
  ], labels)
  const totals = rows.filter(r => r.builder === "All builders")
  assert.deepEqual(totals.map(r => [r.label, r.views, r.leads]), [["Raw", 7, 2], ["Qualified", 3, 1], ["Engaged", 2, 1]])
  assert.equal(rows.filter(r => r.group === "Channels").length, 3)
})

test("reports SAST spikes without discarding qualified views", () => {
  const rows = builderTraffic(Array.from({ length: 30 }, (_, id) => view(id, "eligible")), labels)
  assert.equal(rows.find(r => r.group === "Hourly bursts").label, "2026-12-21 00:00 SAST · desktop")
  assert.equal(rows.find(r => r.label === "Qualified").views, 30)
})
