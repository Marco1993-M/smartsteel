import { formatCurrency } from "./warehouseEstimate"
import {
  getAtlasWarehouseIdentityTerms,
  isAtlasWarehouseProductType,
} from "../atlasProductIdentity"
import { CUSTOM_ENGINEERED_PROJECT_TYPE } from "./customProjectEstimate"
import { getAtlasWarehouseEstimatePlan } from "../atlasWarehousePlan"
import { buildWarehouseQuoteOffer } from "./warehouseQuoteOffer.mjs"

export const ESTIMATE_TERMS = [
  "This estimate is based on the scope, dimensions, and site assumptions captured at the time of pricing.",
  "Final pricing is subject to design confirmation, delivery conditions, installation access, and Smart Steel approval.",
  "Lead times and installation scheduling are confirmed only once the final scope, deposit, and project readiness are in place.",
  "Any changes to dimensions, cladding, finishes, delivery distance, or structural requirements may result in a revised estimate.",
]

export const ESTIMATE_DELIVERY_TERMS = [
  {
    title: "Site Access",
    text: "The client is responsible for ensuring suitable access and a safe offloading area for delivery vehicles appropriate to the size and length of the materials ordered. Any access restrictions or special delivery requirements must be communicated to Smart Steel before dispatch. Additional handling, equipment or secondary transport required due to site access limitations may be for the client’s account.",
  },
  {
    title: "Transport Pricing",
    text: "Transport is quoted as a fixed amount based on the anticipated delivery requirements and is not calculated on a per-kilogram basis. Final load weight, packing configuration and vehicle selection may vary.",
  },
]

export const ESTIMATE_EXCLUSIONS = [
  "Civil works, foundations, and concrete slabs unless specifically included in writing.",
  "Electrical work, solar modules, inverters, and balance-of-system components unless clearly itemised.",
  "Council approvals, engineering sign-off fees, or consultant costs unless expressly noted.",
  "Unforeseen site conditions, crane access issues, abnormal transport requirements, or after-hours work.",
]

function formatDimension(value) {
  const numeric = Number(value || 0)
  if (!Number.isFinite(numeric) || numeric <= 0) return "Not specified"
  return `${numeric}m`
}

function formatArea(value) {
  const numeric = Number(value || 0)
  if (!Number.isFinite(numeric) || numeric <= 0) return "Not specified"
  return `${new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 2 }).format(numeric)} m²`
}

function getSavedEstimateTitle(estimate) {
  return String(estimate?.title || "").replace(/\s+V\d+$/i, "").trim()
}

function isSolarProduct(productType) {
  return ["Solar carport", "Solar ground mount", "Solar structure"].includes(productType)
}

function isTrussProduct(productType) {
  return ["LSF trusses", "CFLC trusses"].includes(productType)
}

function isAtlasEstimate(productType, productTypeLabel) {
  const identity = `${productType || ""} ${productTypeLabel || ""}`.toLowerCase()

  return (
    isAtlasWarehouseProductType(productType) ||
    isAtlasWarehouseProductType(productTypeLabel) ||
    getAtlasWarehouseIdentityTerms().some((term) => identity.includes(term))
  )
}

function isLsfEstimate(productType, productTypeLabel) {
  const identity = `${productType || ""} ${productTypeLabel || ""}`.toLowerCase()
  return ["lsf", "light steel frame", "lightweight steel"].some((term) => identity.includes(term))
}

function getRoofStyleLabel(value) {
  return value === "mono_pitch" ? "Mono pitch" : "Dual pitch"
}

function getAtlasSheetingLabel(input, lineItems) {
  const sheetingLine = lineItems.find((item) => /\bsheeting\b/i.test(item?.label || ""))
  if (sheetingLine) {
    const label = String(sheetingLine.label).trim()
    const profile = label.match(/\b(Corrugated|IBR|Concealed Fix)\b/i)?.[0]
    const finish = label.match(/\b(Chromadek|Galvanised)\b/i)?.[0]
    if (profile) return [profile, finish].filter(Boolean).join(" ")
  }

  if (input.gableMode === "structure_only") return "Not included"
  const profile = input.sheetingProfile || input.cladding
  const finish = input.sheetingFinish === "chromadek" ? "Chromadek" : input.sheetingFinish === "galvanised" ? "Galvanised" : ""
  return [profile, finish].filter(Boolean).join(" ") || "Not specified"
}

export function formatEstimateDate(value) {
  if (!value) return "Not saved"

  return new Date(value).toLocaleDateString("en-ZA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

function addDays(value, days) {
  const date = new Date(value || Date.now())
  date.setDate(date.getDate() + days)
  return date
}

export function buildEstimateDisplayModel(estimate, lead) {
  const input = estimate?.input_data || {}
  const lineItems = Array.isArray(estimate?.line_items) ? estimate.line_items : []
  const hasDeliveryLine = lineItems.some((item) => /delivery|transport/i.test(`${item?.code || ""} ${item?.label || ""}`))
  const hasInstallationLine = lineItems.some((item) => /install|erection|assembly/i.test(`${item?.code || ""} ${item?.label || ""}`))
  const deliveryLabel = hasDeliveryLine
    ? Number(input.deliveryDistance) > 0
      ? `Included as quoted · ${Number(input.deliveryDistance)} km`
      : "Included as quoted"
    : input.deliveryRequested
      ? input.deliveryDeferred ? "Excluded · priced separately later" : "Requested · price pending"
      : Number(input.deliveryDistance) > 0
        ? `${Number(input.deliveryDistance)} km`
        : "Collection / not specified"
  const installationLabel = hasInstallationLine || input.claddingInstalled
    ? "Included as quoted"
    : input.installationRequested
      ? input.installationDeferred ? "Excluded · priced separately later" : "Requested · price pending"
      : "Structure supply only"
  const subtotal = Number(estimate?.subtotal || 0)
  const total = Number(estimate?.total || 0)
  const discountPercent = Math.min(100, Math.max(0, Number(input.discountPercent || 0)))
  const discountAmount = Math.max(0, subtotal - total)
  const vatRate = 0.15
  const vatAmount = total * vatRate
  const totalInclVat = total + vatAmount
  const area = Number(input.width || 0) * Number(input.length || 0)
  const quantity = Math.max(1, Number(input.quantity || 1))
  const moduleCount = Math.max(0, Number(input.moduleCount || 0))
  const totalModuleCount = moduleCount * quantity
  const totalArea = area * quantity
  const hasDimensions = Number(input.width || 0) > 0 && Number(input.length || 0) > 0
  const productType = estimate?.product_type || lead?.product_type || "LSF Warehouse"
  const productTypeLabel =
    input.productTypeLabel ||
    estimate?.product_type_display ||
    productType
  const atlasEstimate = isAtlasEstimate(productType, productTypeLabel)
  const claddingLabel = atlasEstimate ? getAtlasSheetingLabel(input, lineItems) : input.cladding || "Not specified"
  const lsfEstimate = !atlasEstimate && isLsfEstimate(productType, productTypeLabel)
  const solarProduct = isSolarProduct(productType)
  const groundMountProduct = productType === "Solar ground mount"
  const trussProduct = isTrussProduct(productType)
  const customProject = productType === CUSTOM_ENGINEERED_PROJECT_TYPE
  const roofStyleLabel = getRoofStyleLabel(input.roofStyle)
  const layoutNote =
    Number(input.length || 0) > 0 &&
    Number(input.effectiveLength || 0) > 0 &&
    Number(input.effectiveLength) !== Number(input.length)
      ? `Requested depth ${Number(input.length)}m is priced against a practical ${Number(input.effectiveLength)}m bay layout.`
      : ""
  const generatedQuotationTitle = trussProduct
    ? `${quantity > 1 ? `${quantity} x ` : ""}${formatDimension(input.width)} ${roofStyleLabel} ${productTypeLabel} Quotation`
    : groundMountProduct
      ? `${quantity > 1 ? `${quantity} x ` : ""}${totalModuleCount || moduleCount} Panel ${productTypeLabel} Quotation`
    : hasDimensions
      ? `${quantity > 1 ? `${quantity} x ` : ""}${formatDimension(input.width)} x ${formatDimension(input.length)} ${productTypeLabel} Quotation`
      : `${productTypeLabel} Quotation`
  const quotationTitle = getSavedEstimateTitle(estimate) || generatedQuotationTitle
  const summaryFields = customProject
    ? [
        { label: "Width", value: formatDimension(input.width) },
        { label: "Length", value: formatDimension(input.length) },
        { label: "Height", value: formatDimension(input.wallHeight) },
        { label: "Quantity", value: `${quantity}` },
        {
          label: "Structural systems",
          value: Array.isArray(input.structuralSystems) && input.structuralSystems.length
            ? input.structuralSystems.join(" + ")
            : "To be confirmed",
        },
        { label: "Panels / modules", value: moduleCount > 0 ? `${totalModuleCount}` : "Not applicable" },
        {
          label: "Delivery",
          value: deliveryLabel,
        },
        { label: "Installation", value: installationLabel },
      ]
    : trussProduct
    ? [
        { label: "Span", value: formatDimension(input.width) },
        { label: "Building length", value: formatDimension(input.length) },
        { label: "Roof style", value: roofStyleLabel },
        { label: "Roof pitch", value: input.roofPitch ? `${Number(input.roofPitch)}°` : "Not specified" },
        { label: "Truss spacing", value: input.trussSpacing ? formatDimension(input.trussSpacing) : "Not specified" },
        { label: "Quantity", value: `${quantity}` },
        {
          label: "Delivery",
          value: deliveryLabel,
        },
        {
          label: "Installation",
          value: installationLabel,
        },
      ]
    : solarProduct
    ? [
        { label: groundMountProduct ? "Layout width" : "Width", value: formatDimension(input.width) },
        { label: groundMountProduct ? "Layout length" : "Length", value: formatDimension(input.length) },
        { label: groundMountProduct ? "Structure basis" : "Clearance", value: groundMountProduct ? "Structure-only starting budget" : formatDimension(input.wallHeight) },
        { label: "Quantity", value: `${quantity}` },
        {
          label: groundMountProduct ? "Layout area" : "Area",
          value:
            area > 0
              ? quantity > 1
                ? `${formatArea(area)} each (${formatArea(totalArea)} total)`
                : formatArea(area)
              : "Not specified",
        },
        {
          label: groundMountProduct ? "Panel count" : "Modules",
          value: totalModuleCount > 0 ? `${totalModuleCount}` : "Not specified",
        },
        {
          label: "Delivery",
          value: deliveryLabel,
        },
        {
          label: "Installation",
          value: installationLabel,
        },
      ]
    : [
        { label: "Width", value: formatDimension(input.width) },
        { label: "Length", value: formatDimension(input.length) },
        { label: "Height", value: formatDimension(input.wallHeight) },
        { label: "Quantity", value: `${quantity}` },
        ...(atlasEstimate
          ? [{
              label: "Structural steel",
              value:
                input.steelFinish === "Galv"
                  ? "Galvanised steel"
                  : input.steelFinish === "ZAM"
                    ? "ZAM corrosion-resistant steel"
                    : input.steelFinish === "Mild"
                      ? "Mild steel"
                      : "Not specified",
            }]
          : []),
        {
          label: "Area",
          value:
            area > 0
              ? quantity > 1
                ? `${formatArea(area)} each (${formatArea(totalArea)} total)`
                : formatArea(area)
              : "Not specified",
        },
        { label: atlasEstimate ? "Sheeting" : "Cladding", value: claddingLabel },
        {
          label: "Delivery",
          value: deliveryLabel,
        },
        {
          label: "Installation",
          value: installationLabel,
        },
      ]

  return {
    estimateNumber: `${String(estimate?.product_type || "Estimate").slice(0, 3).toUpperCase()}-${String(
      estimate?.version_no || 1
    ).padStart(3, "0")}`,
    designReference: estimate?.design_reference || input.designReference || "",
    createdLabel: formatEstimateDate(estimate?.created_at),
    validUntilLabel: formatEstimateDate(addDays(estimate?.created_at, 14)),
    clientName:
      String(input.preparedFor || "").trim() ||
      [lead?.name, lead?.last_name].filter(Boolean).join(" ").replace(/\s+website enquiry\s*$/i, "").trim() ||
      "Client not linked",
    clientEmail: lead?.email || "Not supplied",
    clientPhone: lead?.phone || "Not supplied",
    productType,
    productTypeLabel,
    quotationTitle,
    widthLabel: formatDimension(input.width),
    lengthLabel: formatDimension(input.length),
    heightLabel: formatDimension(input.wallHeight),
    quantityLabel: `${quantity}`,
    areaLabel:
      area > 0
        ? quantity > 1
          ? `${formatArea(area)} each (${formatArea(totalArea)} total)`
          : formatArea(area)
        : "Not specified",
    claddingLabel,
    deliveryLabel,
    installationLabel,
    summaryFields,
    notes: [layoutNote, customProject ? input.projectScope : "", input.installationDeferred ? "Installation was requested but is excluded from this quotation and its total. Installation will be priced separately closer to the project date, subject to the confirmed scope and site conditions." : "", input.deliveryDeferred ? "Delivery was requested but is excluded from this quotation and its total. Delivery will be priced separately once the destination and transport requirements are confirmed." : "", estimate?.notes].filter(Boolean).join("\n\n"),
    lineItems,
    hasDiscount: discountPercent > 0 && discountAmount > 0,
    discountPercentLabel: `${new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 2 }).format(discountPercent)}%`,
    grossSubtotalLabel: formatCurrency(subtotal),
    discountLabel: formatCurrency(discountAmount),
    subtotalLabel: formatCurrency(total),
    vatLabel: formatCurrency(vatAmount),
    totalInclVatLabel: formatCurrency(totalInclVat),
    preparedByLabel: "Smart Steel Sales Team",
    brand: atlasEstimate
      ? {
          key: "atlas",
          name: "Atlas by Smart Steel",
          documentLabel: "Atlas Project Proposal",
          logo: "/atlas/atlas-logo-horizontal-light.png",
          accent: "#0043f3",
          dark: "#001d2e",
          pale: "#c1d9e5",
        }
      : lsfEstimate
        ? {
          key: "lsf",
          name: "Smart Steel LSF",
          documentLabel: "Smart Steel LSF Project Proposal",
          logo: "/Logo.png",
          accent: "#dc2626",
          dark: "#020617",
          pale: "#fee2e2",
        }
        : {
          key: "smart-steel",
          name: "Smart Steel",
          documentLabel: "Smart Steel Quotation",
          logo: "/Logo.png",
          accent: "#dc2626",
          dark: "#020617",
          pale: "#fee2e2",
        },
    isAtlas: atlasEstimate,
    isLsf: lsfEstimate,
    layoutPlan: getAtlasWarehouseEstimatePlan(estimate),
    warehouseOffer: /warehouse/i.test(`${productType} ${productTypeLabel}`)
      ? buildWarehouseQuoteOffer(estimate, totalInclVat)
      : null,
    shareToken: estimate?.share_token || "",
  }
}
