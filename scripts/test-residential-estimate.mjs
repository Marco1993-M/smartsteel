import assert from "node:assert/strict"
import { calculate, draft, openDraft } from "../src/lib/residentialEstimate.mjs"

const project = {
  ...draft(),
  floorArea: 96,
  baths: 2,
  kitchens: 1,
  days: 20,
}
const result = calculate(project)
assert.equal(result.floor, 96)
assert.equal(result.lines.find((r) => r.name === "Toilet").qty, 2)
assert.equal(result.lines.find((r) => r.name === "Kitchen plumbing").qty, 1)
assert.equal(result.lines.find((r) => r.name === "Gypsum lining · 12 mm").qty, "")
const previous = {
  width: 8,
  length: 12,
  height: 3,
  openings: 22,
  partitions: 40,
  wet: 8,
  packages: {},
  rows: [
    { basis: "walls", qty: null },
    { basis: "lining", qty: null },
    { basis: "roof", qty: 123 },
    { basis: "", group: "Frame & envelope", id: "Frame & envelope0" },
  ],
}
const opened = openDraft(previous)
assert.equal(opened.floorArea, 96)
assert.deepEqual(
  opened.rows.slice(0, 3).map((r) => r.qty),
  [98, 330, 123],
)
assert.equal(opened.rows[3].group, "LSF supply")
assert.equal(
  openDraft({ ...previous, packages: { "Frame & envelope": { cost: 1000 } } }).rows[3].group,
  "Frame & envelope",
)
const supplied = calculate({ ...project, packages: { "LSF supply": { cost: 65000, sell: 90000 } } })
assert.equal(supplied.lines.filter((r) => r.group === "LSF supply" && r.active).length, 1)
assert.ok(supplied.lines.find((r) => r.name === "Concealed-fix roof").active)
assert.equal(result.profit, null)
assert.equal(
  result.lines.filter((x) => x.unit === "days").reduce((s, x) => s + x.costTotal, 0),
  49000,
)
const frame = project.rows.find((r) => r.name.startsWith("External LSF"))
frame.qty = 100
assert.equal(calculate(project).lines.find((r) => r.id === frame.id).sale, 9360)
assert.equal(
  calculate({ ...project, scope: "White box" }).lines.some((r) => r.active && r.turnkey),
  false,
)
assert.equal(
  calculate({ ...project, foundation: "Suspended" }).lines.some((r) => r.active && r.foundation === "Slab"),
  false,
)
const p = draft()
p.rows = p.rows.filter((r) => r.group === "Electrical")
p.packages.Electrical = { cost: 1000000, sell: "" }
const quote = calculate(p)
assert.equal(quote.direct, 1000000)
assert.equal(quote.overhead, 50000)
assert.equal(quote.contingency, 50000)
assert.equal(quote.selling, 1466666.67)
assert.equal(quote.profit, 366666.67)
assert.equal(calculate({ ...p, margin: 100 }).profit, null)
p.packages.Electrical.sell = 1050000
assert.equal(calculate(p).profit, -50000)
p.packages.Electrical.cost = ""
assert.equal(calculate(p).profit, null)
console.log("Residential estimate tests passed")
