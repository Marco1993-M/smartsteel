"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, ImagePlus, X } from "lucide-react"
import { drawSheet, downloadConcept, briefFields, narrativePages } from "../../lib/pequenoConcept"

const card = "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
const field = "mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal"
const icon = "rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30"
const date = () =>
  new Date()
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "Africa/Johannesburg",
    })
    .toUpperCase()

export default function ConceptEditor({ workspace }) {
  const [localDetails, setDetails] = useState(() => ({ client: "", project: "", location: "", date: date() }))
  const [localImages, setLocalImages] = useState([])
  const images = workspace?.images ?? localImages
  const setImages = workspace?.setImages ?? setLocalImages
  const details = useMemo(
    () => (workspace ? { ...workspace.details, date: localDetails.date } : localDetails),
    [workspace, localDetails],
  )
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const canvas = useRef(null)
  const files = useRef(null)
  const library = workspace?.library
  const shared = Boolean(workspace)
  const urls = useRef(new Set())
  const included = useMemo(() => images.filter((item) => item.include), [images])
  const brief = workspace?.brief || localDetails
  const outdated=included.filter(img=>img.designId&&brief.smartForm?.designs?.some(d=>d.id===img.designId&&(d.updated??0)!==img.designUpdated))
  const [editing, setEditing] = useState(null)
  const sections = useMemo(
    () =>
      briefFields
        .filter(([key]) => brief[key]?.trim())
        .map(([key, heading, , optional]) => {
          const settings = brief.pdfSections?.[key]
          return {
            key,
            heading,
            enabled: settings?.enabled ?? !optional,
            value: settings?.copy ?? brief[key],
            custom: settings?.copy != null,
          }
        }),
    [brief],
  )
  const pages = useMemo(
    () => (library ? [] : narrativePages(sections.filter((s) => s.enabled && s.value.trim()))),
    [sections, library],
  )
  const sheets = [...pages, ...included]
  const index = sheets.findIndex((item) => item.url === selected) + 1
  const sheet = sheets[index - 1]
  const ready = details.client.trim() && details.project.trim() && sheets.length > 0

  useEffect(() => {
    if (shared) return
    const pool = urls.current
    return () => pool.forEach((url) => URL.revokeObjectURL(url))
  }, [shared])
  useEffect(() => {
    if (library) return
    let active = true
    const proof = document.createElement("canvas")
    drawSheet(proof, details, sheet, index, sheets.length + 1, sheet?.designId ? 1680 : 840)
      .then(() => {
        if (active) {
          canvas.current.width = proof.width
          canvas.current.height = proof.height
          canvas.current.getContext("2d").drawImage(proof, 0, 0)
        }
      })
      .catch(() => {
        if (active) setError("Could not preview this image. Try a smaller JPG or PNG.")
      })
    return () => {
      active = false
    }
  }, [details, sheet, index, sheets.length, library])

  async function addFiles(list) {
    if (busy || !list.length) return
    workspace?.lock(true)
    setBusy("Reading images…")
    const added = [],
      failed = []
    for (const file of list) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        failed.push(file.name)
        continue
      }
      const url = URL.createObjectURL(file)
      const image = new Image()
      image.src = url
      try {
        await image.decode()
        if (!shared) urls.current.add(url)
        added.push({ id: crypto.randomUUID(), url, file, name: file.name, caption: "", include: true })
      } catch {
        URL.revokeObjectURL(url)
        failed.push(file.name)
      }
    }
    setImages((old) => [...old, ...added])
    setError(failed.length ? "Could not load " + failed.join(", ") : "")
    workspace?.lock(false)
    setBusy("")
  }
  function edit(url, change) {
    setImages((old) => old.map((item) => (item.url === url ? { ...item, ...change } : item)))
  }
  function move(i, j) {
    const next = [...images]
    next.splice(j, 0, ...next.splice(i, 1))
    setImages(next)
  }
  async function download() {
    setError("")
    workspace?.lock(true)
    setBusy("Preparing PDF…")
    try {
      await downloadConcept(details, sheets, workspace?.archive)
    } catch {
      setError("PDF export failed. Check the selected images or try fewer pages.")
    } finally {
      workspace?.lock(false)
      setBusy("")
    }
  }

  const uploader = (
    <>
      <input
        ref={files}
        type="file"
        multiple
        hidden
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          addFiles([...e.target.files])
          e.target.value = ""
        }}
      />
      <button
        type="button"
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-orange-300 bg-orange-50/50 py-5 font-semibold hover:bg-orange-50"
        onClick={() => files.current.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          addFiles([...e.dataTransfer.files])
        }}
      >
        <ImagePlus size={20} color="#ff5b36" /> Add images or drop them here
      </button>
      <p className="mt-2 text-xs leading-5 text-slate-500">
        JPG, PNG or WebP. Use 2480 × 3508 px without a caption for a full A4 page.{" "}
        {workspace
          ? "These images are shared within this project."
          : "Images stay in this tab until you leave or reload."}
      </p>
    </>
  )
  if (library)
    return (
      <section className={card}>
        <h3 className="text-lg font-semibold">Project media</h3>
        <p className="mb-5 mt-1 text-slate-500">
          Upload once. Select images separately in each design concept and estimate.
        </p>
        <fieldset disabled={!!busy}>{uploader}</fieldset>
        {busy || error}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {images.map((item) => (
            <article key={item.url} className="min-w-0">
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                aria-label={"View " + item.name}
                className="block h-52 rounded-xl bg-slate-100 bg-contain bg-center bg-no-repeat"
                style={{ backgroundImage: 'url("' + item.url + '")' }}
              />
              <div className="flex items-center justify-between gap-2">
                <strong className="truncate">{item.name}</strong>
                <button
                  disabled={!!busy}
                  className={icon}
                  aria-label={"Remove " + item.name}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Remove " + item.name + " from project media? Saved documents retain their copies.",
                      )
                    )
                      setImages(images.filter((x) => x !== item))
                  }}
                >
                  <X size={16} />
                </button>
              </div>
              <select
                disabled={!!busy}
                className={field}
                aria-label={"Category for " + item.name}
                value={item.category || "Render"}
                onChange={(e) => edit(item.url, { category: e.target.value })}
              >
                {["Render", "Floor plan", "Drawing", "Site photo", "Other"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </article>
          ))}
        </div>
      </section>
    )
  return (
    <div className="mx-auto grid max-w-[1320px] items-start gap-5 px-3 pb-10 text-sm text-slate-900 sm:px-6 lg:grid-cols-2 [&_button]:cursor-pointer [&_button:disabled]:cursor-default [&_:focus-visible]:outline-[#ff5b36]">
      <fieldset disabled={!!busy} className="min-w-0 space-y-4">
        {!workspace && (
          <section className={card}>
            <h2 className="mb-4 text-lg font-semibold tracking-tight">Cover details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ["project", "Project", "Marloth Park"],
                ["client", "Prepared for", "Client name"],
                ["location", "Location (optional)", "Mpumalanga, South Africa"],
              ].map(([key, label, placeholder]) => (
                <label key={key} className={key === "location" ? "sm:col-span-2" : ""}>
                  {label}
                  <input
                    className={field}
                    maxLength={70}
                    placeholder={placeholder}
                    value={details[key]}
                    onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </section>
        )}
        <section className={card}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Document contents</h2>
            <button className="font-medium text-[#ad3419]" onClick={workspace?.editBrief}>
              Edit brief
            </button>
          </div>
          <p className="my-3 text-xs leading-5 text-slate-500">
            Selected sections follow the cover. Plans and renders come last.
          </p>
          {!sections.length && (
            <button className="text-left font-medium" onClick={workspace?.editBrief}>
              Add a brief or continue with images only →
            </button>
          )}
          {sections.map(({ key, heading, value, enabled, custom }) => {
            const target = pages.find((page) => page.blocks.some((b) => b.key === key))
            return (
              <div key={key} className="border-t border-slate-100 py-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-3 font-medium">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-[#ff5b36]"
                      checked={enabled}
                      onChange={(e) => workspace.updatePdf(key, { enabled: e.target.checked })}
                    />
                    {heading}
                  </label>
                  <button
                    className="shrink-0 text-xs text-slate-600 underline"
                    onClick={() => {
                      setEditing(editing === key ? null : key)
                      if (target) setSelected(target.url)
                    }}
                  >
                    {editing === key ? "Done" : custom ? "PDF wording" : "Refine"}
                  </button>
                </div>
                {editing === key && (
                  <>
                    <textarea
                      className={field + " leading-6"}
                      rows={5}
                      aria-label={"PDF wording for " + heading}
                      value={value}
                      onChange={(e) => workspace.updatePdf(key, { copy: e.target.value })}
                    />
                    <div className="mt-2 flex justify-between text-xs text-slate-500">
                      Changes apply to this PDF wording only.
                      {custom && (
                        <button className="underline" onClick={() => workspace.updatePdf(key, { copy: null })}>
                          Use brief
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </section>
        <section className={card}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Plans & renders</h2>
            <span className="text-slate-500">{included.length} selected</span>
          </div>
          {uploader}
          {images.map((item, i) => (
            <div key={item.url} className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-[#ff5b36]"
                aria-label={"Include " + item.name}
                checked={item.include}
                onChange={(e) => edit(item.url, { include: e.target.checked })}
              />
              <button
                disabled={!item.include}
                aria-label={"Preview " + item.name}
                onClick={() => setSelected(item.url)}
                className={`h-20 w-14 shrink-0 rounded-md bg-slate-100 bg-contain bg-center bg-no-repeat disabled:opacity-40 ${sheet === item ? "ring-2 ring-[#ff5b36]" : ""}`}
                style={{ backgroundImage: 'url("' + item.url + '")' }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between">
                  <span className="truncate font-medium">{item.name}</span>
                  <div className="flex">
                    <button
                      className={icon}
                      aria-label={"Move up " + item.name}
                      disabled={!i}
                      onClick={() => move(i, i - 1)}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      className={icon}
                      aria-label={"Move down " + item.name}
                      disabled={i === images.length - 1}
                      onClick={() => move(i, i + 1)}
                    >
                      <ArrowDown size={16} />
                    </button>
                    {!shared && (
                      <button
                        className={icon}
                        aria-label={"Remove " + item.name}
                        onClick={() => {
                          setImages(images.filter((x) => x !== item))
                          urls.current.delete(item.url)
                          URL.revokeObjectURL(item.url)
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                </div>
                <input
                  aria-label={"Caption for " + item.name}
                  maxLength={80}
                  placeholder="Optional caption"
                  className={field}
                  value={item.caption}
                  onFocus={() => item.include && setSelected(item.url)}
                  onChange={(e) => edit(item.url, { caption: e.target.value })}
                />
              </div>
            </div>
          ))}
        </section>
        {error && (
          <p role="alert" className="break-words text-red-700">
            {error}
          </p>
        )}
        {!!outdated.length&&<p role="status" className="rounded-lg bg-orange-50 p-3 text-xs text-orange-900">
          Review {outdated.length} drawing sheet(s) in Smart Form before sending. Their design has changed or the published version is unknown.
        </p>}
        <button
          onClick={download}
          disabled={!ready || !!busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ff5b36] py-3 font-semibold text-slate-950 disabled:bg-slate-200 disabled:text-slate-500"
        >
          <Download size={17} />
          {busy || "Download design concept"}
        </button>
        {!ready && (
          <p className="text-center text-xs text-slate-500">
            Enter the project and client names, then select a section or image.
          </p>
        )}
      </fieldset>
      <section className="min-w-0 rounded-2xl bg-[#e9e9e6] p-4 lg:sticky lg:top-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button className="font-semibold" onClick={() => setSelected(null)}>
            Cover
          </button>
          <div className="flex items-center gap-2">
            <button
              className={icon}
              aria-label="Previous page"
              disabled={!index}
              onClick={() => setSelected(sheets[index - 2]?.url || null)}
            >
              <ChevronLeft size={18} />
            </button>
            <span aria-live="polite">
              {index + 1} / {sheets.length + 1}
            </span>
            <button
              className={icon}
              aria-label="Next page"
              disabled={index === sheets.length}
              onClick={() => setSelected(sheets[index].url)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <canvas
          ref={canvas}
          aria-label="Design concept preview"
          width="840"
          height="1188"
          className="mx-auto block h-auto w-full max-w-[min(480px,52vh)] shadow-lg"
        />
      </section>
    </div>
  )
}
