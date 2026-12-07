"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { AlertTriangle, ArrowUpRight, Check, ChevronDown, ChevronUp, Download, FileText, Package, Ruler, Save, Scale, Search, SlidersHorizontal, Truck } from "lucide-react"
import { getOsAuthHeaders } from "../../lib/osClientAuth"
import { getAtlasProduct, withAtlasProduct } from "../../lib/atlasProductRange"
import { matchLippedChannelProfile } from "../../lib/atlasLippedChannelProfiles"
import { formatBoltSpecification } from "../../lib/atlasFasteners"
import {
  calculateAtlasPricingLine,
  getAtlasPricingCompleteness,
  summarizeAtlasPricing,
} from "../../lib/atlasCosting"
import { getAtlasW08PrimaryBenchmark } from "../../lib/atlasW08PricingBenchmarks"
import { getAtlasStandardQuotedBracketCosts } from "../../lib/atlasW08SupplierCosts"
import { ATLAS_W08_EAVE_HEIGHTS_M, ATLAS_W08_LENGTHS_M, applyAtlasW08GeometryToPricing, calculateAtlasW08Geometry } from "../../lib/atlasW08Geometry"
import { getAtlasW06PrimaryBenchmark } from "../../lib/atlasW06PricingBenchmarks"
import { ATLAS_W06_EAVE_HEIGHTS_M, ATLAS_W06_LENGTHS_M, applyAtlasW06GeometryToPricing, calculateAtlasW06Geometry } from "../../lib/atlasW06Geometry"
import { getAtlasW10PrimaryBenchmark } from "../../lib/atlasW10PricingBenchmarks"
import { ATLAS_W10_EAVE_HEIGHTS_M, ATLAS_W10_LENGTHS_M, applyAtlasW10GeometryToPricing, calculateAtlasW10Geometry } from "../../lib/atlasW10Geometry"
import { getAtlasW12PrimaryBenchmark } from "../../lib/atlasW12PricingBenchmarks"
import { ATLAS_W12_EAVE_HEIGHTS_M, ATLAS_W12_LENGTHS_M, applyAtlasW12GeometryToPricing, calculateAtlasW12Geometry } from "../../lib/atlasW12Geometry"
import { ATLAS_W15_EAVE_HEIGHTS_M, ATLAS_W15_LENGTHS_M, applyAtlasW15GeometryToPricing, calculateAtlasW15Geometry } from "../../lib/atlasW15Geometry"
import {
  ATLAS_WAREHOUSE_SHEETING_OPTIONS,
  calculateAtlasWarehouseEstimate,
} from "../../lib/estimates/atlasWarehouseEstimate"

const STATUS_LABELS = {
  draft: "Draft",
  needs_review: "Needs review",
  confirmed: "Confirmed",
  superseded: "Superseded",
}

function formatRate(value, unit) {
  if (value === "" || value === null || value === undefined) return "Not set"
  return `R ${Number(value).toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / ${unit}`
}

function formatMoney(value) {
  return `R ${Number(value || 0).toLocaleString("en-ZA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function materialValuePerM(massKgPerM, ratePerTon) {
  const mass = Number(massKgPerM)
  const rate = Number(ratePerTon)
  if (!Number.isFinite(mass) || !Number.isFinite(rate)) return null
  return (mass * rate) / 1000
}

function Field({ label, children, wide = false }) {
  return (
    <label className={wide ? "md:col-span-2" : ""}>
      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{label}</span>
      {children}
    </label>
  )
}

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"

export default function AtlasPricingWorkspace() {
  const searchParams = useSearchParams()
  const productCode = getAtlasProduct(searchParams.get("product"))?.code || "W08"
  const product = getAtlasProduct(productCode)
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [schemaReady, setSchemaReady] = useState(true)
  const [profiles, setProfiles] = useState([])
  const [fasteners, setFasteners] = useState([])
  const [revisions, setRevisions] = useState([])
  const [profileSchemaReady, setProfileSchemaReady] = useState(true)
  const [fastenerSchemaReady, setFastenerSchemaReady] = useState(true)
  const [expandedId, setExpandedId] = useState("")
  const [savingId, setSavingId] = useState("")
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [configurationLengthM, setConfigurationLengthM] = useState(20)
  const [configurationEaveHeightM, setConfigurationEaveHeightM] = useState(3)
  const [configurationMaterial, setConfigurationMaterial] = useState("zam")
  const [configurationSheetingMode, setConfigurationSheetingMode] = useState("structure_only")
  const [configurationSheetingProfile, setConfigurationSheetingProfile] = useState("IBR")
  const [configurationSheetingFinish, setConfigurationSheetingFinish] = useState("galvanised")
  const [downloadingDataSheet, setDownloadingDataSheet] = useState(false)
  const [dataSheetError, setDataSheetError] = useState("")
  const [activeView, setActiveView] = useState("overview")
  const [registerSearch, setRegisterSearch] = useState("")
  const [showReviewOnly, setShowReviewOnly] = useState(false)

  useEffect(() => {
    let active = true
    async function loadPricing() {
      setLoading(true)
      setError("")
      try {
        const headers = await getOsAuthHeaders()
        const [response, profilesResponse, fastenersResponse] = await Promise.all([
          fetch(`/api/os/atlas-pricing?product=${encodeURIComponent(productCode)}`, {
            cache: "no-store",
            headers,
          }),
          fetch("/api/os/atlas-profiles", { cache: "no-store", headers }),
          fetch("/api/os/atlas-fasteners", { cache: "no-store", headers }),
        ])
        const [payload, profilesPayload, fastenersPayload] = await Promise.all([
          response.json(),
          profilesResponse.json(),
          fastenersResponse.json(),
        ])
        if (!response.ok) throw new Error(payload.error || "Could not load Atlas pricing.")
        if (!profilesResponse.ok) throw new Error(profilesPayload.error || "Could not load Atlas profiles.")
        if (!fastenersResponse.ok) throw new Error(fastenersPayload.error || "Could not load Atlas fasteners.")
        if (active) {
          setRecords(
            (payload.records || []).map((record) => {
              const matchedProfile =
                profilesPayload.records?.find((profile) => profile.id === record.profileId) ||
                matchLippedChannelProfile(record.profileSpec, profilesPayload.records || [])
              return matchedProfile && !record.profileId
                ? { ...record, profileId: matchedProfile.id }
                : record
            })
          )
          setSchemaReady(payload.schemaReady !== false)
          setRevisions(payload.revisions || [])
          setProfiles(profilesPayload.records || [])
          setProfileSchemaReady(profilesPayload.schemaReady !== false)
          setFasteners(fastenersPayload.records || [])
          setFastenerSchemaReady(fastenersPayload.schemaReady !== false)
        }
      } catch (loadError) {
        if (active) setError(loadError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    loadPricing()
    return () => { active = false }
  }, [productCode])

  useEffect(() => {
    setConfigurationLengthM(20)
    setConfigurationEaveHeightM(["W06", "W10", "W12", "W15"].includes(productCode) ? 4.5 : 3)
    setConfigurationMaterial("zam")
    setConfigurationSheetingMode("structure_only")
    setConfigurationSheetingProfile("IBR")
    setConfigurationSheetingFinish("galvanised")
  }, [productCode])

  const geometry = useMemo(() => productCode === "W08"
    ? calculateAtlasW08Geometry({ lengthM: configurationLengthM, eaveHeightM: configurationEaveHeightM })
    : productCode === "W06"
      ? calculateAtlasW06Geometry({ lengthM: configurationLengthM, eaveHeightM: configurationEaveHeightM })
      : productCode === "W10"
        ? calculateAtlasW10Geometry({ lengthM: configurationLengthM, eaveHeightM: configurationEaveHeightM })
        : productCode === "W12"
          ? calculateAtlasW12Geometry({ lengthM: configurationLengthM, eaveHeightM: configurationEaveHeightM })
        : productCode === "W15"
          ? calculateAtlasW15Geometry({ lengthM: configurationLengthM, eaveHeightM: configurationEaveHeightM })
      : null, [productCode, configurationLengthM, configurationEaveHeightM])
  const geometryRecords = useMemo(() => {
    if (!geometry) return records
    const shaped = productCode === "W06" ? applyAtlasW06GeometryToPricing(records, geometry) : productCode === "W10" ? applyAtlasW10GeometryToPricing(records, geometry) : productCode === "W12" ? applyAtlasW12GeometryToPricing(records, geometry) : productCode === "W15" ? applyAtlasW15GeometryToPricing(records, geometry) : applyAtlasW08GeometryToPricing(records, geometry)
    if (productCode === "W15") return shaped
    const brackets = new Map(getAtlasStandardQuotedBracketCosts(geometry).map((item) => [`${productCode}-${item.code}`, item]))
    return shaped.map((record) => {
      const bracket = brackets.get(record.componentCode)
      return bracket ? { ...record, baselineQuantity: bracket.quantity, zamRate: bracket.unitCost, galvanisedRate: bracket.unitCost, geometryControlled: true, sharedBracketSchedule: true } : record
    })
  }, [records, geometry, productCode])
  const configuredRecords = useMemo(() => geometryRecords.map((record) => {
    const materialPriced = ["ton", "kg", "m"].includes(record.pricingUnit)
    return {
      ...record,
      pricingRateOverride: materialPriced
        ? configurationMaterial === "mild"
          ? record.mildSteelRate
          : configurationMaterial === "galvanised"
            ? record.galvanisedRate
            : record.zamRate
        : null,
      pricingBasisLabel: materialPriced
        ? configurationMaterial === "mild"
          ? "Mild steel"
          : configurationMaterial === "galvanised"
            ? "Galvanised"
            : "ZAM"
        : "Fixed unit cost",
    }
  }), [geometryRecords, configurationMaterial])
  const confirmedCount = configuredRecords.filter((record) => record.status === "confirmed").length
  const filteredRecords = useMemo(() => configuredRecords.filter((record) => {
    const matchesSearch = `${record.componentCode} ${record.componentName} ${record.category} ${record.profileSpec}`.toLowerCase().includes(registerSearch.trim().toLowerCase())
    const needsReview = record.status !== "confirmed" || !getAtlasPricingCompleteness(record).ready
    return matchesSearch && (!showReviewOnly || needsReview)
  }), [configuredRecords, registerSearch, showReviewOnly])
  const groupedRecords = useMemo(() => Object.entries(filteredRecords.reduce((groups, record) => {
    groups[record.category] = [...(groups[record.category] || []), record]
    return groups
  }, {})), [filteredRecords])
  const assembledSummary = useMemo(() => summarizeAtlasPricing(configuredRecords), [configuredRecords])
  const releasedEstimate = useMemo(() => calculateAtlasWarehouseEstimate({
    width: Number(productCode.slice(1)),
    length: configurationLengthM,
    wallHeight: configurationEaveHeightM,
    steelFinish: configurationMaterial === "mild" ? "Mild" : configurationMaterial === "galvanised" ? "Galv" : "ZAM",
    gableMode: configurationSheetingMode,
    sheetingProfile: configurationSheetingProfile,
    sheetingFinish: configurationSheetingFinish,
  }), [productCode, configurationLengthM, configurationEaveHeightM, configurationMaterial, configurationSheetingMode, configurationSheetingProfile, configurationSheetingFinish])
  const pricingBenchmark = productCode === "W08" ? getAtlasW08PrimaryBenchmark() : productCode === "W06" ? getAtlasW06PrimaryBenchmark() : productCode === "W10" ? getAtlasW10PrimaryBenchmark() : productCode === "W12" ? getAtlasW12PrimaryBenchmark() : null
  const controlledLengths = productCode === "W06" ? ATLAS_W06_LENGTHS_M : productCode === "W10" ? ATLAS_W10_LENGTHS_M : productCode === "W12" ? ATLAS_W12_LENGTHS_M : productCode === "W15" ? ATLAS_W15_LENGTHS_M : ATLAS_W08_LENGTHS_M
  const controlledHeights = productCode === "W06" ? ATLAS_W06_EAVE_HEIGHTS_M : productCode === "W10" ? ATLAS_W10_EAVE_HEIGHTS_M : productCode === "W12" ? ATLAS_W12_EAVE_HEIGHTS_M : productCode === "W15" ? ATLAS_W15_EAVE_HEIGHTS_M : ATLAS_W08_EAVE_HEIGHTS_M
  const combinedTransportMassKg = releasedEstimate.materials.totalSteelKg + releasedEstimate.sheeting.estimatedMassKg
  const longestMemberM = Math.max(
    ...Object.values(geometry?.members || {})
      .filter((member) => releasedEstimate.lineItems.some((line) => line.code === member.code))
      .map((member) => member.cutLengthM),
    ...releasedEstimate.materials.gableGirtTransportPieces.map((piece) => piece.cutLengthM),
    0,
  )
  const selectedSpecification = `${Number(productCode.slice(1))}m × ${configurationLengthM}m × ${configurationEaveHeightM}m`
  const upliftLabel = `${Math.round(releasedEstimate.pricing.markupRate * 100)}% commercial uplift`

  function updateRecord(id, field, value) {
    setRecords((current) => current.map((record) => record.id === id ? { ...record, [field]: value } : record))
  }

  function selectPricingProfile(recordId, profileId) {
    if (!profileId) {
      setRecords((current) =>
        current.map((record) =>
          record.id === recordId
            ? {
                ...record,
                profileId: "",
                profileSpec: "",
                massKgPerM: "",
                massSource: "custom",
              }
            : record
        )
      )
      return
    }

    const profile = profiles.find((item) => item.id === profileId)
    if (!profile) return
    setRecords((current) =>
      current.map((record) =>
        record.id === recordId
          ? {
              ...record,
              profileId: profile.id,
              profileSpec: profile.label,
              massKgPerM:
                profile.verifiedMassKgPerM ?? profile.calculatedMassKgPerM,
              massSource:
                profile.verifiedMassKgPerM === null ? "calculated" : "verified",
            }
          : record
      )
    )
  }

  function updateMassOverride(recordId, value) {
    setRecords((current) =>
      current.map((record) =>
        record.id === recordId
          ? {
              ...record,
              massKgPerM: value,
              massSource: value === "" ? (record.profileId ? "calculated" : "custom") : "verified",
            }
          : record
      )
    )
  }

  function restoreProfileMass(recordId) {
    const record = records.find((item) => item.id === recordId)
    const profile = profiles.find((item) => item.id === record?.profileId)
    if (!profile) return
    setRecords((current) =>
      current.map((item) =>
        item.id === recordId
          ? {
              ...item,
              massKgPerM:
                profile.verifiedMassKgPerM ?? profile.calculatedMassKgPerM,
              massSource:
                profile.verifiedMassKgPerM === null ? "calculated" : "verified",
            }
          : item
      )
    )
  }

  function selectPricingBolt(recordId, fastenerId) {
    const bolt = fasteners.find((item) => item.id === fastenerId)
    setRecords((current) =>
      current.map((record) =>
        record.id === recordId
          ? {
              ...record,
              fastenerId: bolt?.id || "",
              profileSpec: bolt ? formatBoltSpecification(bolt) : "",
            }
          : record
      )
    )
    if (bolt) {
      setRecords((current) =>
        current.map((record) => {
          if (record.componentCode === "W08-NUT") {
            return { ...record, profileSpec: bolt.matchingNut }
          }
          if (record.componentCode === "W08-WSH") {
            return { ...record, profileSpec: bolt.matchingWasher }
          }
          return record
        })
      )
    }
  }

  async function saveRecord(record) {
    setSavingId(record.id)
    setError("")
    setMessage("")
    try {
      const response = await fetch("/api/os/atlas-pricing", {
        method: "PATCH",
        headers: await getOsAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(record),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || "Could not save the pricing record.")
      setRecords((current) => current.map((item) => item.id === record.id ? payload.record : item))
      setMessage(`${record.componentName} pricing saved.`)
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSavingId("")
    }
  }

  async function downloadDataSheet() {
    setDownloadingDataSheet(true)
    setDataSheetError("")
    try {
      const params = new URLSearchParams({
        product: productCode,
        length: String(configurationLengthM),
        height: String(configurationEaveHeightM),
        material: configurationMaterial === "mild" ? "Mild" : configurationMaterial === "galvanised" ? "Galv" : "ZAM",
        sheeting: configurationSheetingMode,
        profile: configurationSheetingProfile,
        finish: configurationSheetingFinish,
      })
      const response = await fetch(`/api/os/atlas-pricing/datasheet?${params}`, { headers: await getOsAuthHeaders() })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error || "Could not generate the Atlas data sheet.")
      }
      const blob = await response.blob()
      const disposition = response.headers.get("content-disposition") || ""
      const filename = disposition.match(/filename="([^"]+)"/)?.[1] || `atlas-${productCode.toLowerCase()}-transport-data-sheet.pdf`
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (downloadError) {
      setDataSheetError(downloadError.message)
    } finally {
      setDownloadingDataSheet(false)
    }
  }

  return (
    <div className="space-y-5 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0043f3]">Atlas · {productCode}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Configuration & pricing</h1>
          <p className="mt-2 text-sm text-slate-500">Review the selling price, plan transport and maintain the pricing inputs.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={withAtlasProduct("/os/atlas/documents", productCode)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"><FileText className="h-4 w-4" />Documents</Link>
          <Link href={withAtlasProduct("/os/atlas/bom", productCode)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">Product BOM<ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      </header>

      {!schemaReady ? <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">The editable pricing register is not available. The released price and transport calculations below are still available.</div> : null}
      {activeView === "rates" && !profileSchemaReady ? (
        <div className="border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          The profile selector is using the local Atlas library. Run <strong>supabase/smart_steel_os_atlas_lipped_channel_profiles.sql</strong> before saving profile-linked pricing.
        </div>
      ) : null}
      {activeView === "rates" && !fastenerSchemaReady ? (
        <div className="border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          The bolt selector is using the local Atlas library. Run <strong>supabase/smart_steel_os_atlas_fasteners.sql</strong> before saving controlled bolt pricing.
        </div>
      ) : null}
      {error ? <div className="border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div> : null}
      {message ? <div className="border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</div> : null}
      {dataSheetError ? <div className="border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{dataSheetError}</div> : null}

      {geometry ? (
        <section id="configuration" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-xs font-bold text-[#0043f3]">Selected specification</p><h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">{selectedSpecification}</h2><p className="mt-1 text-xs leading-5 text-slate-500">4m bays · supply only · delivery and installation quoted separately</p></div>
            <span className="inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800"><Ruler className="h-4 w-4" />{geometry.portalFrames} portal frames · {geometry.totalPurlinRows} purlin rows</span>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-[minmax(0,1fr)_180px_150px_170px] lg:items-end">
            <div className="col-span-2 lg:col-span-1"><h3 className="text-sm font-bold text-slate-900">Configure the warehouse</h3><p className="mt-1 text-xs leading-5 text-slate-500">Prices, quantities and the transport PDF update together.</p></div>
            <label><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Building length</span><select value={configurationLengthM} onChange={(event) => setConfigurationLengthM(Number(event.target.value))} className={inputClass}>{controlledLengths.map((length) => <option key={length} value={length}>{length}m · {length / 4} {length === 4 ? "bay" : "bays"}</option>)}</select></label>
            <label><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Eave height</span><select value={configurationEaveHeightM} onChange={(event) => setConfigurationEaveHeightM(Number(event.target.value))} className={inputClass}>{controlledHeights.map((height) => <option key={height} value={height}>{height}m</option>)}</select></label>
            <label className="col-span-2 lg:col-span-1"><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Structure material</span><select value={configurationMaterial} onChange={(event) => setConfigurationMaterial(event.target.value)} className={inputClass}><option value="zam">ZAM</option><option value="galvanised">Galvanised</option><option value="mild">Mild steel</option></select></label>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <label className="col-span-2 sm:col-span-1"><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Sheeting scope</span><select value={configurationSheetingMode} onChange={(event) => setConfigurationSheetingMode(event.target.value)} className={inputClass}>{ATLAS_WAREHOUSE_SHEETING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            <label><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Sheeting profile</span><select value={configurationSheetingProfile} onChange={(event) => setConfigurationSheetingProfile(event.target.value)} disabled={configurationSheetingMode === "structure_only"} className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400`}><option>Corrugated</option><option>IBR</option><option>Concealed Fix</option></select></label>
            <label><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Sheeting finish</span><select value={configurationSheetingFinish} onChange={(event) => setConfigurationSheetingFinish(event.target.value)} disabled={configurationSheetingMode === "structure_only"} className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400`}><option value="galvanised">Galvanised</option><option value="chromadek">Chromadek</option></select></label>
          </div>
        </section>
      ) : null}

      <div role="tablist" aria-label="Pricing views" className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5">
        {[
          ["overview", "Price & transport", Scale],
          ["reference", "Cost references", FileText],
          ["rates", "Manage rates", SlidersHorizontal],
        ].map(([value, label, Icon], index) => <button key={value} tabIndex={activeView === value ? 0 : -1} onKeyDown={(event) => {
          const keys = ["ArrowLeft", "ArrowRight", "Home", "End"]
          if (!keys.includes(event.key)) return
          event.preventDefault()
          const tabs = ["overview", "reference", "rates"]
          const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? 2 : (index + (event.key === "ArrowRight" ? 1 : 2)) % 3
          setActiveView(tabs[nextIndex])
          document.getElementById(`pricing-tab-${tabs[nextIndex]}`)?.focus()
        }} type="button" id={`pricing-tab-${value}`} role="tab" aria-selected={activeView === value} aria-controls={`pricing-panel-${value}`} onClick={() => setActiveView(value)} className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition sm:flex-none sm:px-5 ${activeView === value ? "bg-white text-[#001d2e] shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:bg-white/60 hover:text-slate-900"}`}><Icon className="h-4 w-4 shrink-0" />{label}</button>)}
      </div>

      {activeView === "overview" ? (
        <section id="pricing-panel-overview" role="tabpanel" aria-labelledby="pricing-tab-overview" className="space-y-5">
          <div id="client-price" className="overflow-hidden rounded-2xl border border-[#001d2e] bg-[#001d2e] text-white shadow-sm">
            <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.65fr)]">
              <div><span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-sky-200">Released selling price · shared with the 3D builder</span><p className="mt-5 text-[clamp(1.75rem,4vw,3rem)] font-bold tracking-tight">{formatMoney(releasedEstimate.pricing.estimatedTotal)}</p><p className="mt-2 text-sm text-slate-300">Excluding VAT · {selectedSpecification} · {releasedEstimate.labels.steelFinish}</p><p className="mt-1 text-sm text-slate-300">{releasedEstimate.labels.cladding}{configurationSheetingMode !== "structure_only" ? ` · ${releasedEstimate.labels.sheetingProfile} ${releasedEstimate.labels.sheetingFinish}` : ""}</p></div>
              <div className="flex flex-col justify-center rounded-xl border border-white/15 bg-white/5 p-5"><div className="flex justify-between gap-4 text-sm text-slate-300"><span>VAT (15%)</span><span>{formatMoney(releasedEstimate.pricing.vatValue)}</span></div><div className="mt-3 flex flex-wrap items-baseline justify-between gap-2"><span className="text-sm font-semibold text-white">Including VAT</span><span className="text-2xl font-bold">{formatMoney(releasedEstimate.pricing.totalInclVat)}</span></div><p className="mt-4 border-t border-white/15 pt-3 text-xs leading-5 text-slate-400">Supply only. Delivery, installation and foundations require separate pricing.</p></div>
            </div>
            <div className="grid grid-cols-2 gap-px border-t border-white/15 bg-white/10 lg:grid-cols-4">
              {[["Steel pricing basis", releasedEstimate.pricing.steelCost], ["Connections basis", releasedEstimate.pricing.connectionCost], [upliftLabel, releasedEstimate.pricing.markupValue], ["Sheeting selling price", releasedEstimate.pricing.claddingCost]].map(([label, value]) => <div key={label} className="bg-[#062638] p-4 sm:px-6"><p className="text-[11px] text-slate-300">{label}</p><p className="mt-2 text-lg font-bold">{formatMoney(value)}</p></div>)}
            </div>
          </div>
          <p className="px-1 text-xs leading-5 text-slate-500">The commercial uplift applies to steel and connections. Sheeting is added at its selling rate. The pricing basis includes the steel-rate buffer; it is not a supplier invoice total.</p>

          {releasedEstimate.sheeting.totalSheetingArea > 0 ? <section className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Internal CTC · Sheeting</p>
            <h2 className="mt-2 text-lg font-bold text-slate-950">Supplier cost and selling allowance</h2>
            <p className="mt-2 text-sm text-slate-600">{releasedEstimate.sheeting.totalSheetingArea.toLocaleString("en-ZA")} m² · {formatMoney(releasedEstimate.sheeting.costing.supplierLinearRate)}/linear m ÷ 0.7 m cover = {formatMoney(releasedEstimate.sheeting.costing.supplierRatePerSqm)}/m² supplier cost.</p>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[["Supplier sheet CTC", releasedEstimate.sheeting.costing.supplierSheetCost], ["Flashings & fixings allowance · 15%", releasedEstimate.sheeting.costing.accessoriesAllowance], ["Cutting waste allowance · 5%", releasedEstimate.sheeting.costing.wasteAllowance], ["Budgeted CTC including allowances", releasedEstimate.sheeting.costing.budgetedCost], ["Customer selling rate / m²", releasedEstimate.sheeting.costing.sellingRate], ["Sheeting selling total", releasedEstimate.sheeting.costing.sellingTotal]].map(([label, value]) => <div key={label} className="rounded-xl border border-blue-100 bg-white p-4"><dt className="text-xs text-slate-600">{label}</dt><dd className="mt-2 text-lg font-bold text-slate-950">{formatMoney(value)}</dd></div>)}
            </dl>
            <p className="mt-4 text-xs leading-5 text-slate-600">All amounts exclude VAT. Supplier rates supplied 19 October 2026; CTC is calculated from area, not a reconciled supplier invoice. Accessories and waste remain provisional allowances. Selling rates include these allowances and 40% markup, rounded upward. Concealed Fix uses Afri-lok supplier pricing. Confirm actual cover widths and accessory quantities before ordering. Delivery and installation are separate.</p>
          </section> : null}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><Truck className="h-5 w-5 text-blue-700" />Transport planning</h2><p className="mt-1 text-xs leading-5 text-slate-500">Calculated member and sheeting masses for the selected structure.</p></div><button type="button" onClick={downloadDataSheet} disabled={downloadingDataSheet} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0043f3] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"><Download className="h-4 w-4" />{downloadingDataSheet ? "Preparing PDF…" : "Download transport sheet"}</button></div>
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[["Steel members", `${releasedEstimate.materials.totalSteelKg.toLocaleString("en-ZA")} kg`], ["Sheeting · 0.5mm BMT", `${releasedEstimate.sheeting.estimatedMassKg.toLocaleString("en-ZA")} kg`], ["Combined calculated mass", `${combinedTransportMassKg.toLocaleString("en-ZA")} kg`], ["Longest steel member", `${longestMemberM.toLocaleString("en-ZA")} m`]].map(([label, value]) => <div key={label} className={`rounded-xl p-4 ${label === "Combined calculated mass" ? "bg-sky-50 ring-1 ring-sky-100" : "bg-slate-50"}`}><p className="text-xs leading-5 text-slate-500">{label}</p><p className="mt-2 text-xl font-bold tracking-tight text-slate-950">{value}</p></div>)}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">Allow separately for brackets, fixings, flashings and packaging; confirm final dispatch mass and bundle lengths before booking transport.</p>
          </section>

          <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5"><div><h2 className="flex items-center gap-2 text-base font-bold text-slate-950"><Package className="h-5 w-5 text-blue-700" />Selected scope & quantities</h2><p className="mt-1 text-xs leading-5 text-slate-500">{releasedEstimate.lineItems.length} calculated lines · same configuration as the price above</p></div><ChevronDown className="h-5 w-5 text-slate-400 transition group-open:rotate-180" /></summary>
            <div className="overflow-x-auto border-t border-slate-200"><table className="w-full min-w-[640px] text-left text-sm"><caption className="sr-only">Selected warehouse pricing inputs before the separate commercial uplift</caption><thead className="bg-slate-50 text-xs text-slate-500"><tr>{["Component", "Quantity", "Unit", "Rate", "Pricing basis"].map((label) => <th key={label} className="px-5 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{releasedEstimate.lineItems.map((item) => <tr key={item.code}><td className="px-5 py-3"><p className="font-semibold text-slate-800">{item.label}</p><p className="mt-1 text-[11px] text-slate-400">{item.code}{item.provisional ? " · provisional" : ""}{item.priceIncludesMarkup ? " · selling rate" : ""}</p></td><td className="px-5 py-3 tabular-nums">{item.quantity.toLocaleString("en-ZA")}</td><td className="px-5 py-3 text-slate-500">{item.unit}</td><td className="whitespace-nowrap px-5 py-3 tabular-nums">{formatMoney(item.unitRate)}</td><td className="whitespace-nowrap px-5 py-3 font-semibold tabular-nums">{formatMoney(item.total)}</td></tr>)}</tbody></table></div>
          </details>
        </section>
      ) : null}

      {activeView === "reference" ? <section id="pricing-panel-reference" role="tabpanel" aria-labelledby="pricing-tab-reference" className="space-y-5"><div className="rounded-xl border border-sky-100 bg-sky-50 p-4 text-sm leading-6 text-sky-900"><strong>Reference figures have their own scope.</strong> {productCode === "W15" ? "An independent supplier reference is still pending for W15; the calculated schedule below follows your selected configuration." : "Supplier and historical records retain their original dimensions. Use Price & transport for your live selected configuration."}</div>
      {pricingBenchmark ? (
        <section id="benchmark" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid gap-px bg-slate-200 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
            <div className="bg-white p-5 sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#0043f3]">{pricingBenchmark.supplierCostOnly ? "Supplier-quoted cost reference" : "Historical costing reference"}</p>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-950">{pricingBenchmark.label}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {pricingBenchmark.widthM}m × {pricingBenchmark.lengthM}m × {pricingBenchmark.eaveHeightM}m · {pricingBenchmark.portalFrameCount} portals at {pricingBenchmark.baySpacingM}m spacing
                  </p>
                </div>
                <div className="text-left lg:text-right">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">{pricingBenchmark.supplierCostOnly ? "Steel + brackets · cost excl. VAT" : "Original selling price excl. VAT"}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-950">{formatMoney(pricingBenchmark.supplierCostOnly ? pricingBenchmark.totalCostExclVat : pricingBenchmark.sellingPriceExclVat)}</p>

                </div>
              </div>
              <div className="mt-5 grid gap-px border border-slate-200 bg-slate-200 sm:grid-cols-4">
                {[
                  [pricingBenchmark.supplierCostOnly ? "Calculated member mass" : "Structure steel", `${pricingBenchmark.totalSteelKg.toLocaleString("en-ZA")}kg`],
                  pricingBenchmark.supplierCostOnly ? ["Formed steel", formatMoney(pricingBenchmark.materialCostExclVat)] : [`${pricingBenchmark.material} rate`, formatRate(pricingBenchmark.materialRatePerTon, "ton")],
                  [pricingBenchmark.supplierCostOnly ? "Brackets" : "Cost excl. VAT", formatMoney(pricingBenchmark.supplierCostOnly ? pricingBenchmark.connectionCostExclVat : pricingBenchmark.totalCostExclVat)],
                  [pricingBenchmark.supplierCostOnly ? "Pricing basis" : "Uplift already included", pricingBenchmark.supplierCostOnly ? "Cost to Smart Steel" : `${pricingBenchmark.markupPercent}%`],
                ].map(([label, value]) => (
                  <div key={label} className="bg-slate-50 p-3.5">
                    <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 overflow-x-auto border border-slate-200">
                <table className="min-w-[760px] w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-950 text-white">
                    <tr>
                      {["Component", "Controlled profile", "Assembly", "Calculated kg/m", pricingBenchmark.supplierCostOnly ? "Calculated mass" : "Sheet weight", "Effective metres"].map((heading) => (
                        <th key={heading} className="px-3 py-2.5 text-[9px] font-bold uppercase tracking-[0.1em]">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pricingBenchmark.components.map((component) => (
                      <tr key={component.label} className="bg-white">
                        <td className="px-3 py-2.5 font-bold text-slate-900">{component.label}</td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">{component.profile.code}</td>
                        <td className="px-3 py-2.5 text-slate-600">{component.assembly}</td>
                        <td className="px-3 py-2.5 font-semibold text-slate-800">{component.profile.calculatedMassKgPerM.toFixed(3)}</td>
                        <td className="px-3 py-2.5 font-semibold text-slate-800">{component.massKg.toLocaleString("en-ZA")}kg</td>
                        <td className="px-3 py-2.5 font-semibold text-slate-800">{component.effectiveInstalledM.toLocaleString("en-ZA")}m</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-xs leading-5 text-slate-500">
                {pricingBenchmark.supplierCostOnly ? "Member mass is calculated from the quoted cut lengths and nominal profile geometry; the supplier did not state a dispatch mass. The quoted costs exclude " : "Profile mass uses developed section width × thickness × 7,850kg/m³. Effective metres reconcile the sheet weight against that calculated mass; they are a validation aid until the approved member-length schedule is entered. Benchmark excludes "}{pricingBenchmark.exclusions.join(", ").toLowerCase()}.{pricingBenchmark.supplierCostOnly ? " Other sizes use provisional bracket scaling." : " Benchmark does not change public builder pricing."}
              </p>
            </div>
            <aside className="bg-[#001d2e] p-5 text-white sm:p-6">
              <p className="text-xs font-bold text-[#c1d9e5]">Fixed reference configuration</p>
              <p className="mt-3 text-2xl font-bold">{pricingBenchmark.widthM}m × {pricingBenchmark.lengthM}m × {pricingBenchmark.eaveHeightM}m</p>
              <p className="mt-2 text-sm leading-6 text-white/75">This reference retains the dimensions and scope of its original costing. Changing the configuration above does not change these figures.</p>
              <div className="mt-5 rounded-xl bg-white/10 p-4"><p className="text-xs font-bold text-white">{pricingBenchmark.supplierCostOnly ? "Actual supplier CTC" : "Historical pricing reference"}</p><p className="mt-2 text-xs leading-5 text-white/70">{pricingBenchmark.supplierCostOnly ? "Steel and brackets only, excluding VAT. Sheeting, fixings, anchors, delivery and installation are excluded. Other sizes use provisional bracket scaling." : "A historical validation aid. Its scope and rates may differ from the current release; it is not a live quote or a current procurement total."}</p></div>
              <div className="mt-5 border-t border-white/15 pt-4">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/45">Source</p>
                <p className="mt-1 break-words text-xs font-semibold leading-5 text-white/80">{pricingBenchmark.source}</p>
              </div>
            </aside>
          </div>
        </section>
      ) : null}

      {productCode === "W15" ? (
        <section id="benchmark" className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm">
          <div className="grid gap-px bg-amber-200 lg:grid-cols-[minmax(0,1.25fr)_minmax(290px,0.75fr)]">
            <div className="bg-white p-5 sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-700">Calculated W15 reference · verification pending</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">The engineering schedule is loaded; the historical benchmark is still outstanding.</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">The selected W15 geometry, quantities, member masses and released client guide are calculated by the shared Atlas engine. They have not yet been reconciled against an independently priced W15 cost sheet, so this section is deliberately not labelled as a verified benchmark.</p>
              <div className="mt-5 grid gap-px border border-slate-200 bg-slate-200 sm:grid-cols-4">
                {[
                  ["Configuration", `${releasedEstimate.input.width}m × ${releasedEstimate.input.length}m × ${releasedEstimate.input.wallHeight}m`],
                  ["Structural steel", `${releasedEstimate.materials.totalSteelKg.toLocaleString("en-ZA")}kg`],
                  ["Sheeting estimate", `${releasedEstimate.sheeting.estimatedMassKg.toLocaleString("en-ZA")}kg`],
                  ["Longest member", `${longestMemberM.toLocaleString("en-ZA")}m`],
                ].map(([label, value]) => <div key={label} className="bg-slate-50 p-3.5"><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-slate-900">{value}</p></div>)}
              </div>
            </div>
            <aside className="bg-amber-50 p-5 sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-800">Required to verify</p>
              <p className="mt-3 text-sm font-bold leading-6 text-slate-950">One completed W15 costing or supplier schedule with component weights, connection cost and final selling price.</p>
              <p className="mt-2 text-xs leading-5 text-slate-600">Once supplied, it can be added here with its verified scope and original configuration for future cost reviews.</p>
              <button type="button" onClick={downloadDataSheet} disabled={downloadingDataSheet} className="mt-5 inline-flex items-center gap-2 bg-[#0043f3] px-4 py-3 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"><FileText className="h-4 w-4" />{downloadingDataSheet ? "Preparing..." : "Download W15 transport sheet"}</button>
            </aside>
          </div>
        </section>
      ) : null}

      </section> : null}

      {activeView === "rates" ? (
      <section id="pricing-panel-rates" role="tabpanel" aria-labelledby="pricing-tab-rates" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-xl font-bold tracking-tight text-slate-950">Manage pricing inputs</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">Review register rates and approvals here. Saved register edits require a pricing release before they change the builder or CRM selling price.</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{loading ? "Loading register…" : `${confirmedCount}/${records.length} confirmed · ${assembledSummary.holdCount} to review`}</span></div>
        <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5"><div><p className="text-sm font-semibold text-slate-900">Register reconciliation</p><p className="mt-1 text-xs leading-5 text-slate-500">{loading ? "Loading…" : formatMoney(assembledSummary.totalCost)} · includes per-line uplift · may cover a different scope</p></div><ChevronDown className="h-5 w-5 text-slate-400 transition group-open:rotate-180" /></summary>
          <div className="border-t border-slate-200 p-5"><p className="max-w-3xl text-sm leading-6 text-slate-600">This sums the editable register rows using their quantities, member lengths, masses and rates, plus any waste, fabrication and coating allowances and each row’s commercial uplift. It is a rate-maintenance check, not verified supplier CTC or a customer quotation. Sheeting and some framing or connection lines may be absent.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Register base amount", assembledSummary.rawCost], ["Other allowances", assembledSummary.wasteCost + assembledSummary.fabricationCost + assembledSummary.coatingCost], ["Per-line uplift", assembledSummary.marginCost], ["Register total incl. uplift", assembledSummary.totalCost]].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-lg font-bold text-slate-950">{loading ? "—" : formatMoney(value)}</p></div>)}</div></div>
        </details>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3"><label className="relative min-w-48 flex-1"><span className="sr-only">Search pricing lines</span><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" /><input type="search" value={registerSearch} onChange={(event) => setRegisterSearch(event.target.value)} placeholder="Search components, codes or profiles…" className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label><label className="flex cursor-pointer items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-600"><input type="checkbox" checked={showReviewOnly} onChange={(event) => setShowReviewOnly(event.target.checked)} className="h-4 w-4 accent-blue-600" />Needs review only</label><span className="px-2 text-xs text-slate-500">{loading ? "Loading…" : `${filteredRecords.length} line${filteredRecords.length === 1 ? "" : "s"}`}</span></div>
        {!loading && records.length === 0 ? <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">No editable pricing register exists for {product?.name} yet.</p> : null}
        {!loading && records.length > 0 && filteredRecords.length === 0 ? <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">No pricing lines match these filters.</p> : null}
      {groupedRecords.map(([category, items], categoryIndex) => (
        <details key={category} open={categoryIndex === 0} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-slate-50 px-4 py-3 sm:px-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">{category}</p>
              <p className="mt-0.5 text-xs text-slate-500">{items.length} pricing line{items.length === 1 ? "" : "s"}</p>
            </div>
            <div className="flex items-center gap-3"><Scale className="h-5 w-5 text-slate-400" /><ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" /></div>
          </summary>
          <div className="divide-y divide-slate-200 border-t border-slate-200">
            {items.map((record) => {
              const expanded = expandedId === record.id
              const usesLippedChannelProfile = record.pricingUnit === "ton"
              const selectedProfile = profiles.find((profile) => profile.id === record.profileId)
              const usesBoltSelection = record.componentCode === "W08-BLT"
              const selectedBolt = fasteners.find((fastener) => fastener.id === record.fastenerId)
              const primaryValuePerM = materialValuePerM(record.massKgPerM, record.pricingRateOverride ?? record.galvanisedRate)
              const lineCost = calculateAtlasPricingLine(record)
              const completeness = getAtlasPricingCompleteness(record)
              const hasHold = record.status !== "confirmed" || !completeness.ready
              const inheritsComponentQuantityRule = record.linkedComponentCode !== "W08-CON" || record.componentCode === "W08-CON"
              return (
                <article key={record.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? "" : record.id)}
                    className="grid w-full gap-3 p-4 text-left transition hover:bg-slate-50 sm:grid-cols-[110px_minmax(0,1.4fr)_minmax(150px,0.8fr)_minmax(150px,0.8fr)_32px] sm:items-center sm:px-5"
                  >
                    <span className="font-mono text-xs font-bold text-sky-700">{record.componentCode}</span>
                    <span>
                      <span className="block font-bold text-slate-950">{record.componentName}</span>
                      <span className="mt-1 block text-xs text-slate-500">{record.quantityRule}</span>
                      <span className="mt-1 block text-xs font-bold text-sky-700">{formatMoney(lineCost.totalCost)} incl. uplift</span>
                    </span>
                    <span>
                      <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">Selected rate</span>
                      <span className="mt-1 block text-sm font-semibold text-slate-800">{formatRate(record.pricingRateOverride ?? record.galvanisedRate, record.pricingUnit)}</span>
                      {record.pricingBasisLabel ? <span className="mt-1 block text-[10px] font-bold text-sky-700">{record.pricingBasisLabel} basis</span> : null}
                    </span>
                    <span className={`inline-flex w-fit items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${hasHold ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700"}`}>
                      {hasHold ? <AlertTriangle className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                      {completeness.ready ? STATUS_LABELS[record.status] : `${completeness.missing.length} missing`}
                    </span>
                    {expanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                  </button>

                  {expanded ? (
                    <div className="border-t border-sky-100 bg-sky-50/40 p-4 sm:p-5">
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                        <Field label="Component name">
                          <input value={record.componentName} onChange={(event) => updateRecord(record.id, "componentName", event.target.value)} className={inputClass} disabled={Boolean(record.componentId)} />
                        </Field>
                        <Field label="Category">
                          <input value={record.category} onChange={(event) => updateRecord(record.id, "category", event.target.value)} className={inputClass} disabled={Boolean(record.componentId)} />
                        </Field>
                        <Field label="Pricing unit">
                          <select value={record.pricingUnit} onChange={(event) => updateRecord(record.id, "pricingUnit", event.target.value)} className={inputClass}>
                            {["ton", "kg", "m", "each", "set"].map((unit) => <option key={unit}>{unit}</option>)}
                          </select>
                        </Field>
                        <Field label="Status">
                          <select value={record.status} onChange={(event) => updateRecord(record.id, "status", event.target.value)} className={inputClass}>
                            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value} disabled={value === "confirmed" && !completeness.ready}>{label}</option>)}
                          </select>
                        </Field>
                        {record.componentId ? (
                          <div className="border border-sky-200 bg-white p-4 md:col-span-2 xl:col-span-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-sky-700">Inherited technical source</p>
                                <p className="mt-1 text-base font-bold text-slate-950">{record.linkedComponentCode} · Technical revision {record.componentRevision}</p>
                                <p className="mt-1 text-xs text-slate-500">Profile, mass, grade, coating, and the applicable quantity rule are controlled in Components.</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${record.technicalApproved ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{record.technicalApproved ? `Approved by ${record.technicalApprovedBy}` : "Technical approval required"}</span>
                                <Link href="/os/atlas/components" className="border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-sky-400 hover:text-sky-700">Open Components</Link>
                              </div>
                            </div>
                            <div className="mt-4 grid gap-px border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-5">
                              {[
                                ["Profile", record.technicalSpecification?.profileSpec || record.profileSpec || "Not specified"],
                                ["Thickness", record.technicalSpecification?.thicknessSpec || "Not specified"],
                                ["Mass", record.massKgPerM === "" ? "Not specified" : `${record.massKgPerM} kg/m`],
                                ["Grade", record.technicalSpecification?.gradeSpec || "Not specified"],
                                ["Coating", record.technicalSpecification?.coatingSpec || "Not specified"],
                              ].map(([label, value]) => <div key={label} className="bg-slate-50 p-3"><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p><p className="mt-1 text-xs font-bold leading-5 text-slate-800">{value}</p></div>)}
                            </div>
                            {record.technicalStale ? <p className="mt-3 border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">The component changed after this pricing line was last acknowledged. Saving will inherit revision {record.componentRevision} and keep the line in review.</p> : null}
                          </div>
                        ) : usesLippedChannelProfile ? (
                          <>
                            <Field label="Standard lipped-channel profile" wide>
                              <select value={record.profileId || ""} onChange={(event) => selectPricingProfile(record.id, event.target.value)} className={inputClass}>
                                <option value="">Custom profile</option>
                                <optgroup label="Supplier-confirmed sizes">
                                  {profiles.filter((profile) => profile.availabilityStatus === "confirmed").map((profile) => <option key={profile.id} value={profile.id}>{profile.label} · {profile.calculatedMassKgPerM.toFixed(3)} kg/m</option>)}
                                </optgroup>
                                <optgroup label="Assumed thickness variants">
                                  {profiles.filter((profile) => profile.availabilityStatus === "assumed").map((profile) => <option key={profile.id} value={profile.id}>{profile.label} · {profile.calculatedMassKgPerM.toFixed(3)} kg/m</option>)}
                                </optgroup>
                              </select>
                            </Field>
                            {selectedProfile ? (
                              <div className="grid gap-3 border border-sky-200 bg-sky-50 p-3 md:col-span-2 xl:col-span-4 sm:grid-cols-2 xl:grid-cols-4">
                                <div><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-sky-700">Selected profile</p><p className="mt-1 text-sm font-bold text-slate-950">{selectedProfile.label}</p></div>
                                <div><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-sky-700">Pricing mass</p><p className="mt-1 text-sm font-bold text-slate-950">{record.massKgPerM} kg/m</p><p className="mt-0.5 text-[10px] text-slate-500">{record.massSource === "verified" ? "Verified/manual mass" : "Calculated fallback"}</p></div>
                                <div><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-sky-700">Availability</p><p className="mt-1 text-sm font-bold capitalize text-slate-950">{selectedProfile.availabilityStatus}</p><p className="mt-0.5 text-[10px] text-slate-500">{selectedProfile.availabilityStatus === "confirmed" ? "Visible in supplier list" : "Confirm before procurement"}</p></div>
                                <div><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-sky-700">Raw steel value</p><p className="mt-1 text-sm font-bold text-slate-950">{primaryValuePerM === null ? "Set rate" : `R ${primaryValuePerM.toFixed(2)} / m`}</p><p className="mt-0.5 text-[10px] text-slate-500">Before waste and fabrication</p></div>
                              </div>
                            ) : (
                              <Field label="Custom profile / specification" wide>
                                <textarea rows={2} value={record.profileSpec} onChange={(event) => updateRecord(record.id, "profileSpec", event.target.value)} className={inputClass} />
                              </Field>
                            )}
                          </>
                        ) : usesBoltSelection ? (
                          <>
                            <Field label="Standard bolt" wide>
                              <select value={record.fastenerId || ""} onChange={(event) => selectPricingBolt(record.id, event.target.value)} className={inputClass}>
                                <option value="">Custom bolt</option>
                                {fasteners.map((bolt) => <option key={bolt.id} value={bolt.id}>{bolt.label} · Property Class {bolt.propertyClass}</option>)}
                              </select>
                            </Field>
                            {selectedBolt ? (
                              <div className="grid gap-3 border border-amber-200 bg-amber-50 p-3 md:col-span-2 xl:col-span-4 sm:grid-cols-2 xl:grid-cols-4">
                                <div><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-amber-800">Selected bolt</p><p className="mt-1 text-sm font-bold text-slate-950">{selectedBolt.label}</p><p className="mt-0.5 text-[10px] text-slate-500">Property Class {selectedBolt.propertyClass}</p></div>
                                <div><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-amber-800">Thread and head</p><p className="mt-1 text-sm font-bold text-slate-950">{selectedBolt.threadPitchMm}mm coarse pitch</p><p className="mt-0.5 text-[10px] text-slate-500">{selectedBolt.driveSizeMm}mm hex drive</p></div>
                                <div><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-amber-800">Matching set</p><p className="mt-1 text-xs font-bold text-slate-950">{selectedBolt.matchingNut}</p><p className="mt-0.5 text-[10px] text-slate-500">{selectedBolt.matchingWasher}</p></div>
                                <div><p className="text-[9px] font-bold uppercase tracking-[0.13em] text-amber-800">Finish review</p><p className="mt-1 text-xs font-bold text-amber-950">{selectedBolt.finishSpec}</p><p className="mt-0.5 text-[10px] text-amber-800">Confirm suitability for exterior exposure</p></div>
                              </div>
                            ) : (
                              <Field label="Custom bolt specification" wide>
                                <textarea rows={2} value={record.profileSpec} onChange={(event) => updateRecord(record.id, "profileSpec", event.target.value)} className={inputClass} />
                              </Field>
                            )}
                          </>
                        ) : (
                          <Field label="Profile / specification" wide>
                            <textarea rows={2} value={record.profileSpec} onChange={(event) => updateRecord(record.id, "profileSpec", event.target.value)} className={inputClass} />
                          </Field>
                        )}
                        <Field label="Length rule">
                          <input value={record.lengthRule} onChange={(event) => updateRecord(record.id, "lengthRule", event.target.value)} className={inputClass} />
                        </Field>
                        <Field label="Quantity rule">
                          <input value={record.quantityRule} onChange={(event) => updateRecord(record.id, "quantityRule", event.target.value)} className={inputClass} disabled={Boolean(record.componentId && inheritsComponentQuantityRule)} />
                        </Field>
                        <Field label="Baseline quantity">
                          <input type="number" min="0" step="0.01" value={record.baselineQuantity} onChange={(event) => updateRecord(record.id, "baselineQuantity", event.target.value)} className={inputClass} disabled={record.geometryControlled} />
                          {record.geometryControlled ? <span className="mt-1 block text-[10px] text-sky-700">Calculated from the selected {productCode} geometry.</span> : null}
                        </Field>
                        <Field label="Baseline member length (m)">
                          <input type="number" min="0" step="0.001" value={record.baselineLengthM} onChange={(event) => updateRecord(record.id, "baselineLengthM", event.target.value)} className={inputClass} disabled={!["ton", "m"].includes(record.pricingUnit)} />
                        </Field>
                        <Field label="Galvanised / primary rate">
                          <input type="number" min="0" step="0.01" value={record.galvanisedRate} onChange={(event) => updateRecord(record.id, "galvanisedRate", event.target.value)} className={inputClass} disabled={record.sharedBracketSchedule} />
                        </Field>
                        <Field label="ZAM rate">
                          <input type="number" min="0" step="0.01" value={record.zamRate} onChange={(event) => updateRecord(record.id, "zamRate", event.target.value)} className={inputClass} disabled={record.sharedBracketSchedule} />
                        </Field>
                        <Field label="Mild-steel / alternate rate">
                          <input type="number" min="0" step="0.01" value={record.mildSteelRate} onChange={(event) => updateRecord(record.id, "mildSteelRate", event.target.value)} className={inputClass} />
                        </Field>
                        <Field label={selectedProfile ? "Verified mass override kg/m" : "Mass kg/m"}>
                          <input type="number" min="0" step="0.0001" value={record.massKgPerM} onChange={(event) => updateMassOverride(record.id, event.target.value)} className={inputClass} disabled={Boolean(record.componentId)} />
                          {selectedProfile && !record.componentId ? <span className="mt-1 flex items-start justify-between gap-3 text-[10px] leading-4 text-slate-500"><span>The selected profile supplied {selectedProfile.calculatedMassKgPerM.toFixed(4)} kg/m. Editing this field marks the value as verified/manual.</span><button type="button" onClick={() => restoreProfileMass(record.id)} className="shrink-0 font-bold text-sky-700 hover:text-sky-900">Use profile mass</button></span> : null}
                        </Field>
                        <Field label="Waste %">
                          <input type="number" min="0" step="0.1" value={record.wastePercent} onChange={(event) => updateRecord(record.id, "wastePercent", event.target.value)} className={inputClass} />
                        </Field>
                        <Field label="Fabrication allowance">
                          <input type="number" min="0" step="0.01" value={record.fabricationAllowance} onChange={(event) => updateRecord(record.id, "fabricationAllowance", event.target.value)} className={inputClass} />
                        </Field>
                        <Field label="Coating allowance">
                          <input type="number" min="0" step="0.01" value={record.coatingAllowance} onChange={(event) => updateRecord(record.id, "coatingAllowance", event.target.value)} className={inputClass} />
                        </Field>
                        <Field label="Commercial uplift %">
                          <input type="number" min="0" step="0.1" value={record.marginPercent} onChange={(event) => updateRecord(record.id, "marginPercent", event.target.value)} className={inputClass} />
                        </Field>
                        <Field label="Supplier">
                          <input value={record.supplierName} onChange={(event) => updateRecord(record.id, "supplierName", event.target.value)} placeholder="Supplier name" className={inputClass} />
                        </Field>
                        <Field label="Supplier quote / reference">
                          <input value={record.supplierQuoteReference} onChange={(event) => updateRecord(record.id, "supplierQuoteReference", event.target.value)} placeholder="Quote, price list, or reference" className={inputClass} />
                        </Field>
                        <Field label="Effective date">
                          <input type="date" value={record.effectiveDate} onChange={(event) => updateRecord(record.id, "effectiveDate", event.target.value)} className={inputClass} />
                        </Field>
                        <Field label="Approved by">
                          <input value={record.approvedBy} onChange={(event) => updateRecord(record.id, "approvedBy", event.target.value)} placeholder="Required to confirm" className={inputClass} />
                        </Field>
                        <Field label="Notes" wide>
                          <textarea rows={2} value={record.notes} onChange={(event) => updateRecord(record.id, "notes", event.target.value)} className={inputClass} />
                        </Field>
                      </div>
                      <div className="mt-5 grid gap-px border border-slate-200 bg-slate-200 sm:grid-cols-3 lg:grid-cols-6">
                        {[
                          ["Raw", lineCost.rawCost],
                          ["Waste", lineCost.wasteCost],
                          ["Fabrication", lineCost.fabricationCost],
                          ["Coating", lineCost.coatingCost],
                          ["Uplift", lineCost.marginCost],
                          ["Line total", lineCost.totalCost],
                        ].map(([label, value]) => <div key={label} className={label === "Line total" ? "bg-slate-950 p-3 text-white" : "bg-white p-3"}><p className="text-[9px] font-bold uppercase tracking-[0.12em] opacity-55">{label}</p><p className="mt-1 text-sm font-bold">{formatMoney(value)}</p></div>)}
                      </div>
                      {!completeness.ready ? <div className="mt-4 border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><strong>Complete before approval:</strong> {completeness.missing.join(", ")}.</div> : null}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[10px] text-slate-500"><span>Revision {record.revisionNumber || 1}{record.approvedAt ? ` · approved ${new Date(record.approvedAt).toLocaleDateString("en-ZA")}` : ""}</span><span>Every save records the previous values in pricing history.</span></div>
                      {revisions.some((revision) => revision.pricingItemId === record.id) ? (
                        <div className="mt-4 border-t border-slate-200 pt-4">
                          <p className="text-[9px] font-bold uppercase tracking-[0.13em] text-slate-400">Recent revisions</p>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {revisions.filter((revision) => revision.pricingItemId === record.id).slice(0, 4).map((revision) => (
                              <div key={revision.id} className="border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                                <div className="flex items-center justify-between gap-3"><strong className="text-slate-900">Revision {revision.revisionNumber}</strong><span>{new Date(revision.createdAt).toLocaleDateString("en-ZA")}</span></div>
                                <p className="mt-1">{revision.changedBy || "Smart Steel team"} · {revision.changeNote}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                      <div className="mt-5 flex justify-end">
                        <button
                          type="button"
                          disabled={savingId === record.id || !schemaReady}
                          onClick={() => saveRecord(record)}
                          className="inline-flex items-center gap-2 bg-slate-950 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Save className="h-4 w-4" /> {savingId === record.id ? "Saving..." : "Save pricing line"}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        </details>
      ))}
      </section>
      ) : null}
    </div>
  )
}
