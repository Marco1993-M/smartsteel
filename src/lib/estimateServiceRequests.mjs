// The CRM stores explicit checkbox choices as labelled lines in the lead notes.
export function estimateServiceRequests(lead, saved = {}) {
  const notes = String(lead?.notes || "")
  const builder = lead?.builder_configuration || {}
  function requested(service, previous, submitted) {
    const choice = notes.match(new RegExp(`^${service} support requested:[ \\t]*(yes|no)[ \\t]*$`, "im"))
    if (choice) return choice[1].toLowerCase() === "yes"
    if (typeof previous === "boolean") return previous
    if (typeof submitted === "boolean") return submitted
    return new RegExp(`${service} (?:support )?requested:\\s*Yes\\b`, "i").test(notes)
  }
  return {
    installationRequested: requested("Installation", saved.installationRequested, builder.installationInterest),
    deliveryRequested: requested("Delivery", saved.deliveryRequested, builder.deliveryRequired),
  }
}
