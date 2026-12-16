"use client"

import { createContext, useContext, useMemo, useState } from "react"
import { ChevronDown } from "lucide-react"
import Link from "../../../components/BuilderEntryLink"
import { ATLAS_LENGTH_OPTIONS } from "../../../lib/atlasConfiguration"
import { ATLAS_WAREHOUSE_WIDTH_OPTIONS } from "../../../lib/estimates/atlasWarehouseOptions"
import { buildAtlasOption, formatWarehouseCurrency as rand } from "../warehouseCostData"

const Selection = createContext(null)

export function PriceSelection({ children }) {
  const [width, setWidth] = useState(10)
  const [length, setLength] = useState(20)
  const [scope, setScope] = useState("roof_only")
  const kit = useMemo(() => buildAtlasOption(width, length), [width, length])
  const prices = kit.prices.ZAM
  return (
    <Selection.Provider value={{ kit, setWidth, setLength, scope, setScope, prices, price: prices[scope] }}>
      {children}
    </Selection.Provider>
  )
}

export function SelectedBuildLink({ placement, className, children }) {
  const { price } = useContext(Selection)
  return <Link className={className} href={price.url + "&source=warehouse-cost&sourcePage=2027&sourcePlacement=" + placement}>{children}</Link>
}

export function PriceSelector({ scopeNames }) {
  const { kit, setWidth, setLength, scope, setScope, price } = useContext(Selection)
  const field = "mt-1.5 block h-12 w-full cursor-pointer appearance-none rounded-lg border border-[#bfd3df] bg-white pl-3 pr-9 text-base font-semibold shadow-sm transition hover:border-[#0043f3] focus-visible:outline-2 focus-visible:outline-[#0043f3]"
  const arrow = <ChevronDown aria-hidden="true" size={18} className="pointer-events-none absolute bottom-[15px] right-3 text-[#0043f3]" />
  return (
    <>
      <fieldset className="mt-5 grid grid-cols-2 gap-3 text-sm font-semibold sm:grid-cols-[1fr_1fr_2fr]">
        <legend className="sr-only">Choose your Atlas warehouse</legend>
        <label className="relative">Width
          <select className={field} value={kit.width} onChange={e => setWidth(Number(e.target.value))}>
            {ATLAS_WAREHOUSE_WIDTH_OPTIONS.map(m => <option key={m} value={m}>{m} m</option>)}
          </select>
          {arrow}
        </label>
        <label className="relative">Length
          <select className={field} value={kit.length} onChange={e => setLength(Number(e.target.value))}>
            {ATLAS_LENGTH_OPTIONS.map(m => <option key={m} value={m}>{m} m</option>)}
          </select>
          {arrow}
        </label>
        <label className="relative col-span-2 sm:col-span-1">Kit includes
          <select className={field} value={scope} onChange={e => setScope(e.target.value)}>
            {Object.entries(scopeNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
          {arrow}
        </label>
      </fieldset>
      <div aria-live="polite" aria-atomic="true" className="mt-4">
        <p className="font-semibold">{kit.areaLabel} · Atlas {kit.productCode} · {kit.wallHeight} m eaves · ZAM steel</p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-4">
          <strong className="text-4xl text-[#0043f3] sm:text-5xl">{rand(price.total / kit.area)}/m²</strong>
          <span className="text-lg font-semibold">{price.label} excl. VAT</span>
        </p>
        {scope === "fully_enclosed" && <p className="mt-2 text-sm">Both gable ends remain open.</p>}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <SelectedBuildLink placement="hero" className="rounded-lg bg-[#0043f3] px-5 py-4 font-bold text-white hover:bg-[#001d2e]">View my {kit.areaLabel} build in 3D →</SelectedBuildLink>
        <a href="#prices" className="py-2 font-bold text-[#0043f3] hover:underline">Compare six sizes ↓</a>
      </div>
    </>
  )
}

export function PriceBreakdown() {
  const { kit, prices, price, scope } = useContext(Selection)
  const rows = [
    ["Steel frame", prices.structure_only.total],
    ["Roof sheeting", Math.round(prices.roof_only.total) - Math.round(prices.structure_only.total)],
    ["Both side walls", Math.round(prices.fully_enclosed.total) - Math.round(prices.roof_only.total)],
  ]
  return (
    <>
      <p>{kit.width} m × {kit.length} m Atlas {kit.productCode}, excluding VAT:</p>
      <dl className="divide-y divide-[#bfd3df]">
        {rows.map(([label, amount], i) => (
          <div key={label} className="flex justify-between gap-2 py-3">
            <dt>{label}{((i === 1 && scope === "structure_only") || (i === 2 && scope !== "fully_enclosed")) && " (optional extra)"}</dt>
            <dd className="whitespace-nowrap tabular-nums">{rand(amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-2 py-3 font-bold text-[#0043f3]">
          <dt>Selected kit total</dt><dd>{price.label}</dd>
        </div>
      </dl>
    </>
  )
}
