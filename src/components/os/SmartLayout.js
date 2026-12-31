"use client"

import HoedspruitPlans from "./HoedspruitPlans"
import { useState } from "react"
import { library, schedule, sizes } from "../../lib/smartLayout.mjs"

const sample = { beds: 3, baths: 2, halfBaths: 0, kitchens: 1, dining: 1, living: 1,
  livingLayout: "Open plan living", extras: ["Covered patio"] }
const swatches = { Social: "#ff5b36", Private: "#25384a", Service: "#97a5ad", Outdoor: "#b6c4a6" }
const field = "min-w-0 rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-900"
const link = "text-xs font-semibold text-[#ab3218] hover:underline"
const area = n => Number(n.toFixed(2)) + " m²"

function Measure({ label, value, onChange, min = 100, max = 100000 }) {
  return <input key={value} type="number" step={min===0?"any":1} min={min} max={max} aria-label={label}
    className={field + " w-[4.7rem] tabular-nums invalid:border-red-500"}
    defaultValue={value}
    onKeyDown={e => { if (e.key === "Enter") e.target.blur() }}
    onBlur={e => {
      const input = e.target
      if (!input.value || !input.validity.valid) input.value = value
      else if (+input.value !== value) onChange(+input.value)
    }} />
}

export default function SmartLayout({ project, save, brief }) {
  const [demo, setDemo] = useState(() => typeof window !== "undefined" && window.location.hash === "#hoedspruit")
  const [trial, setTrial] = useState({})
  const plan = demo ? trial : project.layout || {}
  const { rooms, totals, net, allowance, enclosed, covered, open } = schedule(demo ? sample : project.smart, plan)
  const roof = !!plan.roof
  const target = Number(demo ? (roof ? 140 : 120) : project.floorArea) || 0
  const delta = +(target - (roof ? covered : enclosed)).toFixed(2)
  const active = rooms.filter(r => !r.hidden)
  const update = changes => (demo ? setTrial : save)({ ...plan, ...changes })
  const edit = (id, changes) => update({ edits: { ...plan.edits, [id]: { ...plan.edits?.[id], ...changes } } })
  function remove(room) {
    if (!room.manual) return edit(room.id, { hidden: true })
    const edits = { ...plan.edits }
    delete edits[room.id]
    update({ edits, additions: plan.additions.filter(a => a.id !== room.id) })
  }
  return <section key={demo ? "sample" : "project"} className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Smart Layout</h2>
        <p className="mt-1 text-slate-500">{demo ? "Hoedspruit example · Changes stay in this preview only." : "Room schedule from Smart Brief · Changes are saved with this project."}</p>
      </div>
      <div className="flex items-center gap-5">
        {!demo && <button className={link} onClick={brief}>Edit brief</button>}
        <button className={field + " font-semibold"} onClick={() => setDemo(!demo)}>{demo ? "Back to project" : "Try Hoedspruit example"}</button>
      </div>
    </div>
    {demo ? <HoedspruitPlans rooms={active} /> :
    <div id="rooms" className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <aside className="rounded-2xl border border-slate-200 bg-white p-5 xl:sticky xl:top-5 xl:col-start-2 xl:row-start-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold">Area summary</h3>
          <select aria-label="Compare floor area with" className={field} value={roof ? "roof" : "inside"} onChange={e => update({ roof: e.target.value === "roof" })}>
            <option value="inside">Enclosed</option><option value="roof">Under roof</option>
          </select>
        </div>
        <div aria-live="polite" className="my-4">
          <strong className="text-3xl tracking-tight">{area(roof ? covered : enclosed)}</strong>
          <p className={"mt-1 text-sm " + (target && delta < 0 ? "text-[#ab3218]" : "text-slate-500")}>
            {target ? (delta === 0 ? "On target" : area(Math.abs(delta)) + (delta < 0 ? " over" : " below")) + " · " + area(target) + " target" : "Set a floor area in Brief to compare."}
          </p>
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
          {Object.entries(totals).map(([zone, n]) => <span key={zone} style={{ background: swatches[zone], width: 100 * n / (covered || 1) + "%" }} />)}
        </div>
        <dl className="mt-4 space-y-2 tabular-nums">
          {Object.entries({ "Indoor rooms": net, "Walls & circulation": allowance, Enclosed: enclosed, "Covered outdoor": totals.Outdoor, "Under roof": covered }).map(([name, n]) =>
            <div key={name} className={"flex justify-between " + (["Enclosed","Under roof"].includes(name) ? "border-t border-slate-100 pt-2 font-bold" : "text-slate-600")}>
              <dt>{name}</dt><dd>{area(n)}</dd>
            </div>)}
        </dl>
        <label className="mt-5 flex items-center justify-between gap-2 text-xs">Walls & circulation (% of indoor rooms)
          <Measure label="Walls and circulation percent" min={0} max={100} value={plan.percent ?? 15} onChange={percent => update({ percent })} />
        </label>
        <p className="mt-4 text-xs leading-5 text-slate-500">Garage bays count as enclosed. Patio and braai areas count as covered. Exclude overlapping spaces to avoid counting them twice.</p>
      </aside>
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">Room schedule <span className="ml-1 font-normal text-slate-400">{active.length}</span></h3>
          <div className="flex rounded-xl bg-slate-100 p-1">
            {sizes.map((name, i) => <button key={name} aria-pressed={(plan.size ?? 1) === i}
              onClick={() => update({ size: i })} className="rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-[#ab3218] aria-pressed:shadow-sm sm:px-3">{name}</button>)}
          </div>
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-500">Edit dimensions in millimetres. Custom sizes stay fixed when you change presets. Select Reset to follow the preset again.</p>
        {!rooms.length && <div className="py-10 text-center text-slate-500">Choose rooms in <button className={link} onClick={brief}>Smart Brief</button> or add a room below.</div>}
        {Object.keys(totals).map(zone => {
          const group = rooms.filter(r => r.zone === zone)
          if (!group.length) return null
          return <div key={zone} className="mt-6">
            <h4 className="flex items-center gap-2 border-b border-slate-200 pb-2 font-bold">
              <span className="size-2 rounded-full" style={{ background: swatches[zone] }} />
              {zone === "Social" && open ? "Open-plan living" : zone}
              <span className="ml-auto">{area(totals[zone])}</span>
            </h4>
            {group.map(r => <div key={r.id} className="flex flex-wrap items-center gap-2 border-b border-slate-100 py-3 last:border-0">
              <div className="w-full sm:w-auto sm:flex-1">
                {r.type === "custom" ? <input aria-label="Room name" className={field + " w-full"} value={r.name} onChange={e => edit(r.id, { name: e.target.value })} /> : r.name}
              </div>
              {r.hidden ? <button className={link} onClick={() => edit(r.id, { hidden: false })}>Restore</button> : <>
                <Measure label={r.name + " width"} value={Math.round(r.width*1000)} onChange={w => edit(r.id, { dimensions: [w/1000, r.length] })} />
                ×
                <Measure label={r.name + " length"} value={Math.round(r.length*1000)} onChange={l => edit(r.id, { dimensions: [r.width, l/1000] })} />
                <span className="ml-auto w-20 text-right font-semibold tabular-nums">{area(r.area)}</span>
                <div className="flex gap-2 sm:w-24 sm:justify-end">
                  {r.custom && <button className={link} onClick={() => edit(r.id, { dimensions: null })}>Reset</button>}
                  <button className="text-xs text-slate-500 hover:text-[#ab3218]" aria-label={(r.manual ? "Remove " : "Exclude ") + r.name} onClick={() => remove(r)}>{r.manual ? "Remove" : "Exclude"}</button>
                </div>
              </>}
            </div>)}
          </div>
        })}
        <select aria-label="Add room from library" className={field + " mt-5 w-full font-semibold"} value="" onChange={e => update({ additions: [...(plan.additions || []), { id: crypto.randomUUID(), type: e.target.value }] })}>
          <option disabled value="">+ Add room from library</option>
          {Object.entries(library).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <p className="mt-4 text-xs leading-5 text-slate-500">Planning allowances only. The first bedroom is the main bedroom. With multiple bathrooms, one is treated as an en-suite. Layout edits leave the brief and estimate unchanged.</p>
      </div>
    </div>}
  </section>
}
