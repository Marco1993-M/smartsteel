import { getAtlasWarehouseIdentityTerms } from "./atlasProductIdentity.js"
import { SMART_STEEL_SITE_URL, smartSteelContact } from "./brandEntity.js"
import { escapeReviewHtml as escapeHtml } from "./quoteReview.mjs"

const FOLLOW_UP_STEPS = [
  {
    number: 1,
    businessDays: 2,
    subject: (estimate) => `How is your ${getSubjectProjectName(estimate)} proposal looking?`,
    heading: "How is your proposal looking?",
    message: (clientName) => `Hi ${clientName},\n\nJust checking in to see if you've had a chance to look through the estimate we sent for your project.\n\nWe'd love to hear how the pricing and proposed scope align with what you have in mind.\n\nIf there are any questions, or adjustments we can make to better suit your requirements or budget, we'd be happy to explore the options with you.\n\nLooking forward to hearing your thoughts!\n\nKind regards,\nThe Smart Steel Team`,
  },
  {
    number: 2,
    businessDays: 5,
    subject: (estimate) => `A few things worth considering for your ${getSubjectProjectName(estimate)}`,
    heading: "A few things worth considering",
    message: (clientName) => `Hi ${clientName},\n\nWe know there's quite a bit to consider when planning a steel structure, and finding the right solution involves more than just comparing prices.\n\nAt Smart Steel, we focus on providing practical, cost-effective structures backed by sound engineering and a system designed for efficient manufacturing and installation.\n\nWhen comparing quotations, it's worth looking at the complete scope, including the structural specifications, foundations, delivery, installation and any exclusions.\n\nIf you're weighing up a few options, we'd be happy to help you work through the details and make sure you're comparing like for like.\n\nYou can also take a look at some of our completed projects below to get a better idea of our work.\n\nKind regards,\nThe Smart Steel Team`,
    showProof: true,
  },
  {
    number: 3,
    businessDays: 7,
    subject: (estimate) => `Where are things standing with your ${getSubjectProjectName(estimate)}?`,
    heading: "Where are things standing?",
    message: (clientName) => `Hi ${clientName},\n\nJust one last check-in from our side regarding your project estimate.\n\nWe understand that projects don't always move forward immediately, and timelines and priorities can change along the way.\n\nWhether you're ready to take the next step, still considering your options, or planning for a later date, we'd be happy to hear where things stand.\n\nIf there's anything we can assist with in the meantime, feel free to reach out.\n\nWe'd love the opportunity to work with you when the time is right!\n\nKind regards,\nThe Smart Steel Team`,
  },
]

function getSubjectProjectName(estimate) {
  return String(estimate?.title || "Smart Steel")
    .replace(/^your\s+/i, "")
    .replace(/\s+(?:proposal|estimate|quotation)(?:\s+v\d+)?$/i, "")
    .trim() || "Smart Steel"
}

export const ESTIMATE_RESPONSE_OPTIONS = [
  {
    key: "call_me",
    label: "Ready to proceed",
    shortLabel: "Ready to proceed",
    helper: "Smart Steel will contact you to confirm the next step.",
    marker: "01",
  },
  {
    key: "request_changes",
    label: "I need a change",
    shortLabel: "I need changes",
    helper: "We will contact you to understand what should be revised.",
    marker: "02",
  },
  {
    key: "considering",
    label: "Planning for later",
    shortLabel: "Planning for later",
    helper: "We will keep the project context and reconnect at a more suitable time.",
    marker: "03",
  },
  {
    key: "not_proceeding",
    label: "No longer needed",
    shortLabel: "No longer needed",
    helper: "We will stop the follow-ups. You are welcome to return in future.",
    marker: "04",
  },
]

export function getEstimateResponseOption(key) {
  return ESTIMATE_RESPONSE_OPTIONS.find((option) => option.key === key) || null
}

export function getFollowUpStep(stepNumber) {
  return FOLLOW_UP_STEPS.find((step) => step.number === Number(stepNumber)) || null
}

export function addBusinessDaysAtSendTime(value, businessDays) {
  const date = new Date(value)
  let remaining = Number(businessDays || 0)

  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1)
    const day = date.getUTCDay()
    if (day !== 0 && day !== 6) remaining -= 1
  }

  // 08:00 in South Africa (UTC+2), giving the daily worker a stable send time.
  date.setUTCHours(6, 0, 0, 0)
  return date.toISOString()
}

export function getNextFollowUpAt(from, nextStepNumber) {
  const step = getFollowUpStep(nextStepNumber)
  return step ? addBusinessDaysAtSendTime(from, step.businessDays) : null
}

export function getFollowUpPlan() {
  return FOLLOW_UP_STEPS.map(({ number, businessDays, heading }) => ({ number, businessDays, heading }))
}

export function buildFollowUpCopy({ stepNumber, lead, estimate }) {
  const step = getFollowUpStep(stepNumber)
  if (!step) return null

  const clientName = String(lead?.name || "")
    .replace(/\s+(?:website enquiry|solar carport enquiry|warehouse builder)\s*$/i, "")
    .trim()
    .split(/\s+/)[0] || "there"
  return {
    subject: step.subject(estimate || {}),
    heading: step.heading,
    body: step.message(clientName),
    showProof: Boolean(step.showProof),
  }
}

export function buildFollowUpHtml({ copy, estimate, shareUrl, responseBaseUrl, isAtlas, bookingUrl }) {
  const identity = estimate?.brandIdentity || (isAtlas ? "atlas" : "smart-steel")
  const isLsf = identity === "lsf"
  const accent = identity === "atlas" ? "#0043f3" : "#da1a33"
  const dark = identity === "atlas" ? "#001d2e" : "#020617"
  const brand = identity === "atlas"
    ? "Atlas developed by Smart Steel"
    : isLsf
      ? "Smart Steel LSF"
      : "Smart Steel"
  const isAtlasBrand = identity === "atlas"
  const logo = isAtlasBrand ? "/atlas/email/atlas-logo.png" : "/Logo.png"
  const logoWidth = isAtlasBrand ? 182 : 126
  const logoHeight = isAtlasBrand ? 33 : 66
  const title = escapeHtml(estimate?.title || `Estimate V${estimate?.version_no || 1}`)
  const message = String(copy.body || "").split(/\r?\n(?:[ \t]*\r?\n)+/).filter(Boolean)
    .map(paragraph => `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#334155;">${escapeHtml(paragraph).replace(/\r?\n/g, "<br>")}</p>`).join("")
  const button = (url, label, primary = false) => {
    const background = primary ? accent : "#ffffff"
    const color = primary ? "#ffffff" : dark
    return `<table role="presentation" border="0" cellspacing="0" cellpadding="0"><tr>
      <td bgcolor="${background}" style="background:${background};border:1px solid ${primary ? accent : dark};padding:12px 18px;border-radius:10px;">
        <a href="${escapeHtml(url)}" style="display:block;color:${color};font-size:14px;font-weight:700;line-height:1.5;text-decoration:none;">${label} &rarr;</a>
      </td></tr></table>`
  }

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>
    @media only screen and (max-width:600px) {
      .follow-up-outer { padding:0 !important; }
      .follow-up-padding { padding-left:20px !important; padding-right:20px !important; }
      .follow-up-heading { font-size:32px !important; }
    }
  </style></head><body style="margin:0;background:#edf2f5;font-family:Arial,Helvetica,sans-serif;color:${dark};">
  <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="#edf2f5"><tr><td class="follow-up-outer" align="center" style="padding:24px 8px;">
    <!--[if mso]><table role="presentation" width="680" border="0" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
    <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="width:100%;max-width:680px;background:#ffffff;border-radius:22px;overflow:hidden;">
      <tr><td height="5" bgcolor="${accent}" style="height:5px;font-size:0;line-height:0;border-radius:22px 22px 0 0;">&nbsp;</td></tr>
      <tr><td class="follow-up-padding" style="padding:24px 32px 0;">
        <img src="${SMART_STEEL_SITE_URL}${logo}" alt="${brand}" width="${logoWidth}" height="${logoHeight}" style="display:block;width:${logoWidth}px;height:${logoHeight}px;border:0;color:${dark};font-size:12px;">
      </td></tr>
      <tr><td class="follow-up-padding" style="padding:22px 32px 10px;">
        <h1 class="follow-up-heading" style="margin:0 0 20px;font-size:40px;line-height:1.1;letter-spacing:-1px;color:${dark};">${escapeHtml(copy.heading)}</h1>
        ${message}
      </td></tr>
      <tr><td class="follow-up-padding" style="padding:0 32px;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0"><tr><td bgcolor="#f3f7fa" style="padding:20px 18px;background:#f3f7fa;border:1px solid #d5e1e8;border-radius:16px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:700;line-height:1.5;letter-spacing:1.4px;color:#526878;">YOUR ESTIMATE</p>
        <p style="margin:0 0 16px;font-size:18px;font-weight:700;line-height:1.35;color:${dark};">${title}</p>
        ${button(shareUrl, "View estimate")}
        </td></tr></table>
      </td></tr>
      <tr><td class="follow-up-padding" style="padding:24px 32px;">
        ${copy.showProof ? `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0"><tr><td style="padding:0 0 20px;">
          <h2 style="margin:0 0 8px;font-size:18px;line-height:1.3;color:${dark};">Completed work</h2>
          <p style="margin:0 0 12px;color:#475569;font-size:14px;line-height:1.6;">See recent Smart Steel structures and installations completed on real South African sites.</p>
          <a href="${SMART_STEEL_SITE_URL}/recent" style="color:${accent};font-size:14px;font-weight:700;">View recent projects &rarr;</a>
        </td></tr></table>` : ""}
        ${responseBaseUrl ? `<div>
          <h2 style="margin:0 0 15px;font-size:23px;line-height:1.25;color:${dark};">Where are you with your project?</h2>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#64748b;">Choose the option that best fits, or simply reply to this email.</p>
          <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
            ${ESTIMATE_RESPONSE_OPTIONS.map(option => {
              const primary = option.key === "call_me"
              const label = primary ? "Review &amp; accept quote" : option.label
              const helper = primary ? "Review the scope and next steps before confirming acceptance online." : option.helper
              const href = primary ? `${shareUrl}#accept-quote` : `${responseBaseUrl}?choice=${option.key}`
              return `<tr><td style="padding:0 0 10px;">
                <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:separate;"><tr>
                  <td bgcolor="${primary ? accent : "#ffffff"}" style="padding:2px;border:1px solid ${primary ? accent : "#ccd9e4"};border-radius:12px;text-align:left;">
                    <a href="${escapeHtml(href)}" style="display:block;padding:12px 14px;color:${primary ? "#ffffff" : dark};font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;line-height:1.4;text-decoration:none;">
                      ${label} <span style="color:${primary ? "#ffffff" : accent};">&nbsp;&rarr;</span><br>
                      <span style="color:${primary ? "#ffffff" : "#526878"};font-size:13px;font-weight:400;line-height:1.5;">${helper}</span>
                    </a>
                  </td>
                </tr></table>
              </td></tr>`
            }).join("")}
          </table>
        </div>` : ""}
        ${bookingUrl ? `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-top:16px;"><tr><td bgcolor="#eaf3f8" style="padding:20px 18px;background:#eaf3f8;border:1px solid #c9dce7;border-radius:16px;">
          <h2 style="margin:0 0 8px;font-size:18px;line-height:1.3;color:${dark};">Let’s talk through your proposal</h2>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569;">Book a 15-minute phone call with Marco to walk through the proposed scope and answer your questions.</p>
          ${button(bookingUrl, "Book a 15-minute call", true)}
          <p style="margin:10px 0 0;font-size:12px;line-height:1.6;color:#526878;">You can also reply directly to this email.</p>
        </td></tr></table>` : ""}
      </td></tr>
      <tr><td class="follow-up-padding" bgcolor="${dark}" style="padding:24px 32px;background:${dark};border-radius:0 0 22px 22px;color:#ffffff;">
        <p style="margin:0 0 5px;font-size:16px;font-weight:700;line-height:1.4;">${brand}</p>
        <p style="margin:0 0 14px;font-size:12px;line-height:1.5;color:#c6d7e3;">Smart Steel Solutions (Pty) Ltd<br>Reg. 2025/739075/07 &middot; VAT 4390325704</p>
        <p style="margin:0;padding-top:12px;border-top:1px solid #40596a;font-size:13px;line-height:1.9;">
          <a href="mailto:${smartSteelContact.email}" style="color:#ffffff;">${smartSteelContact.email}</a> &nbsp;&middot;&nbsp;
          <a href="tel:${smartSteelContact.telephone}" style="color:#ffffff;white-space:nowrap;">${smartSteelContact.displayTelephone}</a> &nbsp;&middot;&nbsp;
          <a href="${SMART_STEEL_SITE_URL}" style="color:#ffffff;">smartsteel.co.za</a>
        </p>
      </td></tr>
    </table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr></table></body></html>`
}

export function isAtlasEstimate(lead, estimate) {
  return getEstimateBrandIdentity(lead, estimate) === "atlas"
}

export function getEstimateBrandIdentity(lead, estimate) {
  const identity = `${lead?.product_type || ""} ${estimate?.product_type || ""} ${estimate?.product_type_display || ""} ${estimate?.title || ""}`.toLowerCase()
  if (getAtlasWarehouseIdentityTerms()
    .some((term) => identity.includes(term))) return "atlas"
  if (["lsf", "light steel frame", "lightweight steel"]
    .some((term) => identity.includes(term))) return "lsf"
  return "smart-steel"
}
