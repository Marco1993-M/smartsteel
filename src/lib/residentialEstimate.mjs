// Rates are provisional project references, in ZAR excluding VAT.
// Empty cost or quantity means unknown. An explicit zero is a confirmed zero.
export const groups = [
  [
    "Site & foundations",
    ["Site preparation", "m²", "", 100, 120],
    ["Foundations", "lm", ""],
    ["Sub-base preparation", "m²", "floor", 100, 120],
    ["Surface bed", "m²", "floor"],
    ["Piers & bases", "each", ""],
    ["Supporting steel", "sum", 1],
    ["Suspended framing · CFLC / Z", "m²", "floor"],
    ["Floor boarding", "m²", "floor"],
    ["Underfloor insulation", "m²", "floor"],
    ["Plant & equipment", "sum", 1],
  ],
  [
    "LSF supply",
    ["External LSF · 89/90 mm", "lm", "", "", 93.6],
    ["Internal LSF · 63 mm", "lm", "", "", 72.8],
    ["Roof framing & purlins", "sum", 1],
  ],
  [
    "Frame & envelope",
    ["Concealed-fix roof", "m²", "", 165, 275],
    ["Concealed-fix walls", "m²", "", 165, 275],
    ["Weather membrane", "m²", "", 50, 75],
    ["Sheeting installation", "m²", "", 50, 80],
    ["Flashings & rainwater goods", "sum", 1],
    ["Aluminium supply & installation", "m²", "", "", 3000],
  ],
  [
    "Linings & finishes",
    ["Wall insulation · batts", "m²", ""],
    ["Roof insulation", "m²", ""],
    ["Gypsum lining · 12 mm", "m²", "", 200, 250],
    ["Wet-area fibre cement · 12 mm", "m²", ""],
    ["Ceilings · 9 mm", "m²", "floor", 200, 250],
    ["Jointing & preparation", "m²", "", 10, 50],
    ["Wall painting", "m²", "", 80, 80],
    ["Ceiling painting", "m²", "floor", 80, 80],
    ["Internal doors & hardware", "each", "", 2000, 2500],
    ["Floor tile supply", "m²", "floor", 200, 350, true],
    ["Floor tiling installation", "m²", "floor", 40, 50, true],
  ],
  [
    "Bathrooms & kitchen",
    ["Toilet", "each", "baths", 2500, 4000, true],
    ["Basin & mixer", "each", "baths", 3000, 3500, true],
    ["Shower fittings", "each", "baths", 3000, 4000, true],
    ["Shower enclosure", "each", "baths", "", "", true],
    ["Vanity & mirror", "set", "baths", "", "", true],
    ["Accessories & wastes", "set", "baths", 3000, 5000, true],
    ["Shower wall tiling · supply", "m²", "", 250, 350, true],
    ["Shower tiling installation", "m²", "", 80, 200, true],
    ["Waterproofing", "m²", "", 200, 350, true],
    ["Kitchen cabinetry & tops", "sum", "kitchens", "", "", true],
    ["Kitchen sink & mixer", "each", "kitchens", "", "", true],
  ],
  [
    "Plumbing & gas",
    ["Bathroom plumbing", "bath", "baths", 7500, 10000],
    ["Kitchen plumbing", "kitchen", "kitchens", 7500, 10000],
    ["Gas geyser", "each", 1, "", 17000, true],
    ["Gas cooking, heating & certification", "sum", 1, "", "", true],
  ],
  [
    "Electrical",
    ["Distribution board", "sum", 1, 10000, 10000],
    ["Wiring & conduits", "sum", 1, 35000, 35000],
    ["Plugs & switches", "each", "", 500, 500],
    ["Light fittings", "each", "", 500, 500],
    ["Dedicated circuits", "each", "", 2500, 2500],
    ["Electrical CoC", "sum", 1, 3500, 3500],
  ],
  [
    "Team & logistics",
    ["Site establishment", "sum", 1, 15000, 30000],
    ["Team leader", "days", "days", 650],
    ["Skilled installers", "days", "skilled", 450],
    ["General labourers", "days", "general", 300],
    ["Transport", "trip", ""],
    ["Supervision", "week", ""],
    ["Cleaning & handover", "sum", 1, 5000, 5000],
  ],
  [
    "Optional extras",
    ...[
      "Professional fees",
      "Municipal approvals",
      "External services",
      "Air conditioning",
      "Bedroom cupboards",
      "Accommodation",
    ].map((name) => [name, "sum", 1]),
  ],
]

export function draft() {
  return {
    foundation: "Slab",
    packages: {},
    name: "",
    scope: "Turnkey",
    finish: "Standard",
    overhead: 5,
    contingency: 5,
    margin: 25,
    floorArea: "",
    baths: "",
    kitchens: 1,
    days: "",
    rows: groups.flatMap(([group, ...items], i) =>
      items.map(([name, unit, basis, cost = "", sell = "", turnkey = false], j) => ({
        foundation: i === 0 && j > 0 && j < 9 ? (j < 4 ? "Slab" : "Suspended") : null,
        id: group + j,
        group,
        name,
        unit,
        basis,
        cost,
        sell,
        turnkey,
        enabled: group !== "Optional extras",
        qty: null,
      })),
    ),
  }
}

const round = (n) => Math.round(n * 100) / 100
// Freeze the measured quantities from pre-discovery drafts when opening them.
// Do not split an existing combined supplier package across two trades.
export function openDraft(p) {
  if (!p) return draft()
  if (Object.hasOwn(p, "floorArea")) return p
  const has = (x) => x !== "" && x != null
  const footprint = +p.width > 0 && +p.length > 0
  const floor = footprint ? round(p.width * p.length) : ""
  const perimeter = footprint ? round(2 * (+p.width + +p.length)) : ""
  const walls = footprint && +p.height > 0 && has(p.openings) ? round(perimeter * p.height - p.openings) : ""
  const lining =
    has(walls) && has(p.partitions) && has(p.wet) ? round(walls + 2 * p.partitions * p.height - p.wet) : ""
  const oldAreas = {
    perimeter,
    walls,
    lining,
    roof: p.roof,
    wet: p.wet,
    openings: p.openings,
    skin: has(walls) && has(p.roof) ? round(walls + +p.roof) : "",
  }
  const rows = p.rows.map((row) => {
    const r = { ...row }
    if (Object.hasOwn(oldAreas, r.basis)) {
      const qty = r.qty ?? oldAreas[r.basis]
      r.qty = qty >= 0 ? qty : ""
      r.basis = ""
    }
    if (!p.packages["Frame & envelope"] && /^Frame & envelope[012]$/.test(r.id)) r.group = "LSF supply"
    return r
  })
  return { ...p, rows, floorArea: floor }
}

export function calculate(p) {
  const has = (x) => x !== "" && x != null
  const floor = +p.floorArea > 0 ? +p.floorArea : ""
  const basis = {
    floor,
    baths: p.baths,
    kitchens: p.kitchens,
    days: p.days,
    skilled: has(p.days) ? 2 * p.days : "",
    general: has(p.days) ? 3 * p.days : "",
  }
  const valid = [p.margin, p.overhead, p.contingency].every((v) => has(v) && v >= 0) && p.margin < 100
  const factor = valid ? (1 + (+p.overhead + +p.contingency) / 100) / (1 - p.margin / 100) : null
  const lines = p.rows.map((r) => {
    const qty = r.qty ?? (typeof r.basis === "number" ? r.basis : (basis[r.basis] ?? ""))
    const visible = (!r.turnkey || p.scope === "Turnkey") && (!r.foundation || p.foundation === r.foundation)
    const active = visible && r.enabled && !p.packages[r.group]
    const cost = has(qty) && qty >= 0 && (has(r.cost) || +qty === 0) ? round(qty * r.cost) : null
    const sale =
      has(qty) && qty >= 0 && has(r.sell)
        ? round(qty * r.sell)
        : cost != null && valid
          ? round(cost * factor)
          : null
    return { ...r, qty, visible, active, costTotal: cost, sale, pending: active && (cost == null || sale == null) }
  })
  for (const [group, quote] of Object.entries(p.packages)) {
    if (!quote || !lines.some((r) => r.group === group && r.visible)) continue
    const costTotal = has(quote.cost) ? +quote.cost : null
    const sale = has(quote.sell) ? +quote.sell : costTotal != null && valid ? round(costTotal * factor) : null
    lines.push({
      group,
      active: true,
      visible: true,
      package: true,
      costTotal,
      sale,
      pending: costTotal == null || sale == null,
    })
  }
  const selected = lines.filter((r) => r.active)
  const pending = selected.filter((r) => r.pending).length
  const direct = round(selected.reduce((s, r) => s + (r.costTotal ?? 0), 0))
  const selling = round(selected.reduce((s, r) => s + (r.sale ?? 0), 0))
  const overhead = round((direct * p.overhead) / 100),
    contingency = round((direct * p.contingency) / 100)
  const ready = valid && !pending && selling > 0
  const profit = ready ? round(selling - direct - overhead - contingency) : null
  return {
    lines,
    floor,

    valid,
    direct,
    selling,
    overhead,
    contingency,
    pending,
    profit,
    achieved: ready ? (100 * profit) / selling : null,
    target: ready ? round(direct * factor) : null,
  }
}
