import assert from "node:assert/strict"
import { recordFor, unpack, localImport } from "../src/lib/residentialStorage.mjs"
import { draft } from "../src/lib/residentialEstimate.mjs"
const id = "00000000-0000-4000-8000-000000000003"
const quote = { ...draft(), name: "Project", updated: 15, id, revision: 3 }
const rate = { unit: "m", cost: "", sell: 25, name: "Test rate", updated: 12, date: "", supplier: "" }
assert.equal(recordFor("quote", { ...quote, id: "bad" }), null)
assert.equal(recordFor("rate", { ...rate, cost: -1 }), null)
assert.equal(recordFor("rate", { ...rate, sell: "" }), null)
const saved = recordFor("quote", quote)
assert.equal(saved.payload.revision, undefined)
const cloud = unpack([
  { ...saved, revision: 4 },
  recordFor("rate", rate),
  recordFor("rate", { ...rate, updated: 10 }),
])
assert.equal(cloud.projects[0].revision, 4)
assert.deepEqual(
  cloud.history.map((r) => r.updated),
  [10, 12],
)
const values = new Map([
  ["lsf.estimates.v1.me", JSON.stringify([quote])],
  ["lsf.rates.v1.me", JSON.stringify([rate])],
])
Object.defineProperty(globalThis, "localStorage", { value: { getItem: (k) => values.get(k) } })
assert.equal(localImport("me", unpack([])).missing.length, 2)
assert.equal(localImport("other", unpack([])).missing.length, 0)
assert.equal(localImport("me", cloud).missing.length, 0)
values.set("lsf.rates.v1.me", "oops")
assert.ok(localImport("me", cloud).warning)
console.log("Residential storage checks passed")
