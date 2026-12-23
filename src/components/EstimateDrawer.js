"use client"

import { estimateServiceRequests } from "../lib/estimateServiceRequests.mjs"
import { canEditSentEstimate } from "lib/sentEstimateEdit.mjs"
import { getOsAuthHeaders } from "../lib/osClientAuth"
import { createWarehouseAllowanceSnapshot } from "../lib/manufacturingAllowanceSnapshot.mjs"

import { quoteCreationContext, groupEstimateQuotes } from "../lib/estimateAlternatives.mjs"
import { reconcileEstimateItems, warehousePricingSpecificationKey } from "../lib/reconcileEstimateItems.mjs"
import { compactEstimateNumber, cleanSolarCarportLineLabel } from "../lib/estimateLineItemPresentation.mjs"
import GroundMountRunFields from "./ground-mount/GroundMountRunFields"
import { groundMountRunsFromNotes } from "../lib/groundMountRuns.mjs"
import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { useSolarCarportEstimate } from "../lib/useSolarCarportEstimate"
import { Dialog, Transition } from "@headlessui/react"
import { ArrowLeft, ChevronDown, Link2, Plus, Printer, Save, Trash2 } from "lucide-react"
import {
  formatCurrency,
  WAREHOUSE_CLADDING_OPTIONS,
  WAREHOUSE_LENGTH_OPTIONS,
  WAREHOUSE_WIDTH_OPTIONS,
} from "../lib/estimates/warehouseEstimate"
import {
  getGroundMountLayout,
  SOLAR_PRODUCT_TYPE_OPTIONS,
} from "../lib/estimates/solarEstimate"
import {
  calculateEstimateByProductType,
  isAtlasWarehouseEstimateProduct,
  isSolarEstimateProduct,
  isTrussEstimateProduct,
} from "../lib/estimates/estimateFactory"
import { TRUSS_ROOF_STYLE_OPTIONS } from "../lib/estimates/trussEstimate"
import { ATLAS_WAREHOUSE_SHEETING_OPTIONS } from "../lib/estimates/atlasWarehouseOptions"
import {
  ATLAS_WAREHOUSE_PRODUCT_TYPE,
  normalizeAtlasProductType,
} from "../lib/atlasProductIdentity"
import { ATLAS_LENGTH_OPTIONS } from "../lib/atlasConfiguration"
import { WAREHOUSE_SHEETING_COLORS } from "../lib/warehouseBuilderStore"
import { CUSTOM_ENGINEERED_PROJECT_TYPE } from "../lib/estimates/customProjectEstimate"
import {
  ATLAS_SOLAR_CARPORT_PARKING_COUNTS,
  getAtlasSolarCarportPanelCount,
  getAtlasSolarCarportWidth,
} from "../lib/atlasSolarCarportLayouts"

const ESTIMATE_PRODUCT_TYPE_OPTIONS = [
  { value: CUSTOM_ENGINEERED_PROJECT_TYPE, label: "Custom engineered project" },
  { value: "LSF Warehouse", label: "LSF Warehouse" },
  { value: ATLAS_WAREHOUSE_PRODUCT_TYPE, label: ATLAS_WAREHOUSE_PRODUCT_TYPE },
  { value: "LSF trusses", label: "LSF trusses" },
  { value: "CFLC trusses", label: "CFLC trusses" },
  ...SOLAR_PRODUCT_TYPE_OPTIONS,
]
const INTERNAL_PRODUCT_LABELS = [
  CUSTOM_ENGINEERED_PROJECT_TYPE,
  "Atlas Warehouse",
  "LSF Warehouse",
  "Solar carport",
  "Solar ground mount",
  "Solar structure",
  "LSF trusses",
  "CFLC trusses",
]
const ATLAS_ALLOWED_WIDTHS = [6, 8, 10, 12, 15]
const ATLAS_ALLOWED_LENGTHS = ATLAS_LENGTH_OPTIONS
const ATLAS_ALLOWED_STEEL_FINISHES = ["ZAM", "Galv", "Mild"]
const ATLAS_ALLOWED_GABLE_MODES = ATLAS_WAREHOUSE_SHEETING_OPTIONS.map((option) => option.value)
const ATLAS_ALLOWED_SHEETING_PROFILES = ["Corrugated", "IBR", "Concealed Fix"]
const ATLAS_ALLOWED_SHEETING_FINISHES = ["galvanised", "chromadek"]
const TRUSS_ROOF_STYLES = TRUSS_ROOF_STYLE_OPTIONS.map((option) => option.value)
const SOLAR_CARPORT_WIDTH_OPTIONS = ATLAS_SOLAR_CARPORT_PARKING_COUNTS.map(getAtlasSolarCarportWidth)
const SOLAR_CARPORT_LENGTH_OPTIONS = [6, 12]
function getSolarCarportPanelCount(width, length) {
  return getAtlasSolarCarportPanelCount(width, length)
}

function getLeadSteelFinish(lead) {
  if (ATLAS_ALLOWED_STEEL_FINISHES.includes(lead?.steelFinish)) return lead.steelFinish
  const match = String(lead?.notes || "").match(/^Steel finish:\s*(.+)$/im)
  const value = String(match?.[1] || "").toLowerCase()
  if (value.includes("mild")) return "Mild"
  if (value.includes("zam")) return "ZAM"
  if (value.includes("galv")) return "Galv"
  return ""
}

function normalizeAtlasSheetingMode(value) {
  if (["open_gable", "roof_only"].includes(value)) return "roof_only"
  if (["sheeted_gable", "fully_enclosed"].includes(value)) return "fully_enclosed"
  if (value === "fully_enclosed_with_gables") return "fully_enclosed_with_gables"
  return "structure_only"
}

function getLeadSheetingMode(lead) {
  const controlledValue = String(lead?.notes || "").match(/^Sheeting coverage:\s*(.+)$/im)?.[1]?.trim()
  if (controlledValue && ATLAS_ALLOWED_GABLE_MODES.includes(controlledValue)) {
    return normalizeAtlasSheetingMode(controlledValue)
  }
  const source = `${lead?.estimate_request || ""}\n${lead?.notes || ""}`.toLowerCase()
  if (/fully enclosed|all four walls|complete enclosure|opposite gable remains enclosed/.test(source)) return "fully_enclosed_with_gables"
  if (/roof and (?:side )?walls|sheeted gable/.test(source)) return "fully_enclosed"
  if (/roof sheeting|roof only|open gable/.test(source)) return "roof_only"
  return "structure_only"
}

function getLeadSheetingFinish(lead) {
  const source = `${lead?.estimate_request || ""}\n${lead?.notes || ""}`.toLowerCase()
  return source.includes("chromadek") ? "chromadek" : "galvanised"
}

function getLeadSheetingProfile(lead) {
  const match = String(lead?.notes || "").match(/^Sheeting profile:\s*(.+)$/im)
  return ATLAS_ALLOWED_SHEETING_PROFILES.includes(match?.[1]?.trim()) ? match[1].trim() : ""
}

function getLeadSheetingColor(lead) {
  return String(lead?.notes || "").match(/^Sheeting colour:\s*(.+)$/im)?.[1]?.trim() || ""
}

function getLeadDeliveryDistance(lead) {
  const value = String(lead?.notes || "").match(/^Delivery distance:\s*([0-9.]+)/im)?.[1]
  return Math.max(0, Number(value) || 0)
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

function isCatalogSize(width, length) {
  return WAREHOUSE_WIDTH_OPTIONS.includes(Number(width)) && WAREHOUSE_LENGTH_OPTIONS.includes(Number(length))
}

function isValidAtlasLength(width, length) {
  const normalizedWidth = Number(width)
  const normalizedLength = Number(length)

  if (normalizedWidth === 3 && normalizedLength === 6) return true
  return ATLAS_ALLOWED_LENGTHS.includes(normalizedLength)
}

function applyGroundMountDefaults(previousState) {
  const moduleCount = previousState.groundMountRuns?.length ? previousState.groundMountRuns.reduce((sum, run) => sum + run.panelCount, 0) : Math.max(1, Number(previousState.moduleCount) || 36)
  const layout = getGroundMountLayout(moduleCount)

  return {
    ...previousState,
    useCustomSize: true,
    moduleCount,
    width: layout.width,
    length: layout.length,
    wallHeight: 0,
    steelFinish: "ZAM",
    includeStructureLabour: false,
    includeSolarBrackets: false,
    includeTransport: false,
    transportTrips: 0,
    claddingInstalled: false,
  }
}

function buildProductTypeAdjustedState(previousState, nextProductType) {
  const nextState = {
    ...previousState,
    productType: nextProductType,
  }

  if (!previousState.productTypeLabel?.trim() || INTERNAL_PRODUCT_LABELS.includes(previousState.productTypeLabel)) {
    nextState.productTypeLabel = nextProductType
  }

  if (nextProductType === CUSTOM_ENGINEERED_PROJECT_TYPE) {
    return {
      ...nextState,
      productTypeLabel: previousState.productType === nextProductType
        ? previousState.productTypeLabel
        : "Custom solar structure",
      useCustomSize: true,
      width: Math.max(0.1, Number(previousState.width) || 1),
      length: Math.max(0.1, Number(previousState.length) || 1),
      wallHeight: Math.max(0, Number(previousState.wallHeight) || 0),
      moduleCount: Math.max(0, Math.round(Number(previousState.moduleCount) || 0)),
      structuralSystems: Array.isArray(previousState.structuralSystems)
        ? previousState.structuralSystems
        : ["LSF", "CFLC"],
      projectScope: previousState.projectScope || "",
      internalSiteNotes: previousState.internalSiteNotes || "",
    }
  }

  if (isAtlasWarehouseEstimateProduct(nextProductType)) {
    const width = Number(previousState.width)
    const length = Number(previousState.length)

    nextState.width = ATLAS_ALLOWED_WIDTHS.includes(width) ? width : 6
    nextState.length = isValidAtlasLength(nextState.width, length) ? length : 12
    nextState.pricingModel = "atlas_4m"
    nextState.wallHeight =
      Number.isFinite(Number(previousState.wallHeight)) && Number(previousState.wallHeight) > 0
        ? Number(previousState.wallHeight)
        : 3
    nextState.useCustomSize = false
    nextState.steelFinish = ATLAS_ALLOWED_STEEL_FINISHES.includes(previousState.steelFinish)
      ? previousState.steelFinish
      : "ZAM"
    nextState.sheetingProfile =
      ATLAS_ALLOWED_SHEETING_PROFILES.includes(previousState.sheetingProfile || previousState.cladding)
        ? previousState.sheetingProfile || previousState.cladding
        : "IBR"
    nextState.sheetingFinish = ATLAS_ALLOWED_SHEETING_FINISHES.includes(previousState.sheetingFinish)
      ? previousState.sheetingFinish
      : "galvanised"
    nextState.gableMode = normalizeAtlasSheetingMode(previousState.gableMode)
    return nextState
  }

  if (nextProductType === "LSF Warehouse") {
    const width = Number(previousState.width)
    const length = Number(previousState.length)

    nextState.width = WAREHOUSE_WIDTH_OPTIONS.includes(width) ? width : 8
    nextState.length = WAREHOUSE_LENGTH_OPTIONS.includes(length) ? length : 10
    nextState.useCustomSize =
      typeof previousState.useCustomSize === "boolean" ? previousState.useCustomSize : false
    return nextState
  }

  if (isTrussEstimateProduct(nextProductType)) {
    nextState.useCustomSize = true
    nextState.width = Math.max(0.1, Number(previousState.width) || 8)
    nextState.length = Math.max(0.1, Number(previousState.length) || 10)
    nextState.roofStyle = TRUSS_ROOF_STYLES.includes(previousState.roofStyle)
      ? previousState.roofStyle
      : "dual_pitch"
    nextState.roofPitch = Math.max(1, Number(previousState.roofPitch) || 15)
    nextState.trussSpacing = Math.max(0.1, Number(previousState.trussSpacing) || 1.2)
    return nextState
  }

  if (isSolarEstimateProduct(nextProductType)) {
    nextState.useCustomSize = true
    nextState.moduleCount = Math.max(0, Number(previousState.moduleCount) || 0)
    nextState.width = Math.max(0.1, Number(previousState.width) || 6)
    nextState.length = Math.max(0.1, Number(previousState.length) || 6)
    nextState.wallHeight = Math.max(0.1, Number(previousState.wallHeight) || 3)
    nextState.transportTrips = Math.max(0, Math.round(Number(previousState.transportTrips) || 0))
    nextState.includeStructureLabour = Boolean(previousState.includeStructureLabour)
    nextState.includeSolarBrackets =
      typeof previousState.includeSolarBrackets === "boolean" ? previousState.includeSolarBrackets : false
    nextState.includeTransport =
      typeof previousState.includeTransport === "boolean" ? previousState.includeTransport : false
    nextState.steelFinish = previousState.steelFinish || "Galv"

    if (nextProductType === "Solar carport") {
      nextState.width = SOLAR_CARPORT_WIDTH_OPTIONS.includes(Number(previousState.width))
        ? Number(previousState.width)
        : 5.5
      nextState.length = SOLAR_CARPORT_LENGTH_OPTIONS.includes(Number(previousState.length))
        ? Number(previousState.length)
        : 6
      nextState.wallHeight = 2.44
      nextState.moduleCount = getSolarCarportPanelCount(nextState.width, nextState.length)
      nextState.steelFinish = "ZAM"
      return nextState
    }

    if (nextProductType === "Solar ground mount") {
      return applyGroundMountDefaults(nextState)
    }

    return nextState
  }

  return nextState
}

function getLatestEstimate(existingEstimates) {
  return [...(existingEstimates || [])]
    .sort((a, b) => {
      const versionDiff = Number(b?.version_no || 0) - Number(a?.version_no || 0)
      if (versionDiff !== 0) return versionDiff

      const dateA = new Date(a?.created_at || 0).getTime()
      const dateB = new Date(b?.created_at || 0).getTime()
      return dateB - dateA
    })[0]
}

function stripVersionSuffix(title) {
  return String(title || "").replace(/\s+V\d+$/i, "").trim()
}

function getDefaultPreparedFor(lead) {
  return [lead?.name, lead?.last_name]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+website enquiry\s*$/i, "")
    .trim()
}

function buildInitialState(lead, estimate) {
  const latestInput = estimate?.input_data || {}
  const builderConfiguration = lead?.builder_configuration || {}
  const productType =
    latestInput.productType ||
    estimate?.product_type ||
    builderConfiguration.productType ||
    lead?.product_type ||
    "LSF Warehouse"
  const width = Number(latestInput.width || builderConfiguration.width || lead?.width || 8)
  const length = Number(latestInput.length || builderConfiguration.length || lead?.length || 10)
  const solarProduct = isSolarEstimateProduct(productType)
  const useCustomSize =
    typeof latestInput.useCustomSize === "boolean"
      ? latestInput.useCustomSize
      : solarProduct || !isCatalogSize(width, length)

  const initialState = {
    productType,
    productTypeLabel:
      latestInput.productTypeLabel ||
      estimate?.product_type_display ||
      estimate?.product_type ||
      lead?.product_type ||
      productType,
    preparedFor: latestInput.preparedFor || getDefaultPreparedFor(lead),
    pricingRelease: latestInput.pricingRelease ?? null,
    solarCarportSpec: latestInput.solarCarportSpec === "A" ? "A" : "B",
    scope: latestInput.scope,
    parkingRuns: latestInput.parkingRuns ?? (estimate ? undefined : builderConfiguration.parkingRuns),
    width,
    length,
    useCustomSize,
    wallHeight: Number(latestInput.wallHeight || builderConfiguration.wallHeight || lead?.wall_height || 3),
    quantity: Math.max(1, Number(latestInput.quantity || 1)),
    discountPercent: Math.min(100, Math.max(0, Number(latestInput.discountPercent || 0))),
    roofStyle: latestInput.roofStyle || "dual_pitch",
    roofPitch: Math.max(1, Number(latestInput.roofPitch || 15)),
    trussSpacing: Math.max(0.1, Number(latestInput.trussSpacing || 1.2)),
    groundMountRuns: latestInput.groundMountRuns ?? (estimate ? [] : groundMountRunsFromNotes(lead?.notes)),
    moduleCount: Math.max(0, Number(latestInput.moduleCount || 0)),
    structuralSystems: Array.isArray(latestInput.structuralSystems) ? latestInput.structuralSystems : [],
    projectScope: latestInput.projectScope || "",
    internalSiteNotes: latestInput.internalSiteNotes || "",
    projectLocation: latestInput.projectLocation || builderConfiguration.location || "",
    province: latestInput.province || builderConfiguration.province || "",
    intendedUse: latestInput.intendedUse || builderConfiguration.intendedUse || "",
    projectStage: latestInput.projectStage || builderConfiguration.projectStage || "",
    targetTimeline: latestInput.targetTimeline || builderConfiguration.targetTimeline || "",
    clientNotes: latestInput.clientNotes || builderConfiguration.notes || "",
    cladding:
      isAtlasWarehouseEstimateProduct(productType)
        ? latestInput.cladding || builderConfiguration.cladding || builderConfiguration.sheetingProfile || lead?.cladding || "IBR"
        : latestInput.cladding || builderConfiguration.cladding || lead?.cladding || "None",
    claddingInstalled:
      typeof latestInput.claddingInstalled === "boolean"
        ? latestInput.claddingInstalled
        : String(lead?.installation || "").toLowerCase() === "installed",
    ...estimateServiceRequests(lead, latestInput),
    deliveryDistance: Number(latestInput.deliveryDistance || builderConfiguration.deliveryDistance || lead?.delivery_distance || getLeadDeliveryDistance(lead) || 0),
    transportTrips: Math.max(0, Number(latestInput.transportTrips || 0)),
    includeStructureLabour:
      typeof latestInput.includeStructureLabour === "boolean"
        ? latestInput.includeStructureLabour
        : false,
    includeSolarBrackets:
      typeof latestInput.includeSolarBrackets === "boolean"
        ? latestInput.includeSolarBrackets
        : true,
    includeTransport:
      typeof latestInput.includeTransport === "boolean"
        ? latestInput.includeTransport
        : false,
    steelFinish:
      latestInput.steelFinish ||
      builderConfiguration.steelFinish ||
      getLeadSteelFinish(lead) ||
      (isAtlasWarehouseEstimateProduct(productType) ? "ZAM" : "Galv"),
    sheetingProfile:
      latestInput.sheetingProfile ||
      builderConfiguration.sheetingProfile ||
      getLeadSheetingProfile(lead) ||
      (ATLAS_ALLOWED_SHEETING_PROFILES.includes(latestInput.cladding || builderConfiguration.cladding || lead?.cladding)
        ? latestInput.cladding || builderConfiguration.cladding || lead?.cladding
        : "IBR"),
    sheetingFinish:
      ATLAS_ALLOWED_SHEETING_FINISHES.includes(latestInput.sheetingFinish)
        ? latestInput.sheetingFinish
        : ATLAS_ALLOWED_SHEETING_FINISHES.includes(builderConfiguration.sheetingFinish)
          ? builderConfiguration.sheetingFinish
          : getLeadSheetingFinish(lead),
    sheetingColor:
      latestInput.sheetingColor ||
      builderConfiguration.sheetingColor ||
      getLeadSheetingColor(lead) ||
      "",
    gableMode:
      latestInput.gableMode
        ? normalizeAtlasSheetingMode(latestInput.gableMode)
        : builderConfiguration.gableMode
          ? normalizeAtlasSheetingMode(builderConfiguration.gableMode)
          : getLeadSheetingMode(lead),
    notes: estimate?.notes || "",
    estimateName: stripVersionSuffix(estimate?.title) || "",
    sourceSubmissionId:
      estimate?.source_submission_id ||
      latestInput.sourceSubmissionId ||
      lead?.builder_submission_id ||
      "",
    designReference:
      estimate?.design_reference ||
      latestInput.designReference ||
      lead?.design_reference ||
      lead?.builder_configuration?.designReference ||
      "",
  }

  return buildProductTypeAdjustedState(initialState, productType)
}

function buildDefaultEstimateTitle(previewTitle, productTypeLabel) {
  if (!productTypeLabel?.trim()) return previewTitle

  let output = String(previewTitle || "")
  INTERNAL_PRODUCT_LABELS.forEach((label) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    output = output.replace(new RegExp(escaped, "g"), productTypeLabel.trim())
  })
  return output
}

function buildEstimateRequestLabel(previewRequest, productTypeLabel) {
  if (!productTypeLabel?.trim()) return previewRequest

  let output = String(previewRequest || "")
  INTERNAL_PRODUCT_LABELS.forEach((label) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    output = output.replace(new RegExp(escaped, "g"), productTypeLabel.trim())
  })
  return output
}

function resolveEstimateTitle(formState, preview) {
  return (
    formState.estimateName?.trim() ||
    buildDefaultEstimateTitle(preview.summary.title, formState.productTypeLabel)
  ).trim()
}

function buildEditableLineItem(item, overrides = {}) {
  const quantity = Number(overrides.quantity ?? item.quantity ?? 0)
  const unitRate = Number(overrides.unitRate ?? item.unitRate ?? 0)
  const rawLabel = overrides.label ?? item.label
  const label = String(item.code || "").startsWith("SC-") ? cleanSolarCarportLineLabel(rawLabel) : rawLabel
  const unit = overrides.unit ?? item.unit
  const priceIncludesMarkup =
    typeof overrides.priceIncludesMarkup === "boolean"
      ? overrides.priceIncludesMarkup
      : Boolean(overrides.manual)
  const hasPricingOverride = Object.hasOwn(overrides, "quantity") || Object.hasOwn(overrides, "unitRate")
  const total = Object.hasOwn(overrides, "total")
    ? Number(overrides.total)
    : hasPricingOverride
      ? quantity * unitRate
      : Number(item.total ?? quantity * unitRate)
  return {
    id: overrides.id || item.code,
    code: item.code,
    label,
    quantity,
    unit,
    unitRate,
    total: roundMoney(total),
    originalQuantity: Number(item.quantity ?? 0),
    originalUnitRate: Number(item.unitRate ?? 0),
    originalUnit: item.unit,
    originalTotal: roundMoney(item.total ?? quantity * unitRate),
    manual: Boolean(overrides.manual),
    priceIncludesMarkup,
    userEdited: Boolean(overrides.userEdited),
    overrideReason: overrides.overrideReason || "",
  }
}

function applyMarkupToLineItem(item, markupMultiplier) {
  const quantity = Number(item.quantity ?? 0)
  const unitRate = Number(item.unitRate ?? 0)
  const baseTotal = Number(item.total ?? quantity * unitRate)

  if (item.priceIncludesMarkup) {
    return {
      ...item,
      unitRate: roundMoney(unitRate),
      total: roundMoney(baseTotal),
      priceIncludesMarkup: true,
    }
  }

  const sellTotal = roundMoney(baseTotal * markupMultiplier)
  const sellUnitRate = quantity > 0 ? roundMoney(sellTotal / quantity) : roundMoney(unitRate * markupMultiplier)

  return {
    ...item,
    unitRate: sellUnitRate,
    total: sellTotal,
    priceIncludesMarkup: true,
  }
}

function buildEditableLineItemsFromEstimate(previewLineItems, estimate, markupMultiplier) {
  const savedItems = Array.isArray(estimate?.line_items) ? estimate.line_items : []

  if (!Array.isArray(estimate?.line_items)) {
    return previewLineItems.map((item) =>
      buildEditableLineItem(applyMarkupToLineItem(item, markupMultiplier), {
        priceIncludesMarkup: true,
      })
    )
  }

  const previewByCode = new Map(previewLineItems.map((item) => [item.code, item]))

  return savedItems.map((savedItem) => {
    const previewItem = previewByCode.get(savedItem.code)

    if (previewItem) {
      return buildEditableLineItem(
        applyMarkupToLineItem(previewItem, markupMultiplier),
        {
          ...savedItem,
          priceIncludesMarkup: true,
          userEdited: true,
        }
      )
    }

    return buildEditableLineItem(savedItem, {
      ...savedItem,
      id: savedItem.id || savedItem.code,
      manual: true,
      priceIncludesMarkup: true,
      userEdited: true,
    })
  })
}

function estimatePricingSpecificationKey(input) {
  if (input.productType !== "Solar carport") return warehousePricingSpecificationKey(input)
  return JSON.stringify([
    input.productType, Number(input.width), Number(input.length), input.parkingRuns,
    input.scope, Number(input.deliveryDistance), Number(input.moduleCount), input.solarCarportSpec, input.applyStandardSchedule,
  ])
}

function hasLineItemOverrides(item, previewLabel) {
  if (!item.userEdited) return false

  return (
    Number(item.quantity) !== Number(item.originalQuantity) ||
    Number(item.unitRate) !== Number(item.originalUnitRate) ||
    item.unit !== item.originalUnit ||
    item.label !== previewLabel
  )
}

function openEstimateDocument(url) {
  if (!url || typeof window === "undefined") return
  const prefersSameTab =
    window.matchMedia?.("(max-width: 768px)").matches ||
    window.matchMedia?.("(pointer: coarse)").matches

  if (prefersSameTab) {
    window.location.href = url
    return
  }

  window.open(url, "_blank", "noopener,noreferrer")
}

function buildShareUrl(shareToken) {
  if (!shareToken || typeof window === "undefined") return ""
  return `${window.location.origin}/quotes/${shareToken}`
}

function buildEstimatePreviewUrl(estimateId) {
  if (!estimateId) return ""
  return `/kanban/estimates/${estimateId}`
}

function buildEstimatePdfUrl(estimateId) {
  if (!estimateId) return ""
  return `/api/estimates/${estimateId}/pdf`
}

function isLocalEstimateId(estimateId) {
  return String(estimateId || "").startsWith("local-")
}

function getNextEstimateVersion(estimates = []) {
  const maxVersion = estimates.reduce((highest, estimate) => {
    const version = Number(estimate?.version_no || 0)
    return Number.isFinite(version) ? Math.max(highest, version) : highest
  }, 0)

  return maxVersion + 1
}

function buildEstimateDraft({
  lead,
  versionNo,
  formState,
  preview,
  editableLineItems,
  subtotal,
  estimatedTotal,
  existingEstimate,
  saveMode = "new",
  quoteFamilyId = "original",
  quoteContext = {},
}) {
  return {
    id: existingEstimate?.id,
    lead,
    version_no: versionNo,
    product_type: normalizeAtlasProductType(formState.productType),
    product_type_display:
      normalizeAtlasProductType(formState.productTypeLabel?.trim()) ||
      normalizeAtlasProductType(formState.productType),
    title: `${resolveEstimateTitle(formState, preview)} V${versionNo}`,
    source_submission_id: formState.sourceSubmissionId || null,
    design_reference: formState.designReference || null,
    input_data: {
      ...preview.input,
      manufacturingCostSnapshot: createWarehouseAllowanceSnapshot(preview),
      quoteFamilyId,
      ...quoteContext,
      sku: preview.meta?.sku || null,
      familyCode: preview.meta?.productCode || null,
      pricingRelease:
        saveMode === "update" && formState.pricingRelease != null
          ? formState.pricingRelease
          : preview.meta?.pricingRevision ?? preview.meta?.pricingRelease ?? null,
      useCustomSize: formState.useCustomSize,
      productType: formState.productType,
      ...(formState.productType === "Solar carport" ? {
        solarCarportSpec: formState.solarCarportSpec,
        installationRequested: formState.installationRequested,
        deliveryRequested: formState.deliveryRequested,
      } : {}),
      productTypeLabel: formState.productTypeLabel?.trim() || formState.productType,
      preparedFor: formState.preparedFor?.trim() || getDefaultPreparedFor(lead),
      discountPercent: Math.min(100, Math.max(0, Number(formState.discountPercent) || 0)),
      sourceSubmissionId: formState.sourceSubmissionId || null,
      designReference: formState.designReference || null,
      structuralSystems: formState.structuralSystems || [],
      projectScope: formState.projectScope || "",
      internalSiteNotes: formState.internalSiteNotes || "",
      projectLocation: formState.projectLocation || "",
      province: formState.province || "",
      intendedUse: formState.intendedUse || "",
      projectStage: formState.projectStage || "",
      targetTimeline: formState.targetTimeline || "",
      clientNotes: formState.clientNotes || "",
      sheetingColor: formState.sheetingColor || "",
    },
    original_line_items: preview.lineItems,
    line_items: editableLineItems,
    subtotal,
    markup_multiplier: preview.pricing.markupMultiplier,
    total: estimatedTotal,
    notes: formState.notes,
    estimate_request: buildEstimateRequestLabel(
      preview.summary.estimateRequest,
      formState.productTypeLabel
    ),
    save_mode: saveMode,
    editSent: saveMode === "update" && canEditSentEstimate(existingEstimate),
    expectedUpdatedAt: existingEstimate?.updated_at,
    share_token: existingEstimate?.share_token,
  }
}

export default function EstimateDrawer({
  lead,
  estimates,
  onClose,
  onSaveEstimate,
  onEstimateDeleted,
  initialEstimate,
  returnToLead = false,
}) {
  const latestEstimate = useMemo(() => getLatestEstimate(estimates), [estimates])
  const initialEstimateId = initialEstimate?.id
  const [loadedEstimateId, setLoadedEstimateId] = useState(() => initialEstimateId || latestEstimate?.id || null)
  const initialEditRef = useRef(initialEstimateId)
  const loadedEstimate = useMemo(() => {
    if (!loadedEstimateId) return latestEstimate || null
    return estimates.find((estimate) => estimate.id === loadedEstimateId)
      || (initialEstimate?.id === loadedEstimateId ? initialEstimate : latestEstimate)
      || null
  }, [estimates, initialEstimate, latestEstimate, loadedEstimateId])
  const [formState, setFormState] = useState(() => buildInitialState(lead, latestEstimate))
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const [deletingEstimateId, setDeletingEstimateId] = useState(null)
  const [prefersSameTabPreview, setPrefersSameTabPreview] = useState(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [revisionMode, setRevisionMode] = useState(loadedEstimate ? "choose" : "new")
  const previousProductTypeRef = useRef(buildInitialState(lead, latestEstimate).productType)
  const previousPricingSpecificationRef = useRef(estimatePricingSpecificationKey(formState))
  const isSolarEstimate = isSolarEstimateProduct(formState.productType)
  const isSolarCarportEstimate = formState.productType === "Solar carport"
  const isGroundMountEstimate = formState.productType === "Solar ground mount"
  const isTrussEstimate = isTrussEstimateProduct(formState.productType)
  const isCustomProject = formState.productType === CUSTOM_ENGINEERED_PROJECT_TYPE
  const isASpec = isSolarCarportEstimate && formState.solarCarportSpec === "A"
  const solarServiceCodePrefix = isASpec ? "SC-A" : "SC"
  const installationServiceCode = isSolarCarportEstimate ? `${solarServiceCodePrefix}-INSTALL` : "atlas-installation"
  const deliveryServiceCode = isSolarCarportEstimate ? `${solarServiceCodePrefix}-DELIVERY` : "atlas-delivery"
  const serviceProductLabel = isSolarCarportEstimate ? "Solar carport" : "Warehouse"
  const hasRequestedServices = formState.installationRequested || formState.deliveryRequested
  const solarPricing = useSolarCarportEstimate({
    productType: isSolarCarportEstimate ? "Solar carport" : null,
    solarCarportSpec: formState.solarCarportSpec,
    width: formState.width,
    length: formState.length,
    parkingRuns: formState.parkingRuns,
    scope: formState.scope,
    deliveryDistance: formState.deliveryDistance,
    moduleCount: formState.moduleCount,
    quantity: 1,
  }, true)
  const needsSolarSchedule = !Array.isArray(loadedEstimate?.line_items)
    || estimatePricingSpecificationKey(buildInitialState(lead, loadedEstimate)) !== estimatePricingSpecificationKey(formState)
  const hasLegacyASchedule = isASpec && loadedEstimate?.input_data?.solarCarportSpec === "A"
    && loadedEstimate.line_items?.length > 0
    && !loadedEstimate.line_items.some(item => item.code?.startsWith("SC-A-"))
    && !formState.applyStandardSchedule
  const solarPricingPending = isSolarCarportEstimate && needsSolarSchedule
    && (hasLegacyASchedule || !solarPricing.estimate)
  const appliedSolarScheduleRef = useRef(null)
  const loadingFormRef = useRef(null)
  const preview = useMemo(() => {
    // Line items describe one priced unit. The estimate quantity is applied only
    // to the final sell total so changing it never rewrites edited line items.
    const unitPreview = solarPricing.estimate || calculateEstimateByProductType(formState.productType, {
      ...formState,
      quantity: 1,
    })
    const quantity = Math.max(1, Number(formState.quantity) || 1)
    const quantitySummary =
      quantity > 1 && !(isSolarCarportEstimate && formState.solarCarportSpec === "A")
        ? calculateEstimateByProductType(formState.productType, formState).summary
        : unitPreview.summary

    return {
      ...unitPreview,
      input: {
        ...unitPreview.input,
        quantity,
      },
      summary: quantitySummary,
    }
  }, [formState, isSolarCarportEstimate, solarPricing.estimate])
  const pricingSpecificationKey = estimatePricingSpecificationKey(formState)
  const [editableLineItems, setEditableLineItems] = useState(() =>
    buildEditableLineItemsFromEstimate(
      preview.lineItems,
      latestEstimate,
      preview.pricing.markupMultiplier
    )
  )

  useEffect(() => {
    setLoadedEstimateId(initialEstimateId || latestEstimate?.id || null)
  }, [lead?.id, latestEstimate?.id, initialEstimateId])

  useEffect(() => {
    const nextFormState = buildInitialState(lead, loadedEstimate)
    loadingFormRef.current = nextFormState
    setFormState(nextFormState)
    previousProductTypeRef.current = nextFormState.productType
    previousPricingSpecificationRef.current = estimatePricingSpecificationKey(nextFormState)
    appliedSolarScheduleRef.current = Array.isArray(loadedEstimate?.line_items)
      ? previousPricingSpecificationRef.current
      : null

    const nextPreview = calculateEstimateByProductType(nextFormState.productType, {
      ...nextFormState,
      quantity: 1,
    })
    setEditableLineItems(
      buildEditableLineItemsFromEstimate(
        nextFormState.productType === "Solar carport" && nextFormState.solarCarportSpec === "A" ? [] : nextPreview.lineItems,
        loadedEstimate,
        nextPreview.pricing.markupMultiplier
      )
    )
    setHasUnsavedChanges(false)
    const editRequestedDraft = initialEditRef.current && initialEditRef.current === loadedEstimate?.id
      && ["draft", "prepared"].includes(loadedEstimate.status) && !loadedEstimate.won_superseded_by
    if (loadedEstimate) initialEditRef.current = null
    const editSent = initialEstimate?.editSentInPlace && loadedEstimate?.id === initialEstimateId && canEditSentEstimate(loadedEstimate)
    setRevisionMode(editRequestedDraft || editSent ? "update" : loadedEstimate ? "choose" : "new")
  }, [lead, loadedEstimate, initialEstimate?.editSentInPlace, initialEstimateId])

  useEffect(() => {
    if (loadingFormRef.current && loadingFormRef.current !== formState) return
    loadingFormRef.current = null
    if (isSolarCarportEstimate && (hasLegacyASchedule || !solarPricing.estimate)) return
    const specificationKey = pricingSpecificationKey
    if (isSolarCarportEstimate && appliedSolarScheduleRef.current === specificationKey) return
    appliedSolarScheduleRef.current = isSolarCarportEstimate ? specificationKey : null
    const replaceSchedule = isSolarCarportEstimate && Boolean(formState.applyStandardSchedule)
      && JSON.parse(previousPricingSpecificationRef.current).at(-1) !== formState.applyStandardSchedule
    const reprice = (isAtlasWarehouseEstimateProduct(formState.productType) || isSolarCarportEstimate)
      && previousPricingSpecificationRef.current !== specificationKey
    previousPricingSpecificationRef.current = specificationKey
    setEditableLineItems((currentItems) => {
      const productTypeChanged = previousProductTypeRef.current !== formState.productType
      previousProductTypeRef.current = formState.productType

      if (productTypeChanged || replaceSchedule || currentItems.length === 0) {
        return preview.lineItems.map((item) =>
          buildEditableLineItem(applyMarkupToLineItem(item, preview.pricing.markupMultiplier), {
            priceIncludesMarkup: true,
          })
        )
      }

      const items = isSolarCarportEstimate
        ? currentItems.filter(item => {
            const isAllowance = item.code === "SC-WASTE" || item.code === "SC-FAB"
            const isUnpricedAnchor = item.code === "SC-ANC" && Number(item.unitRate) === 0
              && preview.lineItems.some(line => line.code === "SC-ANC" && line.unitRate > 0)
            return !(isAllowance && Number(item.unitRate) === 0) && !isUnpricedAnchor
          })
        : currentItems
      return reconcileEstimateItems(items,
        preview.lineItems.map(item => applyMarkupToLineItem(item, preview.pricing.markupMultiplier)), {
          buildItem: buildEditableLineItem,
          hasOverrides: hasLineItemOverrides,
          reprice,
          addMissing: isSolarCarportEstimate || isAtlasWarehouseEstimateProduct(formState.productType) || formState.productType === "Solar ground mount",
        })
    })
  }, [formState, isSolarCarportEstimate, hasLegacyASchedule, solarPricing.estimate, pricingSpecificationKey, preview.lineItems, preview.pricing.markupMultiplier])

  useEffect(() => {
    if (typeof window === "undefined") return

    const mobileMedia = window.matchMedia("(max-width: 768px)")
    const coarseMedia = window.matchMedia("(pointer: coarse)")

    const updatePreference = () => {
      setPrefersSameTabPreview(mobileMedia.matches || coarseMedia.matches)
    }

    updatePreference()
    mobileMedia.addEventListener?.("change", updatePreference)
    coarseMedia.addEventListener?.("change", updatePreference)

    return () => {
      mobileMedia.removeEventListener?.("change", updatePreference)
      coarseMedia.removeEventListener?.("change", updatePreference)
    }
  }, [])

  const nextVersion = getNextEstimateVersion(estimates)
  const canUpdateLoadedEstimate = Boolean(loadedEstimate?.id)
  const canEditLoadedDraft = canUpdateLoadedEstimate && ["draft", "prepared"].includes(loadedEstimate.status) && !loadedEstimate.won_superseded_by
  const editingSent = canEditSentEstimate(loadedEstimate)
  const canEditLoaded = canEditLoadedDraft || editingSent
  const sortedEstimates = useMemo(() => [...(estimates || [])].sort((a, b) => {
    const versionDiff = Number(b?.version_no || 0) - Number(a?.version_no || 0)
    if (versionDiff !== 0) return versionDiff

    const dateA = new Date(a?.created_at || 0).getTime()
    const dateB = new Date(b?.created_at || 0).getTime()
    return dateB - dateA
  }), [estimates])
  const subtotal = useMemo(
    () => roundMoney(editableLineItems.reduce((sum, item) => sum + Number(item.total || 0), 0)),
    [editableLineItems]
  )
  const estimateQuantity = Math.max(1, Number(formState.quantity) || 1)
  const grossSubtotal = roundMoney(subtotal * estimateQuantity)
  const discountPercent = Math.min(100, Math.max(0, Number(formState.discountPercent) || 0))
  const discountAmount = roundMoney(grossSubtotal * (discountPercent / 100))
  const estimatedTotal = roundMoney(grossSubtotal - discountAmount)
  const resolvedEstimateTitle = resolveEstimateTitle(formState, preview)
  const hasOverrides = editableLineItems.some(
    (item) =>
      item.manual ||
      item.label !== (item.manual ? item.label : preview.lineItems.find((base) => base.code === item.code)?.label) ||
      Number(item.quantity) !== Number(item.originalQuantity) ||
      Number(item.unitRate) !== Number(item.originalUnitRate) ||
      item.unit !== item.originalUnit
  )

  const handleChange = (field, value) => {
    setHasUnsavedChanges(true)
    setFormState((prev) => {
      const nextState =
        field === "productType"
          ? buildProductTypeAdjustedState(prev, value)
          : { ...prev, [field]: value }

      if ((field === "moduleCount" || field === "productType" || field === "groundMountRuns") && nextState.productType === "Solar ground mount") {
        return applyGroundMountDefaults(nextState)
      }

      if (nextState.productType === "Solar carport" && (field === "width" || field === "length")) {
        // The size controls describe one run and supersede the copied layout.
        delete nextState.parkingRuns
        nextState.moduleCount = getSolarCarportPanelCount(nextState.width, nextState.length)
      }

      return nextState
    })
  }

  const startAdditionalQuote = () => {
    if (revisionMode === "alternative") return
    setRevisionMode("alternative")
    setHasUnsavedChanges(true)

    if (!hasUnsavedChanges && isAtlasWarehouseEstimateProduct(formState.productType)) {
      // A separate warehouse quote starts at the catalogue price for its scope.
      setFormState(current => ({ ...current, quantity: 1, discountPercent: 0 }))
      setEditableLineItems(preview.lineItems.map(item =>
        buildEditableLineItem(applyMarkupToLineItem(item, preview.pricing.markupMultiplier), {
          priceIncludesMarkup: true,
        })
      ))
    }
  }

  const toggleStructuralSystem = (system) => {
    const current = Array.isArray(formState.structuralSystems) ? formState.structuralSystems : []
    handleChange(
      "structuralSystems",
      current.includes(system) ? current.filter((item) => item !== system) : [...current, system]
    )
  }

  const updateLineItem = (id, updates) => {
    setHasUnsavedChanges(true)
    setEditableLineItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item
        const nextItem = { ...item, ...updates }
        return {
          ...nextItem,
          quantity: Number(nextItem.quantity) || 0,
          unitRate: Number(nextItem.unitRate) || 0,
          total: roundMoney((Number(nextItem.quantity) || 0) * (Number(nextItem.unitRate) || 0)),
          userEdited: true,
        }
      })
    )
  }

  const addManualItem = ({ code, label, overrideReason } = {}) => {
    setHasUnsavedChanges(true)
    const id = code || `manual-${Date.now()}`
    setEditableLineItems((current) => [
      ...current,
      {
        id,
        code: code || id,
        label: label || "Manual line item",
        quantity: 1,
        unit: "item",
        unitRate: 0,
        total: 0,
        originalQuantity: 0,
        originalUnitRate: 0,
        originalUnit: "item",
        originalTotal: 0,
        manual: true,
        priceIncludesMarkup: true,
        userEdited: true,
        overrideReason: overrideReason || "Added manually",
      },
    ])
  }

  const addRequestedServiceItem = (code, label) => {
    if (editableLineItems.some((item) => item.code === code)) {
      scrollToEstimateSection("estimate-pricing")
      return
    }
    addManualItem({ code, label, overrideReason: isSolarCarportEstimate ? "Requested in Solar Carport Estimator submission" : "Requested in Warehouse Builder submission" })
    window.setTimeout(() => scrollToEstimateSection("estimate-pricing"), 0)
  }

  const removeLineItem = (id) => {
    setHasUnsavedChanges(true)
    setEditableLineItems((current) => current.filter((item) => item.id !== id))
  }

  const requestClose = () => {
    if (hasUnsavedChanges && !window.confirm("Close this estimate and discard unsaved changes?")) return
    onClose()
  }

  const loadEstimateVersion = (estimateId) => {
    if (estimateId === loadedEstimate?.id) return
    if (hasUnsavedChanges && !window.confirm("Load another estimate version and discard unsaved changes?")) return false
    setLoadedEstimateId(estimateId)
  }

  const deleteSavedEstimate = async (estimate) => {
    if (deletingEstimateId || isSaving) return
    const deletingLoaded = estimate.id === loadedEstimate?.id
    const warning = deletingLoaded && hasUnsavedChanges ? " Unsaved changes to this version will also be discarded." : ""
    if (!window.confirm(`Delete “${estimate.title}” permanently?${warning}`)) return

    setDeletingEstimateId(estimate.id)
    setSaveError("")
    try {
      if (!isLocalEstimateId(estimate.id)) {
        const params = new URLSearchParams({ id: estimate.id, leadId: lead.id })
        const response = await fetch(`/api/crm/estimate-versions?${params}`, {
          method: "DELETE",
          headers: await getOsAuthHeaders(),
        })
        const result = await response.json()
        if (!response.ok || result.deletedId !== estimate.id) {
          throw new Error(result.error || "The estimate could not be deleted.")
        }
      }
      onEstimateDeleted(estimate.id)
      if (deletingLoaded) setLoadedEstimateId(null)
    } catch (error) {
      setSaveError(error.message || "The estimate could not be deleted.")
    } finally {
      setDeletingEstimateId(null)
    }
  }

  const scrollToEstimateSection = (sectionId) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const handleCopyShareLink = async (shareToken) => {
    const shareUrl = buildShareUrl(shareToken)
    if (!shareUrl) return
    await navigator.clipboard.writeText(shareUrl)
  }

  const persistEstimate = async (draft) => {
    setSaveError("")
    try {
      const result = await onSaveEstimate(draft)
      if (!result?.id) throw new Error("The estimate was not saved. Your edits are still open; please check the reported error and retry.")
      return result
    } catch (error) {
      setSaveError(error.message || "The estimate could not be saved. Your edits are still open.")
      return null
    } finally {
      setIsSaving(false)
    }
  }

  const handleSave = async () => {
    setIsSaving(true)
    const savedEstimate = await persistEstimate(
      buildEstimateDraft({
        lead,
        versionNo: nextVersion,
        quoteContext: quoteCreationContext(revisionMode, loadedEstimate, () => crypto.randomUUID()),
        formState,
        preview,
        editableLineItems,
        subtotal: grossSubtotal,
        estimatedTotal,
      })
    )
    setIsSaving(false)

    if (savedEstimate) {
      setHasUnsavedChanges(false)
      onClose()
    }
  }

  const handleSaveAndOpen = async () => {
    setIsSaving(true)
    const savedEstimate = await persistEstimate(
      buildEstimateDraft({
        lead,
        versionNo: nextVersion,
        quoteContext: quoteCreationContext(revisionMode, loadedEstimate, () => crypto.randomUUID()),
        formState,
        preview,
        editableLineItems,
        subtotal: grossSubtotal,
        estimatedTotal,
      })
    )
    setIsSaving(false)

    if (savedEstimate?.id) {
      setHasUnsavedChanges(false)
      openEstimateDocument(
        isLocalEstimateId(savedEstimate.id)
          ? buildEstimatePreviewUrl(savedEstimate.id)
          : buildEstimatePdfUrl(savedEstimate.id)
      )
      if (!prefersSameTabPreview) {
        onClose()
      }
    }
  }

  const handleUpdateLoadedEstimate = async (openAfterSave = false) => {
    if (!canEditLoaded) return
    if (editingSent && !window.confirm(`Overwrite sent quote V${loadedEstimate.version_no}? This replaces the existing quote without creating a new version. Anyone using the shared link can see the changes. Previously downloaded PDFs stay unchanged. No email will be sent.`)) return

    setIsSaving(true)
    const savedEstimate = await persistEstimate(
      buildEstimateDraft({
        lead,
        versionNo: Number(loadedEstimate.version_no) || nextVersion,
        formState,
        preview,
        editableLineItems,
        subtotal: grossSubtotal,
        estimatedTotal,
        existingEstimate: loadedEstimate,
        quoteContext: quoteCreationContext("update", loadedEstimate),
        saveMode: "update",
      })
    )
    setIsSaving(false)

    if (savedEstimate?.id && openAfterSave) {
      setHasUnsavedChanges(false)
      openEstimateDocument(
        isLocalEstimateId(savedEstimate.id)
          ? buildEstimatePreviewUrl(savedEstimate.id)
          : buildEstimatePdfUrl(savedEstimate.id)
      )
      if (!prefersSameTabPreview) {
        onClose()
      }
      return
    }

    if (savedEstimate) {
      setHasUnsavedChanges(false)
      onClose()
    }
  }

  const needsChoice = loadedEstimate && revisionMode === "choose"
  const saveQuote = (openPdf) => {
    if (needsChoice || isSaving) return
    if (revisionMode === "update") return handleUpdateLoadedEstimate(openPdf)
    if (loadedEstimate && revisionMode === "new" && !window.confirm(
      `Save V${nextVersion} as a revision of “${loadedEstimate.title}”? Sending this revision can supersede earlier versions. For a different building, cancel and choose “Create an additional quote”.`
    )) return
    return openPdf ? handleSaveAndOpen() : handleSave()
  }

  return (
    <Transition.Root show={!!lead} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={requestClose}>
        <div className="fixed inset-0 bg-black/30" aria-hidden="true" />
        <div className="fixed inset-0 flex justify-end">
          <Transition.Child
            as="div"
            enter="transform transition ease-in-out duration-300"
            enterFrom="translate-x-full"
            enterTo="translate-x-0"
            leave="transform transition ease-in-out duration-200"
            leaveFrom="translate-x-0"
            leaveTo="translate-x-full"
          >
            <Dialog.Panel className="flex h-dvh w-screen max-w-full flex-col overflow-hidden bg-slate-50 shadow-2xl">
              <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <button type="button" aria-label={returnToLead ? "Back to lead" : "Back to CRM"} onClick={requestClose} className="flex shrink-0 items-center gap-2 rounded-lg p-2 text-sm font-semibold transition hover:bg-gray-100">
                      <ArrowLeft size={18} />
                      <span className="hidden sm:inline">{returnToLead ? "Back to lead" : "Back to CRM"}</span>
                    </button>
                    <div className="min-w-0">
                      <Dialog.Title className="text-base font-bold tracking-tight text-slate-950 sm:text-lg">
                        Estimate workspace
                      </Dialog.Title>
                      <p className="truncate text-sm text-slate-500">
                        {lead?.name} {lead?.last_name} · {canUpdateLoadedEstimate ? `Loaded version ${loadedEstimate?.version_no}` : `New version ${nextVersion}`}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2 overflow-x-auto">
                    {[
                      ["estimate-scope", "1. Scope"],
                      ["estimate-pricing", "2. Pricing"],
                      ...(sortedEstimates.length ? [["estimate-history", "3. History"]] : []),
                    ].map(([id, label]) => (
                      <button key={id} type="button" onClick={() => scrollToEstimateSection(id)} className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400">{label}</button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-slate-950 px-3 py-1.5 text-white">
                    <p className="text-xs text-slate-300">Excl. VAT</p><p className="text-sm font-bold tabular-nums">{formatCurrency(estimatedTotal)}</p>
                    {hasOverrides ? <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-amber-200">Adjusted</span> : null}
                  </div>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
                <div className="mx-auto grid max-w-[1680px] gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-start">
                  <section id="estimate-scope" aria-label="Estimate scope" className="min-w-0 scroll-mt-4 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  {loadedEstimate ? (
                    <section aria-label="Quote version and editing options" className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {sortedEstimates.length ? (
                      <select
                        value={loadedEstimate?.id || ""}
                        onChange={(event) => loadEstimateVersion(event.target.value)}
                        className="min-h-10 w-full min-w-0 sm:w-80 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700"
                        aria-label="Loaded estimate version"
                      >
                        {groupEstimateQuotes(sortedEstimates).map(group => <optgroup key={group.id} label={group.latest.title.replace(/\s+V\d+$/i, "")}>{group.versions.map(estimate => <option key={estimate.id} value={estimate.id}>V{estimate.version_no} · {estimate.title}{estimate.won_superseded_by ? " · Superseded" : estimate.status === "accepted" ? " · Accepted" : ""}</option>)}</optgroup>)}
                      </select>
                    ) : null}
                    {canUpdateLoadedEstimate ? (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" aria-pressed={revisionMode === "new"} onClick={() => setRevisionMode("new")} className={`min-h-9 rounded-xl border px-3 py-2 text-xs font-semibold ${revisionMode === "new" ? "border-[#0043f3] bg-blue-50 text-[#0043f3]" : "border-slate-200 text-slate-600"}`}>Revise this quote</button>
                        <button type="button" aria-pressed={revisionMode === "alternative"} onClick={startAdditionalQuote} className={`min-h-9 rounded-xl border px-3 py-2 text-xs font-semibold ${revisionMode === "alternative" ? "border-[#0043f3] bg-blue-50 text-[#0043f3]" : "border-slate-200 text-slate-600"}`}>Create an additional quote</button>
                        {canEditLoaded && <button type="button" aria-pressed={revisionMode === "update"} onClick={() => setRevisionMode("update")} className={`min-h-9 rounded-xl px-3 py-2 text-xs font-semibold ${revisionMode === "update" ? "bg-slate-100 text-slate-950" : "text-slate-500"}`}>{editingSent ? "Edit existing quote" : "Edit draft"} V{loadedEstimate.version_no}</button>}
                      </div>
                    ) : null}
                  </div>
              <p role="status" className="mt-2 text-xs leading-5 text-slate-600">
                {needsChoice ? "Different building? Create an additional quote. Choose a revision only for changes to the same quote."
                  : revisionMode === "alternative" ? "This quote can be accepted independently. Check the title, quantities, services and prices before saving."
                  : revisionMode === "update" ? `Updating V${loadedEstimate.version_no} in place.${editingSent ? " The shared quote will change without another email." : ""}`
                  : `Revising “${loadedEstimate.title}”. Sending this revision can supersede earlier versions.`}
              </p>
                    </section>
                  ) : null}
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Scope</p>
                    <h2 className="mt-1 text-xl font-bold text-slate-950">Define what we are pricing</h2>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Product type</label>
                    <select
                      value={formState.productType}
                      onChange={(event) => handleChange("productType", event.target.value)}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                    >
                      {ESTIMATE_PRODUCT_TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-sm font-semibold text-slate-900">Prepared for</label>
                        <input
                          type="text"
                          value={formState.preparedFor}
                          onChange={(event) => handleChange("preparedFor", event.target.value)}
                          placeholder="Customer or organisation name"
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                          Controls the customer name shown on this estimate without changing the CRM lead.
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-900">Document title</label>
                        <input
                          type="text"
                          value={formState.estimateName}
                          onChange={(event) => handleChange("estimateName", event.target.value)}
                          placeholder={resolvedEstimateTitle}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                          This is the heading that will appear on the estimate. Leave it blank to use the suggested title.
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Product / scope label</label>
                        <input
                          type="text"
                          value={formState.productTypeLabel}
                          onChange={(event) => handleChange("productTypeLabel", event.target.value)}
                          placeholder={formState.productType}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                          Used in the project details and scope wording. It does not replace the document title above.
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 border-l-2 border-emerald-500 bg-emerald-50 px-4 py-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-700">Estimate heading</p>
                      <p className="mt-1 text-sm font-semibold text-slate-950">{resolvedEstimateTitle}</p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    {!isSolarEstimate && !isTrussEstimate && !isCustomProject && !isAtlasWarehouseEstimateProduct(formState.productType) ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleChange("useCustomSize", false)}
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            !formState.useCustomSize
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          Catalog sizes
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChange("useCustomSize", true)}
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            formState.useCustomSize
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          Custom request
                        </button>
                      </div>
                    ) : null}

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-sm font-medium text-slate-700">
                          {isTrussEstimate ? "Span" : isGroundMountEstimate ? "Calculated width" : isSolarEstimate ? "Width / span" : "Width"}
                        </label>
                        {isGroundMountEstimate ? (
                          <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                            {formState.groundMountRuns?.length ? "See individual runs below" : `${formState.width}m`}
                          </div>
                        ) : isAtlasWarehouseEstimateProduct(formState.productType) ? (
                          <select
                            value={formState.width}
                            onChange={(event) => handleChange("width", Number(event.target.value))}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          >
                            {ATLAS_ALLOWED_WIDTHS.map((option) => (
                              <option key={option} value={option}>{option}m</option>
                            ))}
                          </select>
                        ) : isSolarCarportEstimate ? (
                          <select
                            value={formState.width}
                            onChange={(event) => handleChange("width", Number(event.target.value))}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          >
                            {SOLAR_CARPORT_WIDTH_OPTIONS.map((option) => (
                              <option key={option} value={option}>
                                {option}m · {option === 2.75 ? "single car" : `${Math.round(option / 2.75)} cars`}
                              </option>
                            ))}
                          </select>
                        ) : formState.useCustomSize || isSolarEstimate || isTrussEstimate ? (
                          <input
                            type="number"
                            min="0.1"
                            step="0.1"
                            value={formState.width}
                            onChange={(event) =>
                              handleChange("width", Math.max(0.1, Number(event.target.value) || 0.1))
                            }
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          />
                        ) : (
                          <select
                            value={formState.width}
                            onChange={(event) => handleChange("width", Number(event.target.value))}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          >
                            {WAREHOUSE_WIDTH_OPTIONS.map((option) => (
                              <option key={option} value={option}>
                                {option}m
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700">
                          {isTrussEstimate ? "Building length" : isGroundMountEstimate ? "Calculated length" : isSolarEstimate ? "Length" : "Length / depth"}
                        </label>
                        {isGroundMountEstimate ? (
                          <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                            {formState.groundMountRuns?.length ? "6m per run" : `${formState.length}m`}
                          </div>
                        ) : isAtlasWarehouseEstimateProduct(formState.productType) ? (
                          <select
                            value={formState.length}
                            onChange={(event) => handleChange("length", Number(event.target.value))}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          >
                            {ATLAS_ALLOWED_LENGTHS.map((option) => (
                              <option key={option} value={option}>{option}m</option>
                            ))}
                          </select>
                        ) : isSolarCarportEstimate ? (
                          <select
                            value={formState.length}
                            onChange={(event) => handleChange("length", Number(event.target.value))}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          >
                            <option value={6}>6m · single row</option>
                            <option value={12}>12m · double row</option>
                          </select>
                        ) : formState.useCustomSize || isSolarEstimate || isTrussEstimate ? (
                          <input
                            type="number"
                            min="0.1"
                            step="0.1"
                            value={formState.length}
                            onChange={(event) =>
                              handleChange("length", Math.max(0.1, Number(event.target.value) || 0.1))
                            }
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          />
                        ) : (
                          <select
                            value={formState.length}
                            onChange={(event) => handleChange("length", Number(event.target.value))}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          >
                            {WAREHOUSE_LENGTH_OPTIONS.map((option) => (
                              <option key={option} value={option}>
                                {option}m
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                    {isAtlasWarehouseEstimateProduct(formState.productType) ? (
                      <div className="mt-4">
                        <label className="block text-sm font-medium text-slate-700">Structural steel</label>
                        <select
                          value={formState.steelFinish}
                          onChange={(event) => handleChange("steelFinish", event.target.value)}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        >
                          <option value="Mild">Mild steel</option>
                          <option value="ZAM">ZAM</option>
                          <option value="Galv">Galvanised</option>
                        </select>
                        <p className="mt-1 text-xs text-slate-500">The selected finish updates the Atlas price and is shown in the quotation.</p>
                      </div>
                    ) : null}
                  </div>

                  {isCustomProject ? (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">Engineering review required</p>
                          <h3 className="mt-1 text-lg font-bold text-slate-950">Custom project brief</h3>
                          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">This scope is not connected to a standard Atlas BOM. Add reviewed pricing as manual line items below.</p>
                        </div>
                        <span className="w-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Custom scope</span>
                      </div>
                      <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-sm font-medium text-slate-700">Panel / module count (if applicable)</label>
                          <input type="number" min="0" step="1" value={formState.moduleCount} onChange={(event) => handleChange("moduleCount", Math.max(0, Math.round(Number(event.target.value) || 0)))} className="mt-1 block w-full rounded-md border-gray-300 shadow-sm" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-slate-700">Structural systems</label>
                          <div className="mt-1 flex min-h-10 flex-wrap gap-2">
                            {["LSF", "CFLC", "Structural steel", "Other"].map((system) => {
                              const selected = formState.structuralSystems?.includes(system)
                              return <button key={system} type="button" onClick={() => toggleStructuralSystem(system)} className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${selected ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-600"}`}>{system}</button>
                            })}
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-sm font-medium text-slate-700">Project scope</label>
                          <textarea rows={3} value={formState.projectScope} onChange={(event) => handleChange("projectScope", event.target.value)} placeholder="Describe the structure, arrangement, interfaces and included work." className="mt-1 block w-full rounded-md border-gray-300 shadow-sm" />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {isTrussEstimate ? (
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Roof style</label>
                        <select
                          value={formState.roofStyle}
                          onChange={(event) => handleChange("roofStyle", event.target.value)}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        >
                          {TRUSS_ROOF_STYLE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Roof pitch (°)</label>
                        <input
                          type="number"
                          min="1"
                          step="0.5"
                          value={formState.roofPitch}
                          onChange={(event) =>
                            handleChange("roofPitch", Math.max(1, Number(event.target.value) || 1))
                          }
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Truss spacing (m)</label>
                        <input
                          type="number"
                          min="0.1"
                          step="0.1"
                          value={formState.trussSpacing}
                          onChange={(event) =>
                            handleChange("trussSpacing", Math.max(0.1, Number(event.target.value) || 0.1))
                          }
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-sm font-medium text-slate-700">
                          {isGroundMountEstimate ? "Estimate basis" : isSolarEstimate ? "Clearance height" : "Height"}
                        </label>
                        {isGroundMountEstimate ? (
                          <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                            Structure-only baseline
                          </div>
                        ) : isSolarCarportEstimate ? (
                          <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                            2.44m low edge · 2.95m high edge
                          </div>
                        ) : (
                          <input
                            type="number"
                            min="0.1"
                            step="0.1"
                            value={formState.wallHeight}
                            onChange={(event) =>
                              handleChange("wallHeight", Math.max(0.1, Number(event.target.value) || 0.1))
                            }
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Quantity</label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={formState.quantity}
                          onChange={(event) => handleChange("quantity", Math.max(1, Number(event.target.value) || 1))}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                      </div>
                    </div>
                  )}

                  {isTrussEstimate ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Quantity</label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={formState.quantity}
                          onChange={(event) => handleChange("quantity", Math.max(1, Number(event.target.value) || 1))}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700">
                          Delivery distance (km)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={formState.deliveryDistance}
                          onChange={(event) =>
                            handleChange("deliveryDistance", Number(event.target.value) || 0)
                          }
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                      </div>
                    </div>
                  ) : null}

                  {!isTrussEstimate ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {isAtlasWarehouseEstimateProduct(formState.productType) ? (
                      <>
                        <div>
                          <label className="block text-sm font-medium text-slate-700">Sheeting coverage</label>
                          <select
                            value={formState.gableMode}
                            onChange={(event) => handleChange("gableMode", event.target.value)}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                          >
                            {ATLAS_WAREHOUSE_SHEETING_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </div>
                        {formState.gableMode !== "structure_only" ? (
                          <div>
                            <label className="block text-sm font-medium text-slate-700">Sheeting profile</label>
                            <select
                              value={formState.sheetingProfile}
                              onChange={(event) => handleChange("sheetingProfile", event.target.value)}
                              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                            >
                              {ATLAS_ALLOWED_SHEETING_PROFILES.map((option) => (
                                <option key={option} value={option}>{option}</option>
                              ))}
                            </select>
                          </div>
                        ) : null}
                        {formState.gableMode !== "structure_only" ? (
                          <div>
                            <label className="block text-sm font-medium text-slate-700">Sheeting finish</label>
                            <select
                              value={formState.sheetingFinish}
                              onChange={(event) => handleChange("sheetingFinish", event.target.value)}
                              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                            >
                              <option value="galvanised">Galvanised</option>
                              <option value="chromadek">Chromadek colour</option>
                            </select>
                          </div>
                        ) : null}
                        {formState.gableMode !== "structure_only" && formState.sheetingFinish === "chromadek" ? (
                          <div>
                            <label className="block text-sm font-medium text-slate-700">Chromadek colour</label>
                            <select
                              value={formState.sheetingColor}
                              onChange={(event) => handleChange("sheetingColor", event.target.value)}
                              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                            >
                              <option value="">Colour to confirm</option>
                              {WAREHOUSE_SHEETING_COLORS.filter((option) => option.value !== "galvanised").map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                              ))}
                            </select>
                          </div>
                        ) : null}
                      </>
                    ) : !isSolarEstimate ? (
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Cladding</label>
                        <select
                          value={formState.cladding}
                          onChange={(event) => handleChange("cladding", event.target.value)}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        >
                          {WAREHOUSE_CLADDING_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Module count</label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={formState.moduleCount}
                          disabled={isGroundMountEstimate && Boolean(formState.groundMountRuns?.length)}
                          onChange={(event) =>
                            handleChange("moduleCount", Math.max(0, Number(event.target.value) || 0))
                          }
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                      </div>
                    )}
                    {!isAtlasWarehouseEstimateProduct(formState.productType) ? <div>
                      <label className="block text-sm font-medium text-slate-700">
                        {isGroundMountEstimate ? "Calculated layout" : "Delivery distance (km)"}
                      </label>
                      {isGroundMountEstimate ? (
                        <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                          {preview.totals?.bayCount || 0} bay{preview.totals?.bayCount === 1 ? "" : "s"} · {preview.totals?.pricedPanels || 0} priced panels
                        </div>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          value={formState.deliveryDistance}
                          onChange={(event) =>
                            handleChange("deliveryDistance", Number(event.target.value) || 0)
                          }
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
                        />
                      )}
                    </div> : null}
                  </div>
                  ) : null}

                  {isSolarCarportEstimate ? (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-slate-700">
                      <label className="block font-semibold text-slate-900">
                        Solar carport specification
                        <select className="mt-1 block w-full rounded-md border-slate-300 bg-white" value={formState.solarCarportSpec}
                          onChange={event => {
                            if (editableLineItems.length && !window.confirm("Replace the current line items with the selected specification’s schedule?")) return
                            setHasUnsavedChanges(true)
                            setFormState(current => ({
                              ...current,
                              solarCarportSpec: event.target.value,
                              applyStandardSchedule: (current.applyStandardSchedule || 0) + 1,
                            }))
                          }}>
                          <option value="B">B-spec · Atlas builder pricing</option>
                          <option value="A">A-spec · Planted columns</option>
                        </select>
                      </label>
                      {isASpec ? (
                        <>
                          <p className="mt-2">A-spec prices single-sided runs in two-space bays.</p>
                          <button type="button" className="mt-2 font-semibold text-blue-700 underline" onClick={() => {
                            if (editableLineItems.length && !window.confirm("Replace the current line items with the standard A-spec schedule?")) return
                            handleChange("applyStandardSchedule", (formState.applyStandardSchedule || 0) + 1)
                          }}>Apply standard A-spec schedule</button>
                        </>
                      ) : <p className="mt-2">B-spec uses the Atlas builder schedule. Changing the priced layout recalculates standard rows.</p>}
                    </div>
                  ) : null}

                  {isSolarCarportEstimate && solarPricingPending ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                      {hasLegacyASchedule ? "Apply the standard A-spec schedule before saving a pricing change to this manual quote." : solarPricing.error || "Loading current OS solar-carport pricing…"}
                    </div>
                  ) : null}

                  {isGroundMountEstimate ? (
                    <>
                      <GroundMountRunFields runs={formState.groundMountRuns || []} onChange={(runs) => handleChange("groundMountRuns", runs)} />
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                        This CRM estimate now follows the same panel-count pricing logic as the public
                        ground mount estimator. Panel count drives the layout automatically, ZAM steel is
                        standard, and the quote starts from a structure-only baseline for faster pricing.
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-sm font-medium text-slate-700">Steel finish</label>
                          <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                            ZAM
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-slate-700">Hardware basis</label>
                          <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900">
                            Structure only by default
                          </div>
                        </div>
                      </div>
                    </>
                  ) : null}

                  {!isSolarEstimate && preview.summary.layoutNote ? (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                      {preview.summary.layoutNote}
                    </div>
                  ) : null}

                  {isAtlasWarehouseEstimateProduct(formState.productType) ? (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-800">
                      <p className="font-semibold text-blue-950">Original client brief</p>
                      <div className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                        <p><span className="font-medium">Site:</span> {[formState.projectLocation, formState.province].filter(Boolean).join(", ") || "Not supplied"}</p>
                        <p><span className="font-medium">Intended use:</span> {formState.intendedUse || "Not supplied"}</p>
                        <p><span className="font-medium">Project stage:</span> {formState.projectStage || "Not supplied"}</p>
                        <p><span className="font-medium">Target timeline:</span> {formState.targetTimeline || "Not supplied"}</p>
                        {formState.sheetingFinish === "chromadek" ? (
                          <p><span className="font-medium">Selected colour:</span> {WAREHOUSE_SHEETING_COLORS.find((option) => option.value === formState.sheetingColor)?.label || "To confirm"}</p>
                        ) : null}
                      </div>
                      {formState.clientNotes ? (
                        <div className="mt-3 rounded-xl border border-blue-200 bg-white px-3 py-2">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-700">Client notes</p>
                          <p className="mt-1 whitespace-pre-wrap leading-5">{formState.clientNotes}</p>
                        </div>
                      ) : null}
                      <p className="mt-2 text-xs text-blue-700">For estimate preparation only. This brief is not printed on the customer quote.</p>
                    </div>
                  ) : null}

                  {isAtlasWarehouseEstimateProduct(formState.productType) || (isSolarCarportEstimate && hasRequestedServices) ? (
                    <div className={`rounded-xl border px-4 py-3 text-sm ${hasRequestedServices ? "border-amber-300 bg-amber-50 text-amber-950" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
                      {hasRequestedServices ? (
                        <>
                          <p className="font-semibold">Client requested additional services in the {isSolarCarportEstimate ? "Solar Carport Estimator" : "Warehouse Builder"}</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {formState.installationRequested ? (
                              <button type="button" onClick={() => addRequestedServiceItem(installationServiceCode, `${serviceProductLabel} installation`)} className="rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:border-amber-500">
                                {editableLineItems.some((item) => item.code === installationServiceCode) ? "Installation added" : "+ Add installation line item"}
                              </button>
                            ) : null}
                            {formState.deliveryRequested ? (
                              <button type="button" onClick={() => addRequestedServiceItem(deliveryServiceCode, `${serviceProductLabel} delivery`)} className="rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:border-amber-500">
                                {editableLineItems.some((item) => item.code === deliveryServiceCode) ? "Delivery added" : "+ Add delivery line item"}
                              </button>
                            ) : null}
                          </div>
                          <p className="mt-2 text-xs leading-5 text-amber-800">Add the applicable sell prices to the new line items before sending the quote.{formState.deliveryRequested && formState.deliveryDistance > 0 ? ` Submitted distance: ${formState.deliveryDistance} km.` : ""}</p>
                        </>
                      ) : "Installation and delivery are reviewed and quoted separately."}
                    </div>
                  ) : null}

                  {!isAtlasWarehouseEstimateProduct(formState.productType) && !isGroundMountEstimate ? (
                    <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={isASpec ? formState.scope === "supply_install" : formState.claddingInstalled}
                        onChange={(event) => isASpec
                          ? handleChange("scope", event.target.checked ? "supply_install" : "supply_only")
                          : handleChange("claddingInstalled", event.target.checked)}
                      />
                      {isTrussEstimate
                        ? "Include installation"
                        : isSolarEstimate
                          ? "Include installation and site assembly"
                          : "Include installation for the structure"}
                    </label>
                  ) : null}

                  <details className="group rounded-2xl border border-slate-200 bg-white" open={isCustomProject || undefined}>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 sm:px-5">
                      <div><p className="font-semibold text-slate-950">Notes, assumptions and site information</p><p className="mt-1 text-xs text-slate-500">Keep internal site context separate from wording shown to the customer.</p></div>
                      <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
                    </summary>
                    <div className="grid gap-4 border-t border-slate-200 p-4 sm:grid-cols-2 sm:p-5">
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Internal site notes</label>
                        <textarea rows={4} value={formState.internalSiteNotes} onChange={(event) => handleChange("internalSiteNotes", event.target.value)} placeholder="Access, ground conditions, constraints, contacts or information still required..." className="mt-1 block w-full rounded-md border-gray-300 shadow-sm" />
                        <p className="mt-1 text-xs text-slate-500">Stored with the estimate for Smart Steel only. Not printed on the quote.</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700">Customer-facing quote notes</label>
                        <textarea rows={4} value={formState.notes} onChange={(event) => handleChange("notes", event.target.value)} placeholder="Scope assumptions, inclusions, exclusions or qualifications for this estimate..." className="mt-1 block w-full rounded-md border-gray-300 shadow-sm" />
                        <p className="mt-1 text-xs text-slate-500">Included in the Project Notes section of the estimate and PDF.</p>
                      </div>
                    </div>
                  </details>

                  </section>

                  <section id="estimate-pricing" aria-label="Estimate pricing" className="min-w-0 scroll-mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Sell total excl. VAT</p>
                        <p className="mt-2 text-3xl font-bold text-slate-950">
                          {formatCurrency(estimatedTotal)}
                        </p>
                      </div>
                      <div className="text-sm text-slate-500 sm:text-right">
                        <p>Current line-item total: {formatCurrency(subtotal)}</p>
                        {estimateQuantity > 1 ? <p>Quantity: {estimateQuantity}</p> : null}
                        {discountPercent > 0 ? <p>Subtotal before discount: {formatCurrency(grossSubtotal)}</p> : null}
                        <p>Prices shown include margin</p>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                          Discount percentage
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={formState.discountPercent}
                          onChange={(event) =>
                            handleChange(
                              "discountPercent",
                              Math.min(100, Math.max(0, Number(event.target.value) || 0))
                            )
                          }
                          className="mt-2 block w-full rounded-md border-gray-300 text-sm shadow-sm sm:max-w-[180px]"
                        />
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                          Applied after quantity to the estimate subtotal. Line-item rates remain unchanged.
                        </p>
                      </div>
                      <div className="text-sm sm:text-right">
                        <p className="text-slate-500">Discount</p>
                        <p className="mt-1 font-semibold text-emerald-700">-{formatCurrency(discountAmount)}</p>
                      </div>
                    </div>

                    <p className="mt-4 text-sm font-medium text-slate-900">Line items</p>

                    {isAtlasWarehouseEstimateProduct(formState.productType) ? (
                      <p className="mt-3 text-xs leading-5 text-slate-500">Changing the size, steel or sheeting automatically refreshes standard quantities and prices, including any edited standard rows. Separate manual items and your discount are retained. Save the estimate to keep your changes.</p>
                    ) : null}

                    <div className="mt-4 space-y-3">
                      {editableLineItems.map((item) => {
                        const isOverridden =
                          item.manual ||
                          Number(item.quantity) !== Number(item.originalQuantity) ||
                          Number(item.unitRate) !== Number(item.originalUnitRate) ||
                          item.label !==
                            (preview.lineItems.find((base) => base.code === item.code)?.label || item.label)

                        return (
                          <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-4">
                            <div className="grid gap-3 sm:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,0.8fr))_auto]">
                              <div>
                                <label className="block text-xs font-medium uppercase tracking-wide text-slate-500">
                                  Item
                                </label>
                                <input
                                  type="text"
                                  value={item.label}
                                  onChange={(event) => updateLineItem(item.id, { label: event.target.value })}
                                  className="mt-1 block w-full rounded-md border-gray-300 text-sm shadow-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium uppercase tracking-wide text-slate-500">
                                  Qty
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={isSolarCarportEstimate ? compactEstimateNumber(item.quantity) : item.quantity}
                                  onChange={(event) =>
                                    updateLineItem(item.id, { quantity: event.target.value })
                                  }
                                  className="mt-1 block w-full rounded-md border-gray-300 text-sm shadow-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium uppercase tracking-wide text-slate-500">
                                  Unit
                                </label>
                                <input
                                  type="text"
                                  value={item.unit}
                                  onChange={(event) => updateLineItem(item.id, { unit: event.target.value })}
                                  className="mt-1 block w-full rounded-md border-gray-300 text-sm shadow-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium uppercase tracking-wide text-slate-500">
                                  Unit rate
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={isSolarCarportEstimate ? compactEstimateNumber(item.unitRate) : item.unitRate}
                                  onChange={(event) =>
                                    updateLineItem(item.id, { unitRate: event.target.value })
                                  }
                                  className="mt-1 block w-full rounded-md border-gray-300 text-sm shadow-sm"
                                />
                              </div>
                              <div className="flex items-end justify-end">
                                {(item.manual || editableLineItems.length > 1) && (
                                  <button
                                    type="button"
                                    onClick={() => removeLineItem(item.id)}
                                    className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 transition hover:bg-red-100"
                                    title="Remove line item"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
                              <div>
                                <label className="block text-xs font-medium uppercase tracking-wide text-slate-500">
                                  Override reason
                                </label>
                                <input
                                  type="text"
                                  value={item.overrideReason}
                                  onChange={(event) =>
                                    updateLineItem(item.id, { overrideReason: event.target.value })
                                  }
                                  placeholder={item.manual ? "Why was this added?" : "Why was this changed?"}
                                  className="mt-1 block w-full rounded-md border-gray-300 text-sm shadow-sm"
                                />
                                {item.manual && item.priceIncludesMarkup && (
                                  <p className="mt-1 text-xs text-slate-500">
                                    Manual items are treated as final sell prices and are not marked up again.
                                  </p>
                                )}
                              </div>
                              <div className="text-left md:text-right">
                                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                  Line total
                                </p>
                                <p className="mt-1 text-sm font-semibold text-slate-900">
                                  {formatCurrency(item.total)}
                                </p>
                                {isOverridden && !item.manual && (
                                  <p className="mt-1 text-xs text-amber-600">
                                    Base: {formatCurrency(item.originalTotal)}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() => addManualItem()}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:w-auto"
                      >
                        <Plus size={16} />
                        Add manual item
                      </button>
                    </div>
                  </section>

                  <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-600 xl:col-span-2">
                    {canUpdateLoadedEstimate
                      ? "Choose Revise this quote for a scope change, or Create an additional quote for more work. Accepted versions remain in history."
                      : "This estimate will save as Prepared, update the lead quote value, and log the activity in the CRM. The lead moves to Quoted only after the send is recorded."}
                    {hasOverrides && (
                      <span className="mt-2 block text-amber-700">
                        This revision includes manual line-item adjustments.
                      </span>
                    )}
                  </div>

                  {sortedEstimates.length > 0 && (
                    <div id="estimate-history" className="scroll-mt-4 rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-2">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium text-slate-900">Saved estimate versions</p>
                          <p className="mt-1 text-sm text-slate-500">
                            Select a version to load it in the editor. Unsent versions can be deleted.
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 space-y-3">
                        {sortedEstimates.map((estimate) => {
                          const canGeneratePdf = !isLocalEstimateId(estimate.id)
                          const isLoaded = estimate.id === loadedEstimate?.id
                          const canDelete = ["draft", "prepared"].includes(estimate.status) && !estimate.sent_at

                          return (
                          <div
                            key={estimate.id}
                            className={`relative flex flex-col gap-3 rounded-xl border px-4 py-3 transition hover:border-slate-400 sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${
                              isLoaded
                                ? "border-slate-900 bg-slate-100"
                                : "border-slate-200 bg-slate-50"
                            }`}
                          >
                            <button
                              type="button"
                              aria-label={`Load ${estimate.title} in the editor`}
                              disabled={Boolean(deletingEstimateId) || isSaving}
                              onClick={() => {
                                if (loadEstimateVersion(estimate.id) !== false) scrollToEstimateSection("estimate-scope")
                              }}
                              className="absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                            />
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{estimate.title}</p>
                              <p className="mt-1 text-xs text-slate-500">
                                Version {estimate.version_no} · {formatCurrency(estimate.total || 0)}
                              </p>
                              {isLoaded ? (
                                <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-700">
                                  Loaded in editor
                                </p>
                              ) : null}
                            </div>
                            {canGeneratePdf ? (
                              <button
                                type="button"
                                onClick={() => openEstimateDocument(buildEstimatePdfUrl(estimate.id))}
                                className="relative inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:w-auto"
                              >
                                {solarPricingPending && <span>{solarPricing.error || "Loading OS pricing…"}</span>}
                  <Printer size={16} />
                                Open PDF
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => openEstimateDocument(buildEstimatePreviewUrl(estimate.id))}
                              className="relative inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:w-auto"
                            >
                              <Printer size={16} />
                              Preview Quote
                            </button>
                            {estimate.share_token ? (
                              <button
                                type="button"
                                onClick={() => handleCopyShareLink(estimate.share_token)}
                                className="relative inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:w-auto"
                              >
                                <Link2 size={16} />
                                Copy Share Link
                              </button>
                            ) : null}
                            {canDelete && onEstimateDeleted ? (
                              <button
                                type="button"
                                aria-label={`Delete ${estimate.title}`}
                                disabled={Boolean(deletingEstimateId) || isSaving}
                                onClick={() => deleteSavedEstimate(estimate)}
                                className="relative inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 sm:w-auto"
                              >
                                <Trash2 size={16} />
                                {deletingEstimateId === estimate.id ? "Deleting…" : "Delete"}
                              </button>
                            ) : null}
                          </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 sm:py-4">
                {saveError ? <p role="alert" className="mx-auto mb-3 max-w-5xl rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{saveError}</p> : null}
                <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                {loadedEstimate ? (
                  <select aria-label="How to save this quote" value={revisionMode} disabled={isSaving}
                    onChange={event => event.target.value === "alternative" ? startAdditionalQuote() : setRevisionMode(event.target.value)}
                    className={`min-h-10 max-w-full rounded-xl border px-3 text-sm font-semibold ${needsChoice ? "border-amber-400 bg-amber-50 text-amber-950" : "border-slate-300 bg-white text-slate-800"}`}>
                    <option value="choose" disabled>Choose how to save…</option>
                    <option value="alternative">Separate quote · V{nextVersion}</option>
                    <option value="new">Revision of V{loadedEstimate.version_no} → V{nextVersion}</option>
                    {canEditLoaded && <option value="update">Update V{loadedEstimate.version_no} in place</option>}
                  </select>
                ) : <div className="hidden text-xs text-slate-500 sm:block">
                  {hasUnsavedChanges ? "Unsaved changes" : revisionMode === "update" ? `Updating version ${loadedEstimate?.version_no}` : `Saving as version ${nextVersion}`}
                </div>}
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={requestClose}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => saveQuote(true)}
                  disabled={Boolean(needsChoice) || isSaving || Boolean(deletingEstimateId) || solarPricingPending}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Printer size={16} />
                  {isSaving ? "Saving..." : "Save & open PDF"}
                </button>
                <button
                  type="button"
                  onClick={() => saveQuote(false)}
                  disabled={Boolean(needsChoice) || isSaving || Boolean(deletingEstimateId) || solarPricingPending}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save size={16} />
                  {isSaving ? "Saving..." : needsChoice ? "Save quote" : revisionMode === "update" ? `Update V${loadedEstimate?.version_no}` : revisionMode === "alternative" ? `Save additional quote V${nextVersion}` : loadedEstimate ? `Save revision V${nextVersion}` : `Save quote V${nextVersion}`}
                </button>
                </div>
                </div>
              </div>
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition.Root>
  )
}
