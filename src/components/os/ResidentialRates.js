"use client"

import { useState, useEffect, useRef, useId } from "react"
import { BookMarked, X } from "lucide-react"
import { matchRates, rateKey } from "../../lib/residentialRates.mjs"

const price = (v, blank) =>
  v === "" ? blank : "R" + Number(v).toLocaleString("en-ZA", { maximumFractionDigits: 2 })
function RateInfo({ rate }) {
  return (
    <span className="block text-xs font-normal leading-5 text-slate-600">
      {rate.unit} · Cost {price(rate.cost, "TBC")} · Sell {price(rate.sell, "auto")}
      <span className="block text-slate-500">
        {[rate.supplier, rate.date].filter(Boolean).join(" · ") ||
          (rate.updated ? "Saved rate" : "Reference rate")}
      </span>
    </span>
  )
}

export function RateDescription({ row, library, onName, onPick, onView }) {
  const [typing, setTyping] = useState(false)
  const [index, setIndex] = useState(0)
  const listId = useId()
  const matches = typing ? matchRates(library, row.name).slice(0, 6) : []
  const ref = library.find((item) => rateKey(item) === rateKey(row))
  const changed = ref && (ref.cost !== row.cost || ref.sell !== row.sell)
  const title = changed ? "Different from library · Review rate" : "Review or save rate"
  function choose(item) {
    onPick(item)
    setTyping(false)
  }
  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      <input
        id={row.id}
        aria-label="Description"
        autoComplete="off"
        title={row.name}
        className={
          "w-full min-w-0 rounded-lg px-1 py-2 text-sm font-medium focus:bg-white " +
          (!row.active ? "text-slate-400" : "")
        }
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={!!matches.length}
        aria-controls={matches.length ? listId : undefined}
        aria-activedescendant={matches[index] ? listId + index : undefined}
        value={row.name}
        onBlur={() => setTyping(false)}
        onChange={(e) => {
          onName(e.target.value)
          setTyping(true)
          setIndex(0)
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setTyping(false)
            return
          }
          if (e.key === "Enter" && matches[index]) {
            e.preventDefault()
            choose(matches[index])
            return
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault()
            const next = matches.length
              ? (index + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length
              : 0
            setIndex(next)
            setTyping(true)
            requestAnimationFrame(() =>
              document.getElementById(listId + next)?.scrollIntoView({ block: "nearest" }),
            )
          }
        }}
      />
      <button
        type="button"
        title={title}
        aria-label={title + " for " + row.name}
        onClick={onView}
        className={
          "shrink-0 rounded-lg p-2 hover:bg-orange-50 hover:text-[#b53316] " +
          (changed ? "text-[#b53316]" : "text-slate-400")
        }
      >
        <BookMarked size={15} fill={changed ? "#ffded5" : "none"} />
      </button>
      {!!matches.length && (
        <div
          role="listbox"
          id={listId}
          aria-label="Matching rates"
          className="absolute left-0 top-full z-10 max-h-60 w-80 max-w-[calc(100vw-6rem)] overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
        >
          {matches.map((item, i) => (
            <div
              role="option"
              id={listId + i}
              key={rateKey(item)}
              aria-selected={i === index}
              className="cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-50 aria-selected:bg-[#fff1ec]"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(item)}
            >
              {item.name}
              <RateInfo rate={item} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function RateDialog({ row, library, history, close, save, apply }) {
  const dialog = useRef(null)
  const [error, setError] = useState("")
  const key = rateKey(row)
  const ref = library.find((r) => rateKey(r) === key)
  const previous = history.filter((r) => rateKey(r) === key).reverse()
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  const field =
    "mt-1 block w-full min-w-0 rounded-lg border border-slate-200 p-2.5 text-sm focus:outline-[#ff5b36]"
  const [saving, setSaving] = useState(false)
  async function submit(e) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const number = (name) => (data.get(name) === "" ? "" : Number(data.get(name)))
    const rate = {
      name: row.name.trim(),
      unit: row.unit.trim(),
      cost: number("cost"),
      sell: number("sell"),
      supplier: data.get("supplier").trim(),
      date: data.get("date"),
      updated: Date.now(),
    }
    if (!rate.name || !rate.unit || rate.name === "New item")
      return setError("Enter a description and unit in the quote first.")
    if (rate.cost === "" && rate.sell === "") return setError("Enter a cost or selling rate.")
    if (saving) return
    setSaving(true)
    const failure = await save(rate)
    setSaving(false)
    if (failure) setError(failure)
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        if (!saving) close()
      }}
      aria-label="Rate details"
      className="m-auto max-h-[88dvh] w-[min(440px,94vw)] overflow-auto rounded-3xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-black/30"
    >
      <div inert={saving}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Rate library</h2>
          <button aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        <p className="mb-4 break-words text-sm text-slate-600">
          {row.name} · per {row.unit} · excl. VAT
        </p>
        {ref && (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
            <div>
              <b className="text-xs">Current library rate</b>
              <RateInfo rate={ref} />
            </div>
            <button onClick={() => apply(ref)} className="shrink-0 text-sm font-semibold text-[#b53316]">
              Use in quote
            </button>
          </div>
        )}
        <form onSubmit={submit} className="space-y-3 text-xs font-semibold">
          <div className="grid grid-cols-2 gap-2">
            <label>
              Cost per unit
              <input
                className={field}
                type="number"
                step="any"
                min="0"
                name="cost"
                defaultValue={row.cost}
                placeholder="TBC"
              />
            </label>
            <label>
              Sell per unit
              <input
                className={field}
                type="number"
                step="any"
                min="0"
                name="sell"
                defaultValue={row.sell}
                placeholder="Auto"
              />
            </label>
          </div>
          <label className="block">
            Supplier
            <input className={field} name="supplier" defaultValue={row.supplier ?? ""} placeholder="Optional" />
          </label>
          <label className="block">
            Rate date
            <input className={field} name="date" type="date" defaultValue={row.date || ""} />
          </label>
          <p className="font-normal leading-5 text-slate-600">
            Sets the default for this description and unit in your account. Save the draft separately to keep your
            quote edits.
          </p>
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <button className="w-full rounded-xl bg-[#ff5b36] p-3 text-sm font-bold text-[#221410]">
            {saving ? "Saving…" : "Save rate & update line"}
          </button>
        </form>
        {previous.length > 1 && (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-semibold">Previous rates ({previous.length - 1})</summary>
            {previous.slice(1).map((r) => (
              <div
                key={r.updated}
                className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2"
              >
                <div>
                  <small>Saved {new Date(r.updated).toLocaleDateString("en-ZA")}</small>
                  <RateInfo rate={r} />
                </div>
                <button className="text-xs font-semibold text-[#b53316]" onClick={() => apply(r)}>
                  Use in quote
                </button>
              </div>
            ))}
          </details>
        )}
      </div>
    </dialog>
  )
}
