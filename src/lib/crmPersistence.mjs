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
