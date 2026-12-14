"use client"

import { createPortal } from "react-dom"
import { useEffect, useState, useMemo } from "react"
import {
  SlidersHorizontal,
  ChevronDown,
  Plus,
  Save,
  RotateCcw,
  Copy,
  Trash2,
  GripVertical,
  ArrowUp,
  ArrowDown,
} from "lucide-react"
import { RateDescription, RateDialog } from "./ResidentialRates"
import { applyRate, buildLibrary, newEstimate, rateKey, rateFields } from "../../lib/residentialRates.mjs"
import { calculate, groups, openDraft } from "../../lib/residentialEstimate.mjs"

const money = (n) => (n == null ? "—" : "R " + n.toLocaleString("en-ZA", { maximumFractionDigits: 2 }))
const input =
  "block w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:outline-[#ff5b36]"
const card = "rounded-2xl border border-slate-200 bg-white p-4"
const btn =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
const muted = "text-xs leading-5 text-slate-500"
const label = "block min-w-0 space-y-1 text-xs font-semibold text-slate-600"
function NumberBox({ title, value, change, placeholder = "—" }) {
  return (
    <input
      aria-label={title}
      className={input}
      type="number"
      min="0"
      step="any"
      inputMode="decimal"
      value={value}
      placeholder={placeholder}
      onChange={(e) => change(e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))}
    />
  )
}

function readProjects(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]")
  } catch {
    return null
  }
}

export default function ResidentialEstimator({ owner }) {
  const key = "lsf.estimates.v1." + owner
  const ratesKey = "lsf.rates.v1." + owner
  const [history, setHistory] = useState(() => readProjects(ratesKey))
  const library = useMemo(() => buildLibrary(history || []), [history])
  const [rateId, setRateId] = useState(null)
  const [projects, setProjects] = useState(() => readProjects(key))
  const [project, setProject] = useState(() => (projects?.[0] ? openDraft(projects[0]) : newEstimate(library)))
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState("")
  const [pricing, setPricing] = useState(false)
  const [folded, setFolded] = useState([])
  const [removed, setRemoved] = useState(null)
  const sections = [...groups.map(([name]) => ({ id: name, name })), ...(project.sections || [])]
  const result = calculate(project)
  const { pending, profit, achieved, selling, direct, overhead, contingency, floor } = result
  useEffect(() => {
    if (!dirty) return
    function warn(e) {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
  function update(patch) {
    setProject((p) => ({ ...p, ...patch }))
    setDirty(true)
    setMessage("")
  }
  function edit(id, patch) {
    update({ rows: project.rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) })
  }
  const rateRow = project.rows.find((r) => r.id === rateId)
  function applyToQuote(rate) {
    edit(rateId, rateFields(rate))
    setRateId(null)
  }
  function saveRate(rate) {
    const latest = readProjects(ratesKey)
    if (!Array.isArray(latest)) return "Rate storage unavailable. Keep the quote open."
    if (JSON.stringify(latest) !== JSON.stringify(history)) {
      setHistory(latest)
      return "The library changed in another tab. Review the current rate before saving."
    }
    const next = [...latest, rate]
    try {
      localStorage.setItem(ratesKey, JSON.stringify(next))
    } catch {
      return "Could not save this rate. Check browser storage."
    }
    setHistory(next)
    applyToQuote(rate)
    setMessage("Rate saved · Save draft to keep quote edits")
  }
  function switchTo(id) {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return
    setFolded([])
    setRemoved(null)
    setProject(id ? openDraft(projects?.find((p) => p.id === id)) : newEstimate(library))
    setMessage("")
    setDirty(false)
  }
  function save() {
    if (!project.name.trim()) return setMessage("Name the project before saving.")
    const list = readProjects(key)
    if (!Array.isArray(list)) return setMessage("Browser storage unavailable. Keep this tab open.")
    if (project.id && list.find((p) => p.id === project.id)?.updated !== project.updated)
      return setMessage("This estimate changed in another tab. Save a copy instead.")
    try {
      const saved = { ...project, id: project.id || crypto.randomUUID(), updated: Date.now() }
      const next = [saved, ...list.filter((p) => p.id !== saved.id)]
      localStorage.setItem(key, JSON.stringify(next))
      setProjects(next)
      setProject(saved)
      setDirty(false)
      setMessage("Saved in this browser.")
    } catch {
      setMessage("Could not save in this browser. Keep this tab open.")
    }
  }
  function number(field, title) {
    return (
      <label key={field} className={label}>
        <span>{title}</span>
        <NumberBox title={title} value={project[field]} change={(value) => update({ [field]: value })} />
      </label>
    )
  }
  function select(field, title, choices) {
    return (
      <label className={label}>
        <span>{title}</span>
        <select className={input} value={project[field]} onChange={(e) => update({ [field]: e.target.value })}>
          {choices.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
    )
  }
  function addLine(group, source, after) {
    const line = {
      name: "New item",
      unit: "sum",
      qty: 1,
      basis: "",
      cost: "",
      sell: "",
      ...source,
      enabled: true,
      group,
      id: crypto.randomUUID(),
      custom: true,
    }
    const rows = [...project.rows]
    rows.splice(after ? rows.findIndex((r) => r.id === after) + 1 : rows.length, 0, line)
    update({ rows })
    requestAnimationFrame(() => document.getElementById(line.id)?.select())
  }
  function move(id, target) {
    const rows = [...project.rows]
    const from = rows.findIndex((r) => r.id === id),
      to = rows.findIndex((r) => r.id === target)
    if (from < 0 || to < 0 || rows[from].group !== rows[to].group || from === to) return
    rows.splice(to, 0, rows.splice(from, 1)[0])
    update({ rows })
  }
  function reviewMissing(group) {
    const target = group ?? sections.find((s) => result.lines.some((r) => r.group === s.id && r.pending))?.id
    if (!target) return
    setPricing(false)
    setFolded((current) => current.filter((id) => id !== target))
    requestAnimationFrame(() => {
      const field = document.getElementById("trade-" + target)?.querySelector("[data-missing] input")
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: "center" })
    })
  }
  function addSection() {
    const id = crypto.randomUUID()
    update({ sections: [...(project.sections || []), { id, name: "New section" }] })
    requestAnimationFrame(() => document.getElementById(id)?.select())
  }

  const [headerTarget, setHeaderTarget] = useState(null)
  useEffect(() => {
    setHeaderTarget(document.getElementById("os-lsf-header-tools"))
  }, [])
  const actions = (
    <div className="flex w-full items-center justify-end gap-2 [&_button:focus-visible]:outline-[#ff5b36]">
      <select
        aria-label="Saved projects"
        className={input + " flex-1 sm:w-52 sm:flex-none"}
        value={project.id || ""}
        onChange={(e) => switchTo(e.target.value)}
      >
        <option value="">New estimate</option>
        {projects?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <button className={btn} onClick={() => switchTo("")}>
        <Plus size={16} />
        New
      </button>
      {project.id && (
        <button
          title="Duplicate quote"
          className={btn}
          onClick={() => update({ id: null, name: project.name + " copy" })}
        >
          <Copy size={16} />
          <span className="hidden sm:inline">Duplicate</span>
        </button>
      )}
    </div>
  )
  return (
    <div className="mx-auto max-w-[1480px] space-y-4 p-3 text-slate-900 sm:px-6 sm:py-3 [&_input]:accent-[#ff5b36] [&_:focus-visible]:outline-[#ff5b36]">
      {rateRow && (
        <RateDialog
          row={rateRow}
          library={library}
          history={history || []}
          close={() => setRateId(null)}
          save={saveRate}
          apply={applyToQuote}
        />
      )}
      {headerTarget ? createPortal(actions, headerTarget) : actions}
      <details className={card + " group"} open>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold">
          Client discovery{" "}
          <span className="ml-auto truncate text-xs font-normal text-slate-500 group-open:hidden">
            {project.name} {floor ? " · " + floor + " m²" : ""}
          </span>
          <ChevronDown size={16} className="shrink-0 text-slate-500 group-open:rotate-180" />
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className={label + " col-span-2"}>
            <span>Project name</span>
            <input
              className={input}
              placeholder="Client or site"
              value={project.name}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          {select("scope", "Scope", ["Turnkey", "White box"])}
          {select("finish", "Finish brief", ["Essential", "Standard", "Premium"])}
          {select("foundation", "Floor system", ["Slab", "Suspended"])}
          {number("floorArea", "Floor area (m²)")}
          {number("baths", "Bathrooms")}
          {number("kitchens", "Kitchens")}
        </div>
      </details>
      <div className="sticky top-0 z-20 rounded-2xl bg-[#262422] px-4 py-3 text-white shadow-sm">
        <div className="flex items-center gap-2 sm:gap-4">
          {[
            ["Known costs", direct],
            [profit == null ? "Priced items" : "Selling excl. VAT", selling],
            ["Profit", profit],
            ["Margin", achieved == null ? "—" : achieved.toFixed(1) + "%"],
            ["Per m²", floor && profit != null ? selling / floor : null],
          ].map(([title, value], i) => (
            <div
              key={title}
              className={
                "min-w-0 flex-1 " + (i === 2 || i === 4 ? "hidden md:block" : i === 3 ? "hidden sm:block" : "")
              }
            >
              <div className="text-xs text-slate-300">{title}</div>
              <div
                className={
                  "break-words text-sm font-semibold tabular-nums xl:text-lg " +
                  (i === 3 && achieved != null ? (achieved < 22 ? "text-amber-300" : "text-emerald-300") : "")
                }
              >
                {typeof value === "string" ? value : money(value)}
              </div>
            </div>
          ))}
          <button
            title="Save draft"
            aria-label="Save quote"
            onClick={save}
            className="flex items-center gap-2 rounded-xl bg-[#ff5b36] px-3 py-3 text-sm font-bold text-[#221410] hover:bg-[#ff795a]"
          >
            <Save size={17} />
            <span className="hidden sm:inline">Save draft</span>
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/10 pt-2 text-xs">
          <span aria-live="polite" className="text-slate-300">
            {message ||
              (projects === null
                ? "Storage unavailable"
                : dirty
                  ? "Unsaved changes"
                  : "Drafts on this browser only")}
            {!result.valid ? (
              <span className="ml-2 text-amber-200">Check settings</span>
            ) : (
              pending > 0 && (
                <button
                  onClick={() => reviewMissing()}
                  className="ml-2 text-amber-200 hover:underline"
                  title="Go to first missing value"
                >
                  {pending} incomplete ↓
                </button>
              )
            )}
          </span>
          <button
            aria-expanded={pricing}
            onClick={() => setPricing(!pricing)}
            className="flex items-center gap-2 text-slate-200 hover:text-white"
          >
            <span className="hidden md:inline">
              Overhead {project.overhead}% · Contingency {project.contingency}% · Target {project.margin}%
            </span>
            <SlidersHorizontal size={14} />
            <span className="md:sr-only">Pricing</span>
          </button>
        </div>
        {pricing && (
          <div className="mt-2 rounded-xl bg-white px-3 pb-3 pt-1 text-slate-900">
            <div className="mt-3 grid grid-cols-3 gap-3">
              {number("overhead", "Overhead %")}
              {number("contingency", "Contingency %")}
              {number("margin", "Target margin %")}
            </div>
            <p className={muted + " mt-2"}>
              Both allowances use direct costs. Leave Sell blank to apply allowances and margin automatically.
              Entered selling rates stay fixed. Finish is descriptive only.
            </p>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">
          Quote items <span className={muted}> · excl. VAT</span>
        </h2>
        <div className="flex gap-3 text-xs font-semibold text-[#b53316]">
          <button onClick={() => setFolded(folded.length ? [] : sections.map((s) => s.id))}>
            {folded.length ? "Expand all" : "Collapse all"}
          </button>
          <button onClick={addSection}>+ Section</button>
        </div>
      </div>
      <div className="@container space-y-3">
        {sections.map(({ id: group, name }, index) => {
          const rows = result.lines.filter((r) => r.group === group && r.visible && !r.package)
          const quote = project.packages[group]
          if (group === "LSF supply" && !rows.length && project.packages["Frame & envelope"]) return null
          const selected = result.lines.filter((r) => r.group === group && r.active)
          const subtotal = selected.reduce((sum, r) => sum + (r.sale ?? 0), 0)
          const missing = selected.filter((r) => r.pending).length
          const custom = index >= groups.length
          const closed = folded.includes(group)
          function setQuote(value) {
            update({ packages: { ...project.packages, [group]: value } })
          }
          return (
            <section id={"trade-" + group} key={group} className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50 px-3 py-3 text-sm font-semibold">
                <button
                  aria-expanded={!closed}
                  aria-label={"Toggle " + name}
                  className="flex items-center gap-2"
                  onClick={() => setFolded(closed ? folded.filter((x) => x !== group) : [...folded, group])}
                >
                  <ChevronDown size={16} className={closed ? "-rotate-90" : ""} />
                  <span className="text-xs text-slate-400">{String(index + 1).padStart(2, "0")}</span>
                  {!custom && name}
                </button>
                {custom && (
                  <input
                    id={group}
                    aria-label="Section name"
                    className="min-w-0 flex-1"
                    value={name}
                    onChange={(e) =>
                      update({
                        sections: project.sections.map((s) =>
                          s.id === group ? { ...s, name: e.target.value } : s,
                        ),
                      })
                    }
                  />
                )}
                {custom && !rows.length && (
                  <button
                    title="Remove empty section"
                    onClick={() => update({ sections: project.sections.filter((s) => s.id !== group) })}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 empty:invisible">
                  {missing ? (
                    <button
                      title="Review missing values"
                      className="hover:underline"
                      onClick={() => reviewMissing(group)}
                    >
                      {missing} open ↓
                    </button>
                  ) : (
                    ""
                  )}
                </span>
                <b className="tabular-nums">{selected.length ? money(subtotal) : "—"}</b>
              </div>
              {!closed && (
                <>
                  {group === "Team & logistics" && !quote && (
                    <div className="flex items-end gap-4 px-4 py-3">
                      <div className="w-28">{number("days", "Team days")}</div>
                      <p className={muted}>1 leader · 2 installers · 3 labourers</p>
                    </div>
                  )}
                  {quote ? (
                    <div className="grid grid-cols-2 gap-3 p-3">
                      <label data-missing={missing || undefined} className={label}>
                        Supplier cost
                        <NumberBox
                          title={name + " supplier cost"}
                          value={quote.cost}
                          change={(cost) => setQuote({ ...quote, cost })}
                        />
                      </label>
                      <label className={label}>
                        Fixed selling price
                        <NumberBox
                          title={name + " selling"}
                          value={quote.sell}
                          change={(sell) => setQuote({ ...quote, sell })}
                          placeholder="Auto"
                        />
                      </label>
                    </div>
                  ) : (
                    <>
                      <div
                        className={
                          grid + " hidden @[800px]:grid bg-white py-2 text-xs font-semibold text-slate-500"
                        }
                      >
                        <span>Description</span>
                        <span className="pr-2 text-right">Qty</span>
                        <span className="pr-2 text-right">Unit</span>
                        <span className="pr-2 text-right">Cost / unit</span>
                        <span className="pr-2 text-right">Sell / unit</span>
                        <span className="text-right">Total</span>
                      </div>
                      {rows.map((r, i) => {
                        const source = project.rows.find((x) => x.id === r.id)
                        const loss = r.active && r.sale != null && r.costTotal != null && r.sale < r.costTotal
                        return (
                          <div
                            key={r.id}
                            className={
                              grid +
                              " group/line grid scroll-mt-32 border-t border-slate-100 py-2 @[800px]:py-1 hover:bg-slate-50 focus-within:bg-[#fff5f2] " +
                              (loss ? "bg-red-50" : "")
                            }
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault()
                              move(e.dataTransfer.getData("text/plain"), r.id)
                            }}
                          >
                            <div className="col-span-4 flex min-w-0 items-center gap-1 @[800px]:col-span-1">
                              <span
                                draggable
                                onDragStart={(e) => e.dataTransfer.setData("text/plain", r.id)}
                                title="Drag within section"
                                className="hidden cursor-grab text-slate-400 @[800px]:block"
                              >
                                <GripVertical size={15} />
                              </span>
                              <input
                                type="checkbox"
                                aria-label={"Include " + r.name}
                                className="size-4 shrink-0 accent-[#ff5b36]"
                                checked={r.enabled}
                                onChange={(e) => edit(r.id, { enabled: e.target.checked })}
                              />
                              <RateDescription
                                row={r}
                                library={library}
                                onName={(name) => edit(r.id, { name, supplier: undefined, date: undefined })}
                                onPick={(rate) => edit(r.id, applyRate(source, rate))}
                                onView={() => setRateId(r.id)}
                              />
                            </div>
                            {["qty", "unit", "cost", "sell"].map((field, j) => {
                              const numeric = field !== "unit"
                              const title = ["Qty", "Unit", "Cost", "Sell"][j]
                              const warn = r.pending && r[field] === "" && (field === "qty" || field === "cost")
                              return (
                                <label
                                  key={field}
                                  data-missing={warn || undefined}
                                  className="relative min-w-0 text-xs text-slate-500"
                                >
                                  <span className="@[800px]:sr-only">{title}</span>
                                  <input
                                    type={numeric ? "number" : "text"}
                                    step={numeric ? "any" : undefined}
                                    min={numeric ? 0 : undefined}
                                    inputMode={numeric ? "decimal" : undefined}
                                    aria-label={r.name + " " + title}
                                    value={r[field]}
                                    placeholder={field === "sell" ? "Auto" : warn ? "TBC" : "—"}
                                    className={
                                      "w-full min-w-0 appearance-none rounded-lg border px-1.5 py-2 text-sm tabular-nums text-slate-900 hover:border-slate-300 focus:bg-white focus:outline-[#ff5b36] @[800px]:text-right [&::-webkit-inner-spin-button]:appearance-none " +
                                      (warn
                                        ? "border-transparent bg-amber-50/70 placeholder:text-amber-700"
                                        : "border-slate-100 bg-white @[800px]:border-transparent @[800px]:bg-transparent")
                                    }
                                    onChange={(e) =>
                                      edit(r.id, {
                                        [field]:
                                          numeric && e.target.value !== ""
                                            ? Math.max(0, +e.target.value)
                                            : e.target.value,
                                      })
                                    }
                                  />
                                </label>
                              )
                            })}
                            <div
                              className={
                                "col-span-2 text-sm font-semibold tabular-nums @[800px]:col-span-1 @[800px]:text-right " +
                                (loss ? "text-red-700" : "")
                              }
                            >
                              {r.active ? money(r.sale) : "Excluded"}
                              {loss && <small className="block">Below cost</small>}
                            </div>
                            <div className="col-span-2 flex justify-end text-slate-500 @[800px]:col-span-1 [@media(hover:hover)]:opacity-40 group-hover/line:opacity-100 group-focus-within/line:opacity-100">
                              {source.qty != null && r.basis !== "" && (
                                <button
                                  className="p-1"
                                  title="Reset quantity"
                                  onClick={() => edit(r.id, { qty: null })}
                                >
                                  <RotateCcw size={15} />
                                </button>
                              )}
                              <button
                                className="p-2 disabled:opacity-20 @[800px]:hidden"
                                disabled={!i}
                                title="Move up"
                                onClick={() => move(r.id, rows[i - 1].id)}
                              >
                                <ArrowUp size={16} />
                              </button>
                              <button
                                className="p-2 disabled:opacity-20 @[800px]:hidden"
                                disabled={i === rows.length - 1}
                                title="Move down"
                                onClick={() => move(r.id, rows[i + 1].id)}
                              >
                                <ArrowDown size={16} />
                              </button>
                              <button
                                className="p-2 @[800px]:p-1 hover:text-[#b53316]"
                                title="Duplicate item"
                                onClick={() => addLine(group, source, r.id)}
                              >
                                <Copy size={16} />
                              </button>
                              <button
                                className="p-2 @[800px]:p-1 hover:text-red-600"
                                title="Remove item"
                                onClick={() => {
                                  setRemoved({ source, index: project.rows.indexOf(source) })
                                  update({ rows: project.rows.filter((x) => x.id !== r.id) })
                                }}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </>
                  )}
                  <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 px-4 py-3 text-xs">
                    {!quote && (
                      <>
                        <button className="font-semibold text-[#b53316]" onClick={() => addLine(group)}>
                          + Add item
                        </button>
                        <select
                          aria-label={"Rate library for " + name}
                          className="max-w-36 text-xs font-medium text-slate-600"
                          value=""
                          onChange={(e) => {
                            const row = library.find((x) => rateKey(x) === e.target.value)
                            if (row)
                              addLine(group, {
                                ...rateFields(row),
                                basis: row.basis,
                                qty: row.basis === "" && row.unit === "sum" ? 1 : null,
                              })
                          }}
                        >
                          <option value="">From rate library</option>
                          {[["Saved items"], ...groups].map(([g]) => (
                            <optgroup key={g} label={g}>
                              {library
                                .filter((x) => x.group === g)
                                .map((x) => (
                                  <option key={rateKey(x)} value={rateKey(x)}>
                                    {x.name}
                                  </option>
                                ))}
                            </optgroup>
                          ))}
                        </select>
                      </>
                    )}
                    {removed?.source.group === group && (
                      <button
                        className="text-[#b53316]"
                        onClick={() => {
                          const next = [...project.rows]
                          next.splice(removed.index, 0, removed.source)
                          update({ rows: next })
                          setRemoved(null)
                        }}
                      >
                        Undo removal
                      </button>
                    )}
                    {rows.length > 0 && (
                      <label className="flex items-center gap-2 text-xs @[800px]:ml-auto text-slate-600">
                        <input
                          type="checkbox"
                          checked={Boolean(quote)}
                          onChange={(e) => setQuote(e.target.checked ? { cost: "", sell: "" } : null)}
                        />
                        Use one supplier quote
                      </label>
                    )}
                  </div>
                </>
              )}
            </section>
          )
        })}
      </div>
      <button className={btn} onClick={addSection}>
        <Plus size={16} />
        Add section
      </button>
      <section className={card}>
        <h2 className="mb-3 font-bold">{profit == null ? "Partial totals" : "Quote summary"}</h2>
        {[
          ["Known costs", direct],
          ["Overhead", overhead],
          ["Contingency", contingency],
          ["Target selling price", result.target],
          ["Selling excl. VAT", selling],
          ["Projected profit", profit],
          ["Per m²", floor && profit != null ? selling / floor : null],
          ["Incl. 15% VAT", profit != null ? selling * 1.15 : null],
        ].map(([title, value]) => (
          <div className="flex justify-between border-t border-slate-100 py-2 text-sm" key={title}>
            {title}
            <b>{money(value)}</b>
          </div>
        ))}
        <p className={muted}>Provisional rates. Check for labour already included by suppliers before issuing.</p>
      </section>
    </div>
  )
}

const grid = "grid-cols-4 items-center gap-2 px-3 @[800px]:grid-cols-[minmax(0,1fr)_9%_8%_12%_12%_15%_74px]"
