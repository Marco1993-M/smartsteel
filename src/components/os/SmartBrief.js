"use client"
import { useState } from "react"
import { briefFields } from "../../lib/pequenoConcept"
import { choices, composeBrief, draftChanges, livingLayout } from "../../lib/smartBrief.mjs"

const field =
  "mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:outline-[#ff5b36]"
const card = "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
const subtle = "text-xs font-normal text-slate-500"
export default function SmartBrief({ project, save, review }) {
  const [editing, setEditing] = useState(false)
  const s = project.smart || {}
  const draft = composeBrief(project)
  function change(key, value) {
    const smart = { ...s, [key]: value }
    if (key === "livingLayout") {
      smart.qualities = (s.qualities || []).filter((x) => x !== "Open plan")
      if (value && [s.kitchens, s.dining, s.living].every((n) => n == null || n === "")) {
        smart.kitchens = smart.dining = smart.living = 1
      }
    }
    if (key === "interior" && value.length > 1) {
      smart.interior =
        value.at(-1) === "To be confirmed" ? ["To be confirmed"] : value.filter((x) => x !== "To be confirmed")
    }
    if (key === "style" && (!value || value === smart.influence)) delete smart.influence
    save({ smart })
  }
  const changes = draftChanges(project, draft)
  const pending = briefFields.some(([k]) => k in changes && (project[k] || "") !== changes[k])
  const hasText = briefFields.some(([k]) => project[k]?.trim())
  function select(key, label) {
    const secondary = key === "influence"
    const options = secondary ? choices.style.filter((v) => v !== s.style) : choices[key]
    return (
      <label className="min-w-0 text-xs font-semibold" key={key}>
        {label}
        <span className="relative block">
          <select
            disabled={secondary && !s.style}
            className={
              field +
              " appearance-none cursor-pointer pr-9 hover:border-slate-400 disabled:cursor-default disabled:bg-slate-50 disabled:text-slate-400"
            }
            value={key === "livingLayout" ? livingLayout(s) : s[key] || ""}
            onChange={(e) => change(key, e.target.value)}
          >
            <option value="">{secondary ? "None" : "Choose…"}</option>
            {options.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-500"
            viewBox="0 0 16 16"
          >
            <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
        </span>
      </label>
    )
  }
  function counts(entries) {
    return (
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
        {entries.map(([key, label]) => {
          const count = Number(s[key]) || 0
          const step = (delta) => (
            <button
              type="button"
              aria-label={(delta < 0 ? "Decrease " : "Increase ") + label}
              disabled={delta < 0 && !count}
              onClick={() => change(key, count + delta)}
              className="size-9 shrink-0 rounded-lg text-lg text-slate-700 hover:bg-orange-50 hover:text-[#a13016] disabled:text-slate-300"
            >
              {delta < 0 ? "−" : "+"}
            </button>
          )
          return (
            <div
              key={key}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-2 focus-within:border-[#ff5b36]"
            >
              <label className="px-1 py-1 text-xs font-medium" htmlFor={"brief-" + key}>
                {label}
              </label>
              <div className="mt-1 flex items-center rounded-lg bg-white ring-1 ring-slate-200">
                {step(-1)}
                <input
                  id={"brief-" + key}
                  type="number"
                  min="0"
                  inputMode="numeric"
                  placeholder="—"
                  className="h-9 min-w-0 flex-1 bg-transparent text-center text-sm font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                  value={s[key] ?? ""}
                  onChange={(e) =>
                    change(key, e.target.value === "" ? "" : Math.max(0, Math.floor(+e.target.value)))
                  }
                />
                {step(1)}
              </div>
            </div>
          )
        })}
      </div>
    )
  }
  function pills(key, title, options = choices[key]) {
    return (
      <fieldset className="mt-5">
        <legend className="mb-2 text-xs font-semibold">{title}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((v) => {
            const items = s[key] || [],
              on = items.includes(v)
            return (
              <button
                key={v}
                aria-pressed={on}
                className="rounded-full border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-[#ff5b36] aria-pressed:border-[#ff5b36] aria-pressed:bg-orange-50 aria-pressed:text-[#a13016]"
                onClick={() => change(key, on ? items.filter((x) => x !== v) : [...items, v])}
              >
                {v}
              </button>
            )
          })}
        </div>
      </fieldset>
    )
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
      <section className={card}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-semibold tracking-tight">Smart Brief</h3>
          <span className={subtle}>All fields optional</span>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {select("use", "Residence")}
          {select("work", "Project type")}
          {select("storeys", "Levels")}
          {select("site", "Site status")}
          {select("land", s.site === "Still looking" ? "Preferred terrain" : "Terrain")}
          {[
            ["area", "Floor area (m²)"],
            ["budget", "Build budget (R)"],
          ].map(([key, title]) => (
            <label
              className={
                key === "budget" ? "col-span-full text-xs font-semibold" : "min-w-0 text-xs font-semibold"
              }
              key={key}
            >
              {title}
              <input
                className={field}
                type="number"
                min="0"
                placeholder="—"
                value={(key === "area" ? project.floorArea : s[key]) ?? ""}
                onChange={(e) => {
                  const value =
                    e.target.value === ""
                      ? ""
                      : Math.max(0, key === "area" ? +e.target.value : Math.floor(+e.target.value))
                  if (key === "area") save({ floorArea: value })
                  else change(key, value)
                }}
              />
            </label>
          ))}
        </div>
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h4 className="text-sm font-semibold">Rooms</h4>
          {counts([
            ["beds", "Bedrooms"],
            ["baths", "Bathrooms"],
            ["halfBaths", "Half baths (guest WCs)"],
            ["study", "Studies"],
            ["garage", "Garage bays"],
          ])}
        </div>
        <div className="mt-5">
          {select("livingLayout", "Living layout")}
          {counts([
            ["kitchens", "Kitchens"],
            ["dining", "Dining rooms"],
            ["living", "Living rooms"],
          ])}
        </div>
        {pills("extras", "Additional spaces")}
        <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
          {select("style", "Primary architectural style")}
          {select("influence", "Secondary influence (optional)")}
          <div className="sm:col-span-2">{select("configuration", "Building configuration (optional)")}</div>
        </div>
        {pills("qualities", "Spatial qualities")}
        {pills("finishes", "Construction")}
        {s.finishes?.some((x) => !choices.finishes.includes(x)) &&
          pills(
            "finishes",
            "Previous materials · remove to reassign below",
            s.finishes.filter((x) => !choices.finishes.includes(x)),
          )}
        {pills("exterior", "Exterior finishes")}
        {pills("interior", "Interior finishes")}
        {pills("priorities", "Design priorities")}
        <label className="mt-6 block text-xs font-semibold">
          Personal touches
          <textarea
            className={field}
            rows={3}
            placeholder="Add a sentence in the client’s voice or your own. This appears as written."
            value={s.personal || ""}
            onChange={(e) => change("personal", e.target.value)}
          />
        </label>
        <p className="mt-2 text-xs text-slate-500">
          Use Overview for private notes. Floor area is shared with Overview.
        </p>
      </section>
      <section id="smart-draft" className={card + " lg:sticky lg:top-4 lg:max-h-[90vh] lg:overflow-auto"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Client brief</h3>
          <button
            disabled={!pending}
            className="rounded-xl bg-[#ff5b36] px-4 py-2.5 font-semibold text-slate-950 disabled:bg-slate-100 disabled:text-slate-500"
            onClick={() => save(changes)}
          >
            {hasText ? "Update brief" : "Generate brief"}
          </button>
        </div>
        <p className="my-4 text-xs leading-5 text-slate-500" role="status">
          {pending
            ? "Edit the draft now or generate it as written. Updates keep your edits."
            : hasText
              ? "Edit any paragraph below. Your changes save automatically."
              : "Choose a few details to get started, or write your own brief."}
        </p>
        {briefFields.map(([key, title, hint, optional]) => {
          const value = project[key] || ""
          const custom = Object.hasOwn(project.generatedBrief || {}, key)
            ? value !== project.generatedBrief[key]
            : !!value
          if (!editing && !value && !custom && !draft[key]) return null
          const preview = !custom && !value && draft[key]
          const suggestion = !preview && draft[key] !== value && draft[key]
          return (
            <div key={key} className="border-t border-slate-100 py-4">
              <label className="block font-semibold">
                {title}
                {optional && <span className={"ml-2 " + subtle}>Off by default in PDF</span>}
                <textarea
                  aria-label={title}
                  rows={Math.min(10, Math.max(2, Math.ceil((preview || value).length / 52) + 1))}
                  className={field + " leading-6"}
                  placeholder={hint}
                  value={preview || value}
                  onChange={(e) =>
                    save({
                      [key]: e.target.value,
                      generatedBrief: { ...project.generatedBrief, [key]: project.generatedBrief?.[key] ?? null },
                    })
                  }
                />
              </label>
              {custom && <span className={subtle}>Edited · protected from updates</span>}
              {suggestion && (
                <details className="mt-2 text-xs leading-5">
                  <summary className="cursor-pointer font-semibold text-[#ac361b]">Suggested wording</summary>
                  <p className="my-2 whitespace-pre-line">{suggestion}</p>
                  <button
                    className="underline"
                    onClick={() => {
                      if (!value || window.confirm("Replace your wording for this section only?"))
                        save({
                          [key]: suggestion,
                          generatedBrief: { ...project.generatedBrief, [key]: suggestion },
                        })
                    }}
                  >
                    Use this wording
                  </button>
                </details>
              )}
              {project.pdfSections?.[key]?.copy != null && (
                <p className={subtle}>
                  The PDF uses separate wording. Select “Use brief” in Design concept to sync it.
                </p>
              )}
            </div>
          )
        })}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button className="text-xs font-semibold text-slate-600" onClick={() => setEditing(!editing)}>
            {editing ? "Hide unused sections" : "Show all sections"}
          </button>
          <button
            className="font-semibold text-[#ad3419]"
            onClick={() => {
              if (pending) save(changes)
              review()
            }}
          >
            {pending ? "Apply & review PDF →" : "Review client PDF →"}
          </button>
        </div>
      </section>
    </div>
  )
}
