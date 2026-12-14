import assert from "node:assert/strict"
import { buildLibrary, matchRates, newEstimate, applyRate, rateKey } from "../src/lib/residentialRates.mjs"
import { calculate } from "../src/lib/residentialEstimate.mjs"
const original = buildLibrary([])
const first = newEstimate(original)
const roof = matchRates(original, "concealed roof")[0]
const supplier = { ...roof, cost: 180, supplier: "Test mill", date: "2026-12-14", updated: 1 }
const latest = { ...supplier, cost: 185, updated: 2 }
const item = { name: "Custom rate", unit: "m²", cost: 12, sell: "", updated: 3 }
const library = buildLibrary([supplier, latest, item])
assert.equal(matchRates(library, "TEST mill").length, 1)
assert.equal(matchRates(library, "mill roof")[0].cost, 185)
assert.equal(matchRates(library, "custom rate")[0].group, "Saved items")
assert.equal(rateKey({ ...roof, name: "  CONCEALED-fix  roof " }), rateKey(roof))
assert.notEqual(rateKey({ ...roof, unit: "lm" }), rateKey(roof))
const fresh = newEstimate(library)
const findRoof = (p) => p.rows.find((r) => rateKey(r) === rateKey(roof))
assert.equal(findRoof(first).cost, 165)
assert.equal(findRoof(first).supplier, undefined)
assert.equal(findRoof(fresh).cost, 185)
assert.equal(findRoof(fresh).supplier, "Test mill")
assert.equal(findRoof(fresh).date, latest.date)
assert.equal(applyRate({ unit: "lm", qty: 12 }, roof).qty, null)
assert.equal(applyRate({ unit: "m²", qty: 12 }, roof).qty, 12)
assert.equal(calculate({ ...fresh, baths: 3 }).lines.find((l) => l.name === "Toilet").qty, 3)
console.log("Residential rate tests passed")
