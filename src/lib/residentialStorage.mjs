const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
const text = (v) => typeof v === "string" && v.trim().length > 0
const amount = (v) => v === "" || (Number.isFinite(v) && v >= 0)
export function recordFor(kind, item) {
  if (!item || !text(item.name) || !Number.isSafeInteger(item.updated) || item.updated <= 0) return null
  if (kind === "rate") {
    if (
      !text(item.unit) ||
      !amount(item.cost) ||
      !amount(item.sell) ||
      (item.cost === "" && item.sell === "") ||
      typeof item.supplier !== "string" ||
      typeof item.date !== "string"
    )
      return null
    return { kind, record_id: String(item.updated), payload: item }
  }
  if (
    kind !== "quote" ||
    typeof item.id !== "string" ||
    !idPattern.test(item.id) ||
    !Array.isArray(item.rows) ||
    !item.packages ||
    typeof item.packages !== "object" ||
    !item.rows.every(
      (r) => typeof r?.name === "string" && typeof r.unit === "string" && text(r.id) && text(r.group),
    )
  )
    return null
  const payload = { ...item }
  delete payload.revision
  return { kind, record_id: item.id, payload }
}

export function unpack(records) {
  const projects = [],
    history = []
  for (const row of records) {
    if (row.kind === "quote") projects.push({ ...row.payload, revision: row.revision })
    else history.push(row.payload)
  }
  projects.sort((a, b) => b.updated - a.updated)
  history.sort((a, b) => a.updated - b.updated)
  return { projects, history }
}

export function localImport(owner, cloud) {
  const missing = []
  let warning = ""
  for (const [kind, key, items] of [
    ["quote", "estimates", cloud.projects],
    ["rate", "rates", cloud.history],
  ]) {
    try {
      const data = JSON.parse(localStorage.getItem("lsf." + key + ".v1." + owner) || "[]")
      if (!Array.isArray(data)) throw Error()
      const ids = new Map(items.map((i) => [kind === "quote" ? i.id : String(i.updated), i]))
      for (const item of data) {
        const record = recordFor(kind, item)
        if (!record) {
          warning = "Some local records need review."
          continue
        }
        const existing = ids.get(record.record_id)
        if (!existing) missing.push({ kind, item })
        else if (existing.updated < item.updated) warning = "A newer local copy was kept on this device."
      }
    } catch {
      warning = "Could not check all browser drafts."
    }
  }
  return { missing, warning }
}
