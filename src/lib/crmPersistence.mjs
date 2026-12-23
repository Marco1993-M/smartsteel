// Only infer missing columns from a raw select("*") result, before normalisation.
export function missingLeadFields(row, optional) {
  return new Set(row ? optional.filter(field => !Object.hasOwn(row, field)) : [])
}

export async function saveLeadFields(values, unavailable, optional, send) {
  const payload = { ...values }
  const unsupportedFields = []
  function omit(field) {
    unsupportedFields.push(field)
    delete payload[field]
  }
  for (const field of unavailable) if (Object.hasOwn(payload, field)) omit(field)
  while (true) {
    const response = await send({ ...payload })
    const message = response.error?.message || ""
    const field = message.match(/['"]([\w]+)['"] column of ['"]leads['"]/i)?.[1]
      || message.match(/column (?:leads\.|["'])(\w+)["']?(?: of relation "leads")? does not exist/i)?.[1]
    if (!optional.includes(field) || !Object.hasOwn(payload, field)) {
      return { ...response, unsupportedFields }
    }
    unavailable.add(field)
    omit(field)
  }
}

// Reclaim only replaceable server snapshots, never local drafts or auth data.
export function storeCrmData(key, value, snapshots = []) {
  if (typeof window === "undefined") return false
  try {
    const json = JSON.stringify(value)
    const storage = window.localStorage
    for (let i = 0; ; i++) {
      try {
        storage.setItem(key, json)
        return true
      } catch (error) {
        if (error?.name !== "QuotaExceededError" || i >= snapshots.length) return false
        storage.removeItem(snapshots[i])
      }
    }
  } catch {
    return false
  }
}

// Browser snapshots can be incomplete. Only local-only drafts supplement live history.
export async function loadQuoteHistory(client, leadId, requested, cached = []) {
  const { data, error } = await client.from("estimates").select("*")
    .eq("lead_id", leadId).order("version_no", { ascending: false })
  if (error || !Array.isArray(data)) throw new Error("Could not load the full quote history. Please reconnect and try again.")
  const estimates = [...data, ...cached.filter(row => String(row.id).startsWith("local-"))]
  const selected = requested?.id ? estimates.find(row => row.id === requested.id) : null
  if (requested?.id && !selected) throw new Error("That quote is no longer available. Refresh the lead and select it again.")
  return { estimates, selected: selected && requested.editSentInPlace ? { ...selected, editSentInPlace: true } : selected }
}
