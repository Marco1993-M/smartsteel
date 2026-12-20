export function canEditSentEstimate(estimate) {
  return Boolean(estimate?.id && estimate.status === "sent" && !estimate.won_superseded_by && !estimate.accepted_at)
}

export async function updateSentEstimate(client, draft, payload) {
  if (!draft.id || !draft.expectedUpdatedAt || !payload.lead_id || !draft.version_no) {
    throw new Error("Reload the sent quote before editing it.")
  }
  const fields = [
    "product_type", "title", "source_submission_id", "design_reference", "input_data",
    "line_items", "subtotal", "markup_multiplier", "total", "notes",
  ]
  const changes = Object.fromEntries(fields.map(key => [key, payload[key]]))
  const { data, error } = await client.from("estimates").update(changes)
    .eq("id", draft.id).eq("lead_id", payload.lead_id).eq("version_no", draft.version_no)
    .eq("status", "sent").is("won_superseded_by", null).is("accepted_at", null)
    .eq("updated_at", draft.expectedUpdatedAt).select()
  if (error) throw new Error("Could not confirm the sent quote update. " + error.message)
  if (!data?.length) throw new Error("Quote unavailable or changed since opening. Reload it before editing.")
  return { data, error: null }
}
