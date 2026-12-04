import { NextResponse } from "next/server"
import { AFGRI_CULLINAN_BRANCH, AFGRI_CULLINAN_REFERRAL } from "lib/afgriCullinanReferral"
import { resolvePartnerReleasedAtlasConfiguration } from "lib/partnerReleasedAtlasConfiguration"
import { supabaseServer } from "lib/supabase-server"
import { validateAtlasConfiguration } from "lib/atlasConfiguration"
import { warehouseReviewErrors } from "lib/warehouseReviewForm.mjs"

export const runtime = "nodejs"

function clean(value, limit = 250) {
  return typeof value === "string" ? value.trim().slice(0, limit) : ""
}

export async function POST(request) {
  const body = await request.json().catch(() => null)
  const submissionId = clean(body?.submissionId)
  if (body?.referral !== AFGRI_CULLINAN_REFERRAL || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(submissionId)) {
    return NextResponse.json({ error: "Reopen your enquiry from the original link and try again." }, { status: 400 })
  }

  const contact = { name: clean(body.name), email: clean(body.email), phone: clean(body.phone, 80) }
  const configuration = body.configuration ?? {}
  const project = {
    location: clean(configuration.location),
    projectStage: clean(configuration.projectStage),
    province: clean(configuration.province),
    intendedUse: clean(configuration.intendedUse),
    targetTimeline: clean(configuration.targetTimeline),
  }
  const validation = validateAtlasConfiguration(configuration)
  const errors = Object.values(warehouseReviewErrors({ contact, configuration: project }))
  if (errors.length || !validation.valid) {
    return NextResponse.json({ error: [...errors, ...validation.errors].join(" ") }, { status: 400 })
  }

  try {
    const [partner, branch] = await Promise.all([
      supabaseServer.from("partner_organizations").select("id").eq("key", "afgri").single(),
      supabaseServer.from("os_partner_branches").select("id").eq("id", AFGRI_CULLINAN_BRANCH)
        .eq("partner_key", "afgri").in("status", ["active", "pilot"]).single(),
    ])
    if (partner.error || branch.error) throw partner.error || branch.error

    const partnerId = partner.data.id
    const { data: existing, error: existingError } = await supabaseServer.from("partner_opportunities")
      .select("reference").eq("partner_id", partnerId).eq("origin_branch_id", branch.data.id)
      .eq("referral_submission_id", submissionId).maybeSingle()
    if (existingError) throw existingError
    if (existing) return NextResponse.json({ success: true, reference: existing.reference })

    const today = new Date().toISOString().slice(0, 10)
    const family = `W${String(validation.configuration.width).padStart(2, "0")}`
    const { data: product, error: productError } = await supabaseServer.from("partner_product_releases")
      .select("id").eq("partner_id", partnerId).eq("status", "active")
      .ilike("product_code", `%${family}%`)
      .lte("valid_from", today).or(`valid_until.is.null,valid_until.gte.${today}`)
      .order("created_at", { ascending: false }).limit(1).single()
    if (productError) throw productError

    const { priceRelease, safeRelease } = await resolvePartnerReleasedAtlasConfiguration({
      partnerId, productReleaseId: product.id, configuration: validation.configuration,
    })

    const installationRequested = configuration.installationInterest === true
    const deliveryRequested = configuration.deliveryRequired === true
    const { data: inserted, error } = await supabaseServer.from("partner_opportunities").upsert({
      partner_id: partnerId,
      origin_branch_id: branch.data.id,
      referral_submission_id: submissionId,
      product_release_id: product.id,
      price_release_id: priceRelease.id,
      reference: `AF-${today.slice(2).replaceAll("-", "")}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      status: "submitted",
      customer_name: [contact.name, clean(body.lastName)].filter(Boolean).join(" "),
      customer_email: contact.email,
      customer_phone: contact.phone,
      site_location: project.location,
      installation_scope: { requested: installationRequested },
      configuration: { ...safeRelease.configuration, ...project, deliveryRequired: deliveryRequested },
      indicative_amount_ex_vat: safeRelease.commercial.amountExVat,
      notes: [
        "Source: AFGRI Cullinan display QR",
        body.submissionChannel === "WhatsApp" ? "Submission channel: WhatsApp" : "",
        deliveryRequested ? "Delivery estimate requested." : "",
        installationRequested ? "Installation estimate requested. Confirm scope with the customer." : "",
        clean(configuration.notes, 2000),
      ].filter(Boolean).join("\n"),
      submitted_at: new Date().toISOString(),
    }, { onConflict: "referral_submission_id", ignoreDuplicates: true }).select("reference").maybeSingle()
    if (error) throw error
    if (inserted) return NextResponse.json({ success: true, reference: inserted.reference })

    // A concurrent retry may have inserted the same submission first.
    const { data: saved, error: lookupError } = await supabaseServer.from("partner_opportunities")
      .select("reference").eq("partner_id", partnerId).eq("origin_branch_id", branch.data.id)
      .eq("referral_submission_id", submissionId).single()
    if (lookupError) throw lookupError
    return NextResponse.json({ success: true, reference: saved.reference })
  } catch (error) {
    console.error("Cullinan referral could not be saved", { code: error?.code })
    return NextResponse.json({ error: "We couldn’t save your enquiry. Your details are still here. Please try again." }, { status: 503 })
  }
}
