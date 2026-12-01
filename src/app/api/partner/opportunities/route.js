import { scopePartnerOpportunities } from "lib/afgriCullinanReferral"
import { NextResponse } from "next/server"
import { getPartnerRequestContext } from "lib/partnerRouteAuth"
import { supabaseServer } from "lib/supabase-server"
import { resolvePartnerReleasedAtlasConfiguration } from "lib/partnerReleasedAtlasConfiguration"

export const runtime = "nodejs"

function makeReference(partnerKey) {
  return `${partnerKey === "afgri" ? "AF" : partnerKey.toUpperCase()}-${new Date().toISOString().slice(2, 10).replaceAll("-", "")}-${crypto.randomUUID().slice(0, 5).toUpperCase()}`
}

function isExpiredPrice(value) {
  if (!value) return false
  return value < new Date().toISOString().slice(0, 10)
}

function expiredPriceResponse() {
  return NextResponse.json(
    { error: "This approved price has expired. Ask Smart Steel to review and reissue it before proceeding." },
    { status: 409 },
  )
}

function normalizeInstallationScope(value) {
  const requested = Boolean(value?.requested)
  return {
    requested,
    foundation: requested && Boolean(value?.foundation),
    structure: requested && Boolean(value?.structure),
    sheeting: requested && Boolean(value?.sheeting),
  }
}

function hasInstallationSelection(scope) {
  return scope.foundation || scope.structure || scope.sheeting
}

export async function GET(request) {
  const context = await getPartnerRequestContext(request)
  if (context.response) return context.response

  const scope = new URL(request.url).searchParams.get("scope")
  const isAfgri = context.membership.partner_organizations.key === "afgri"
  if (isAfgri && scope === "performance") {
    const now = new Date(Date.now() + 2 * 60 * 60 * 1000)
    const start = `${now.toISOString().slice(0, 7)}-01T00:00:00+02:00`
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1) - 2 * 60 * 60 * 1000).toISOString()
    const totals = new Map()
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabaseServer.from("partner_opportunities")
        .select("origin_branch_id,order_submitted_at,os_partner_branches(name)")
        .eq("partner_id", context.membership.partner_id)
        .gte("created_at", start).lt("created_at", end)
        .neq("status", "draft").neq("fulfilment_status", "cancelled")
        .not("origin_branch_id", "is", null)
        .order("id").range(offset, offset + 499)
      if (error) return NextResponse.json({ error: "Branch performance could not be loaded." }, { status: 500 })
      for (const record of data) {
        const branch = totals.get(record.origin_branch_id) || {
          id: record.origin_branch_id, name: record.os_partner_branches?.name || record.origin_branch_id, logged: 0, orders: 0,
        }
        branch.logged++
        if (record.order_submitted_at) branch.orders++
        totals.set(branch.id, branch)
      }
      if (data.length < 500) break
    }
    return NextResponse.json({ branches: [...totals.values()].sort((a, b) => b.orders - a.orders || b.logged - a.logged || a.name.localeCompare(b.name)) })
  }

  let query = supabaseServer
    .from("partner_opportunities")
    .select("id, reference, status, customer_name, customer_phone, customer_email, site_location, installation_scope, configuration, indicative_amount_ex_vat, notes, product_release_id, final_quote_amount_ex_vat, quote_url, partner_quote_message, quoted_at, partner_order_status, price_valid_until, ready_for_order_at, afgri_order_reference, partner_order_notes, order_submitted_at, commercial_response_status, commercial_response_note, commercial_responded_at, customer_decision, customer_decision_note, customer_decision_at, internal_project_id, handoff_acknowledged_at, fulfilment_status, estimated_dispatch_date, estimated_delivery_date, fulfilment_note, fulfilment_updated_at, updated_at, partner_submissions(id, version, review_status, indicative_amount_ex_vat, submitted_at), partner_information_requests(id, request_text, requested_fields, status, due_at, created_at, resolved_at), partner_order_documents(id, document_type, file_name, mime_type, file_size, created_at), partner_handoff_events(id, event_type, actor_scope, summary, detail, created_at)")
    .eq("partner_id", context.membership.partner_id)
    .neq("fulfilment_status", "cancelled")
    .order("updated_at", { ascending: false })

  query = scopePartnerOpportunities(query, context.membership)
  if (isAfgri && scope === "branch" && context.membership.primary_branch_id) {
    query = query.eq("origin_branch_id", context.membership.primary_branch_id)
  }
  const { data, error } = await query.limit(100)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ opportunities: data || [] })
}

export async function POST(request) {
  const context = await getPartnerRequestContext(request)
  if (context.response) return context.response

  const body = await request.json()
  const customerName = String(body.customerName || "").trim()
  const productReleaseId = String(body.productReleaseId || "").trim()
  const siteLocation = String(body.siteLocation || "").trim()
  const installationScope = normalizeInstallationScope(body.installationScope)
  if (!customerName || !productReleaseId) {
    return NextResponse.json({ error: "Add the customer name and choose a released product." }, { status: 400 })
  }
  if (installationScope.requested && !siteLocation) {
    return NextResponse.json({ error: "Add the project location for an installation review." }, { status: 400 })
  }
  if (installationScope.requested && !hasInstallationSelection(installationScope)) {
    return NextResponse.json({ error: "Choose at least one installation scope for Smart Steel to review." }, { status: 400 })
  }

  let resolved
  try {
    resolved = await resolvePartnerReleasedAtlasConfiguration({
      partnerId: context.membership.partner_id,
      productReleaseId,
      configuration: body.configuration || {},
    })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 409 })
  }

  const status = body.submit ? "submitted" : "draft"
  const { data, error } = await supabaseServer
    .from("partner_opportunities")
    .insert([{
      partner_id: context.membership.partner_id,
      membership_id: context.membership.id,
      product_release_id: productReleaseId,
      price_release_id: resolved.priceRelease.id,
      reference: makeReference(context.membership.partner_organizations.key),
      status,
      customer_name: customerName,
      customer_phone: String(body.customerPhone || "").trim(),
      customer_email: String(body.customerEmail || "").trim(),
      site_location: siteLocation,
      installation_scope: installationScope,
      configuration: resolved.safeRelease.configuration,
      indicative_amount_ex_vat: resolved.safeRelease.commercial.amountExVat,
      notes: String(body.notes || "").trim(),
      submitted_at: body.submit ? new Date().toISOString() : null,
    }])
    .select("id, reference, status")
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ opportunity: data })
}

export async function PATCH(request) {
  const context = await getPartnerRequestContext(request)
  if (context.response) return context.response

  const body = await request.json()
  const id = String(body.id || "").trim()
  const action = String(body.action || "").trim()
  const customerName = String(body.customerName || "").trim()
  const siteLocation = String(body.siteLocation || "").trim()
  const installationScope = normalizeInstallationScope(body.installationScope)
  if (!id) return NextResponse.json({ error: "Choose an opportunity before saving." }, { status: 400 })

  const existingQuery = supabaseServer
    .from("partner_opportunities")
    .select("id, product_release_id, status, partner_order_status, price_valid_until, fulfilment_status")
    .eq("id", id)
    .eq("partner_id", context.membership.partner_id)
  const { data: existing, error: existingError } = await scopePartnerOpportunities(existingQuery, context.membership, true).single()
  if (existingError || !existing) return NextResponse.json({ error: "That draft could not be found." }, { status: 404 })
  if (existing.fulfilment_status === "cancelled") return NextResponse.json({ error: "This opportunity was cancelled." }, { status: 409 })
  if (["acknowledge_commercial", "request_clarification", "customer_decision"].includes(action)) {
    if (existing.status !== "quoted") {
      return NextResponse.json({ error: "Smart Steel must approve the supplier price before this response can be recorded." }, { status: 409 })
    }
    if (isExpiredPrice(existing.price_valid_until) && action === "acknowledge_commercial") {
      return expiredPriceResponse()
    }
    if (isExpiredPrice(existing.price_valid_until) && action === "customer_decision" && body.customerDecision === "proceeding") {
      return expiredPriceResponse()
    }

    const now = new Date().toISOString()
    const updates = { updated_at: now }
    let eventType = action
    let summary = ""
    let detail = {}

    if (action === "acknowledge_commercial") {
      updates.commercial_response_status = "acknowledged"
      updates.commercial_response_note = String(body.note || "").trim()
      updates.commercial_responded_at = now
      summary = "Partner acknowledged the approved supplier price and scope."
    }

    if (action === "request_clarification") {
      const note = String(body.note || "").trim()
      if (!note) return NextResponse.json({ error: "Explain what needs clarification." }, { status: 400 })
      updates.commercial_response_status = "clarification_requested"
      updates.commercial_response_note = note
      updates.commercial_responded_at = now
      summary = "Partner requested clarification on the approved commercial record."
      detail = { note }
    }

    if (action === "customer_decision") {
      if (existing.partner_order_status !== "ready_for_order") {
        return NextResponse.json({ error: "Only opportunities awaiting an order can change their customer decision." }, { status: 409 })
      }
      const decision = String(body.customerDecision || "").trim()
      if (!["pending", "proceeding", "on_hold", "not_proceeding"].includes(decision)) {
        return NextResponse.json({ error: "Choose a valid customer decision." }, { status: 400 })
      }
      updates.customer_decision = decision
      updates.customer_decision_note = String(body.note || "").trim()
      updates.customer_decision_at = now
      summary = `Partner recorded the customer decision as ${decision.replaceAll("_", " ")}.`
      detail = { decision, note: updates.customer_decision_note }
    }

    const updateQuery = supabaseServer
      .from("partner_opportunities")
      .update(updates)
      .eq("id", existing.id)
    if (action === "customer_decision") updateQuery.eq("status", "quoted").eq("partner_order_status", "ready_for_order")
    const { data, error } = await updateQuery.select("id, reference, status, partner_order_status, commercial_response_status, commercial_response_note, commercial_responded_at, customer_decision, customer_decision_note, customer_decision_at")
      .maybeSingle()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (!data) return NextResponse.json({ error: "The order status changed. Refresh and try again." }, { status: 409 })

    await supabaseServer.from("partner_handoff_events").insert([{
      partner_id: context.membership.partner_id,
      opportunity_id: existing.id,
      event_type: eventType,
      actor_scope: "partner",
      actor_id: context.user.id,
      summary,
      detail,
    }])
    return NextResponse.json({ opportunity: data })
  }
  if (action === "update_order_reference") {
    const orderReference = String(body.afgriOrderReference || "").trim()
    if (!["order_submitted", "acknowledged"].includes(existing.partner_order_status) || !orderReference) {
      return NextResponse.json({ error: "Add a valid Partner reference after the instruction has been submitted." }, { status: 409 })
    }
    const { data, error } = await supabaseServer.from("partner_opportunities").update({
      afgri_order_reference: orderReference,
      updated_at: new Date().toISOString(),
    }).eq("id", existing.id).select("id, afgri_order_reference").single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    await supabaseServer.from("partner_handoff_events").insert([{
      partner_id: context.membership.partner_id,
      opportunity_id: existing.id,
      event_type: "order_reference_updated",
      actor_scope: "partner",
      actor_id: context.user.id,
      summary: `Partner updated the instruction reference to ${orderReference}.`,
      detail: { orderReference },
    }])
    return NextResponse.json({ opportunity: data })
  }
  if (action === "submit_order") {
    const orderReference = String(body.afgriOrderReference || "").trim()
    if (existing.status !== "quoted" || existing.partner_order_status !== "ready_for_order") {
      return NextResponse.json({ error: "This configuration is not ready for an Partner order yet." }, { status: 409 })
    }
    if (isExpiredPrice(existing.price_valid_until)) return expiredPriceResponse()
    const { data: commercialState } = await supabaseServer
      .from("partner_opportunities")
      .select("commercial_response_status, customer_decision")
      .eq("id", existing.id)
      .single()
    if (commercialState?.commercial_response_status !== "acknowledged") {
      return NextResponse.json({ error: "Acknowledge the approved supplier price and scope before submitting the Partner order." }, { status: 409 })
    }
    if (commercialState?.customer_decision !== "proceeding") {
      return NextResponse.json({ error: "Record that the customer is proceeding before submitting the Partner order." }, { status: 409 })
    }
    if (!orderReference) return NextResponse.json({ error: "Add the Partner order or reference number." }, { status: 400 })
    const { data, error } = await supabaseServer
      .from("partner_opportunities")
      .update({
        partner_order_status: "order_submitted",
        afgri_order_reference: orderReference,
        partner_order_notes: String(body.partnerOrderNotes || "").trim(),
        order_submitted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("status", "quoted")
      .eq("partner_order_status", "ready_for_order")
      .eq("customer_decision", "proceeding")
      .eq("commercial_response_status", "acknowledged")
      .select("id, reference, status, partner_order_status, afgri_order_reference, order_submitted_at")
      .maybeSingle()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data) return NextResponse.json({ error: "The customer decision or order status changed. Refresh and try again." }, { status: 409 })
    await supabaseServer.from("partner_handoff_events").insert([{
      partner_id: context.membership.partner_id,
      opportunity_id: existing.id,
      event_type: "order_submitted",
      actor_scope: "partner",
      actor_id: context.user.id,
      summary: `Partner submitted order reference ${orderReference}.`,
      detail: { orderReference, notes: String(body.partnerOrderNotes || "").trim() },
    }])
    return NextResponse.json({ opportunity: data })
  }
  if (!customerName) return NextResponse.json({ error: "Add the customer name before saving." }, { status: 400 })
  if (installationScope.requested && !siteLocation) {
    return NextResponse.json({ error: "Add the project location for an installation review." }, { status: 400 })
  }
  if (installationScope.requested && !hasInstallationSelection(installationScope)) {
    return NextResponse.json({ error: "Choose at least one installation scope for Smart Steel to review." }, { status: 400 })
  }
  if (!["draft", "changes_requested"].includes(existing.status)) {
    return NextResponse.json({ error: "This opportunity is currently locked while Smart Steel reviews it." }, { status: 409 })
  }

  let resolved
  try {
    resolved = await resolvePartnerReleasedAtlasConfiguration({
      partnerId: context.membership.partner_id,
      productReleaseId: existing.product_release_id,
      configuration: body.configuration || {},
    })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 409 })
  }

  const status = body.submit ? "submitted" : existing.status === "changes_requested" ? "changes_requested" : "draft"
  const { data, error } = await supabaseServer
    .from("partner_opportunities")
    .update({
      price_release_id: resolved.priceRelease.id,
      status,
      customer_name: customerName,
      customer_phone: String(body.customerPhone || "").trim(),
      customer_email: String(body.customerEmail || "").trim(),
      site_location: siteLocation,
      installation_scope: installationScope,
      configuration: resolved.safeRelease.configuration,
      indicative_amount_ex_vat: resolved.safeRelease.commercial.amountExVat,
      notes: String(body.notes || "").trim(),
      submitted_at: body.submit ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .select("id, reference, status")
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ opportunity: data })
}
