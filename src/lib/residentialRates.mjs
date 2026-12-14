import { draft } from "./residentialEstimate.mjs"

const clean = (value) => value.trim().toLowerCase().replace(/\s+/g, " ")
export const rateKey = (row) => JSON.stringify([clean(row.name), clean(row.unit)])
export const rateFields = ({ name, unit, cost, sell, supplier = "", date = "" }) => ({
  name,
  unit,
  cost,
  sell,
  supplier,
  date,
})
const defaults = draft().rows
export function buildLibrary(history) {
  const entries = new Map(
    defaults.map((row) => [rateKey(row), { ...rateFields(row), group: row.group, basis: row.basis }]),
  )
  for (const rate of history) {
    const key = rateKey(rate)
    const previous = entries.get(key)
    entries.set(key, {
      ...rateFields(rate),
      group: previous?.group ?? "Saved items",
      basis: previous?.basis ?? "",
      updated: rate.updated,
    })
  }
  return [...entries.values()]
}

export function newEstimate(library) {
  const project = draft()
  for (const row of project.rows) {
    const saved = library.find((item) => item.updated && rateKey(item) === rateKey(row))
    if (saved) Object.assign(row, rateFields(saved))
  }
  return project
}

export function matchRates(library, query) {
  const words = clean(query).split(" ").filter(Boolean)
  return library
    .filter((r) => {
      const text = clean([r.name, r.supplier, r.group].join(" "))
      return words.every((word) => text.includes(word))
    })
    .sort(
      (a, b) =>
        Number(clean(b.name).startsWith(clean(query))) - Number(clean(a.name).startsWith(clean(query))) ||
        (b.updated || 0) - (a.updated || 0),
    )
}

export function applyRate(row, rate) {
  // Quantity overrides belong to a project. Never carry them across different units.
  const sameUnit = clean(row.unit) === clean(rate.unit)
  return { ...rateFields(rate), basis: rate.basis, qty: sameUnit ? row.qty : null }
}
