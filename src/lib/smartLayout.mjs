import { livingLayout } from "./smartBrief.mjs"

// Working design allowances in metres, ordered compact, standard, generous.
export const library = {
  main: ["Main bedroom", "Private", [3.5, 3.5], [4, 4], [4.5, 4.5]],
  bed: ["Bedroom", "Private", [3, 3], [3.5, 3.5], [4, 4]],
  bath: ["Bathroom", "Private", [2, 2], [2.5, 2], [3, 2.5]],
  suiteBath: ["En-suite", "Private", [2, 2], [2.5, 2.4], [3, 2.5]],
  halfBaths: ["Guest WC", "Service", [1, 1.6], [1.2, 1.8], [1.5, 2]],
  kitchens: ["Kitchen", "Social", [3, 3], [4, 3], [4.5, 4]],
  dining: ["Dining room", "Social", [3, 3], [3.5, 3], [4, 4]],
  living: ["Living room", "Social", [4, 4], [5, 4], [6, 5]],
  study: ["Study", "Private", [2, 2.5], [3, 3], [4, 3]],
  garage: ["Garage bay", "Service", [2.8, 5.5], [3, 6], [3.5, 6.5]],
  "Artist’s atelier": ["Artist’s atelier", "Private", [3, 3], [4, 4], [5, 5]],
  Workshop: ["Workshop", "Service", [3, 3], [4, 4], [5, 6]],
  Scullery: ["Scullery", "Service", [2, 2], [2, 2.5], [3, 3]],
  Pantry: ["Pantry", "Service", [1, 1.5], [1.5, 2], [2, 2.5]],
  Laundry: ["Laundry", "Service", [2, 2], [2, 2.5], [3, 3]],
  "Guest suite": ["Guest suite", "Private", [3, 5], [4, 5], [5, 5]],
  "Covered patio": ["Covered patio", "Outdoor", [4, 3], [5, 4], [6, 5]],
  "Braai area": ["Braai area", "Outdoor", [3, 2], [4, 3], [5, 4]],
  custom: ["Other room", "Service", [2, 2], [3, 3], [4, 4]],
}
export const sizes = ["Compact", "Standard", "Generous"]

export function schedule(s = {}, plan = {}) {
  const rooms = []
  function add(id, type, name, manual = false) {
    const edit = plan.edits?.[id] || {}
    const [label, zone, ...options] = library[type]
    const size = edit.size ?? plan.size ?? 1
    const [width, length] = edit.dimensions || options[size]
    rooms.push({ id, type, name: edit.name ?? name ?? label, zone, manual, size, width, length,
      custom: !!edit.dimensions, hidden: !!edit.hidden, area: width * length })
  }
  const open = livingLayout(s) === "Open plan living"
  const legacy = open && [s.kitchens, s.dining, s.living].every(n => n == null || n === "")
  for (const key of ["kitchens","dining","living","beds","baths","halfBaths","study","garage"]) {
    const count = legacy && ["kitchens","dining","living"].includes(key) ? 1 : Number(s[key])
    for (let i = 0; i < count; i++) {
      const type = key === "beds" ? (i ? "bed" : "main") : key === "baths" ? (i === 0 && count > 1 ? "suiteBath" : "bath") : key
      add(key + i, type, count > 1 && !["main","suiteBath"].includes(type) ? library[type][0] + " " + (i + 1) : undefined)
    }
  }
  for (const type of s.extras || []) if (Object.hasOwn(library, type)) add(type, type)
  for (const { id, type } of plan.additions || []) add(id, type, undefined, true)
  const totals = { Social: 0, Private: 0, Service: 0, Outdoor: 0 }
  for (const r of rooms) if (!r.hidden) totals[r.zone] += r.area
  const net = totals.Social + totals.Private + totals.Service
  const allowance = net * (plan.percent ?? 15) / 100
  const enclosed = net + allowance
  return { rooms, totals, net, allowance, enclosed, covered: enclosed + totals.Outdoor, open }
}
