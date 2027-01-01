"use client"
import {mergeDrawings} from "../../lib/drawingSet.mjs"


import PequenoLoader from "./PequenoLoader"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  Archive,
  Pin,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  FileText,
  FolderOpen,
  Plus,
  Search,
  X,
} from "lucide-react"
import { records, openPreview } from "../../lib/pequenoPreview"
import { calculate, openDraft } from "../../lib/residentialEstimate.mjs"
import ResidentialEstimator from "./ResidentialEstimator"
import { briefFields } from "../../lib/pequenoConcept"
import SmartBrief from "./SmartBrief"
import ConceptEditor from "./ConceptEditor"

import SmartForm from "./SmartForm"
import SmartLayout from "./SmartLayout"

const defaultHeaderPosition = 72
const sections = ["Overview", "Brief", "Smart Form", "Smart Spec", "Design concept", "Estimate", "Documents", "Media"]
const input =
  "mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal text-slate-950"
const button =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold hover:border-[#ff5b36]"
const card = "rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
const date = (t) => new Date(t).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })
function fileLink(row) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(row.file)
  link.download = row.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

export default function PequenoWorkspace({ storage, concept = false }) {
  const tabs = sections
  const key = storage?.key || "pequeno-preview-project"
  const [loaded, ready] = useState(false)
  const [earlyRender, setEarlyRender] = useState(null)
  const [mediaError, setMediaError] = useState("")
  const [attempt, retry] = useState(0)
  function remember(value) {
    try {
      localStorage.setItem(key, value)
    } catch {}
  }
  async function download(row) {
    try {
      if (typeof row.file !== "string") return fileLink(row)
      const [url] = await storage.read([row.file])
      const response = await fetch(url)
      if (!response.ok) throw Error()
      fileLink({ ...row, file: await response.blob() })
    } catch {
      setMediaError("Could not download the file. Please retry.")
    }
  }
  const [all, setAll] = useState([])
  const [id, setId] = useState("")
  const [editingHeader, setEditingHeader] = useState(false)
  const headerButton = useRef(null)
  function closeHeader() {
    setEditingHeader(false)
    headerButton.current?.focus({ preventScroll: true })
  }
  const [tab, setTab] = useState(concept ? "Design concept" : "Overview")
  const [modal, setModal] = useState("")
  const [archived, setArchived] = useState(false)
  const [query, setQuery] = useState("")
  const [error, setError] = useState("")
  const [writeErrors,setWriteErrors]=useState({})
  const saveError=Object.values(writeErrors)[0]
  const [busy, lock] = useState(false)
  const [saving, setSaving] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [revision, setRevision] = useState(null)
  const [session, setSession] = useState(0)
  const dialog = useRef(null)
  const blobs = useRef(new Set())
  const onState = useCallback((changed, pending) => {
    setDirty(changed)
    lock(pending)
  }, [])
  useEffect(() => {
    let active = true
    const pool = blobs.current
    const opening = storage ? storage.open() : openPreview()
    opening
      .then((data) => {
        if (!active) return
        for (const row of data)
          if (!storage && row.kind === "library")
            for (const img of row.images) {
              img.id ||= row.id + "-" + row.images.indexOf(img)
              img.url = URL.createObjectURL(img.file)
              pool.add(img.url)
            }
        const projects = data.filter((r) => r.kind === "project")
        setAll(data)
        let previous
        try {
          previous = localStorage.getItem(key)
        } catch {}
        const start =
          projects.find((r) => r.id === previous && !r.archived) ||
          projects.find((r) => !r.archived) ||
          projects[0]
        if (start?.archived) setTab("Overview")
        else if (!storage && ["#layout", "#hoedspruit"].includes(window.location.hash)) setTab("Smart Form")
        setId(start?.id || "")
        ready(true)
      })
      .catch((e) => {
        if (active)
          setError(
            storage ? e.message : "Could not open the local project library. Check browser storage and reload.",
          )
      })
    return () => {
      active = false
      pool.forEach((url) => URL.revokeObjectURL(url))
      pool.clear()
    }
  }, [storage, key])
  const project = all.find((r) => r.id === id)
  const media = all.find((r) => r.kind === "library" && r.projectId === id)
  const renders = (media?.images || []).filter((img) => (img.category || "Render") === "Render")
  const chosen = renders.find((img) => img.id === project?.headerRenderId)
  const hero = chosen || renders[0]
  const missing = media?.images.filter((img) => !img.url) || []
  useEffect(() => {
    if (!storage || !media?.images.some((img) => !img.url)) return
    let active = true
    const pool = blobs.current
    const controller = new AbortController()
    const pending = media.images.filter((img) => !img.url)
    const sources = new Map()
    let published = false
    async function loadImages() {
      const urls = await storage.read(pending.map((img) => img.file))
      const byImage = new Map(pending.map((img, i) => [img, urls[i]]))
      async function load(img, priority) {
        if (!active) return
        try {
          const response = await fetch(byImage.get(img), { signal: controller.signal, priority })
          if (!response.ok) return
          const blob = await response.blob()
          if (!active) return
          const url = URL.createObjectURL(blob)
          pool.add(url)
          sources.set(img.id, url)
          // Publish independently without restarting the library effect.
          if (img === hero) setEarlyRender({ media, img, url })
        } catch {
          // Keep successful files and offer a retry for missing ones below.
        }
      }
      if (hero && !hero.url) await load(hero, "high")
      const queue = pending.filter((img) => img !== hero)
      async function worker() {
        while (active && queue.length) await load(queue.shift(), "low")
      }
      await Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker))
      if (!active) return
      if (sources.size !== pending.length) setMediaError("Could not load all project images.")
      else setMediaError(message => message === "Could not load all project images." ? "" : message)
      if (sources.size) {
        published = true
        setEarlyRender(null)
        setAll((rows) => rows.map((row) => row === media ? {
          ...row,
          images: row.images.map((img) => sources.has(img.id) ? { ...img, url: sources.get(img.id) } : img),
        } : row))
      }
    }
    loadImages().catch(() => {
      if (active) setMediaError("Could not load all project images.")
    })
    return () => {
      active = false
      controller.abort()
      if (!published) {
        for (const url of sources.values()) {
          URL.revokeObjectURL(url)
          pool.delete(url)
        }
      }
    }
  }, [storage, media, hero, attempt])
  useEffect(() => {
    if (modal) dialog.current?.showModal()
    else dialog.current?.close()
  }, [modal])
  useEffect(() => {
    if (!saving && !busy && !error && !saveError) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [saving, busy, error, saveError])
  if (loaded && !project)
    return (
      <form onSubmit={create} className={card + " mx-auto mt-10 max-w-lg space-y-5"}>
        <h2 className="text-xl font-semibold">Create your first project</h2>
        <label className="block">
          Client name
          <input required name="client" maxLength={70} className={input} />
        </label>
        <label className="block">
          Project name
          <input required name="project" maxLength={70} className={input} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className={button}>
          {busy ? "Saving…" : "Create project"}
        </button>
      </form>
    )
  if (!project && !error) return <PequenoLoader />
  if (!project)
    return (
      <p role="status" className="p-8">
        {error}
        {error && (
          <button className={button} onClick={() => window.location.reload()}>
            Reload
          </button>
        )}
      </p>
    )
  const clients = all.filter((r) => r.kind === "client")
  const client = clients.find((r) => r.id === project?.clientId)
  const projects = all.filter((r) => r.kind === "project")
  const activeProjects = projects.filter((p) => !p.archived)
  const owned = projects.filter((p) => p.clientId === client.id && (!p.archived || p.id === id))
  const matches = projects.filter(
    (p) =>
      !!p.archived === archived &&
      [clients.find((c) => c.id === p.clientId)?.name, p.name, p.location]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const seen = (c) =>
    Math.max(0, ...activeProjects.filter((p) => p.clientId === c.id).map((p) => p.visited || p.created || 0))
  const related = all.filter((r) => r.projectId === id).sort((a, b) => b.updated - a.updated)
  const library = related.find((r) => r.kind === "library")
  const images = library?.images || []
  const headerUrl = hero?.url || (earlyRender?.media === media && earlyRender?.img === hero ? earlyRender?.url : null)
  const canEditHeader = hero && !missing.length && !project.archived
  const headerPosition = chosen || !project.headerRenderId ? project.headerPosition ?? defaultHeaderPosition : defaultHeaderPosition
  const docs = related.filter((r) => ["pdf", "quote"].includes(r.kind))
  const quotes = docs.filter((r) => r.kind === "quote")
  const latest = quotes
    .filter((q, i) => quotes.findIndex((row) => row.item.id === q.item.id) === i)
    .map((r) => r.item)
  const available = clients
    .filter((c) => activeProjects.some((p) => p.clientId === c.id))
    .sort((a, b) => seen(b) - seen(a) || a.id.localeCompare(b.id))
  const recent = [...new Set([...available.filter((c) => c.pinned), client, ...available])].slice(
    0,
    Math.max(5, available.filter((c) => c.pinned).length + 1),
  )
  const events = related
    .filter((r) => r.kind === "event" || docs.includes(r))
    .map((r) => ({
      ...r,
      label:
        r.label ||
        (r.kind === "pdf"
          ? "Design concept V" + r.version + " generated"
          : r.name + " · Estimate V" + r.version + " saved"),
    }))
  if (project.created) events.push({ id: "created", updated: project.created, label: "Project created" })
  function event(label) {
    return { kind: "event", id: crypto.randomUUID(), projectId: id, updated: Date.now(), label }
  }
  function toggleArchive() {
    setEditingHeader(false)
    const archived = !project.archived
    store({ ...project, archived }, event(archived ? "Project archived" : "Project restored")).catch(() => {})
    setTab("Overview")
  }
  function store(...rows) {
    const apply = () =>
      setAll((prev) => [...rows, ...prev.filter((r) => !rows.some((newRow) => newRow.id === r.id))])
    const optimistic =
      !storage ||
      rows[0].kind === "library" ||
      (["project", "client"].includes(rows[0].kind) && all.some((r) => r.id === rows[0].id))
    if (optimistic) apply()
    setSaving((v) => v + 1)
    const pending = storage
      ? storage.write(...rows)
      : records(
          ...rows.map((r) =>
            r.kind === "library" ? { ...r, images: r.images.map((img) => ({ ...img, url: undefined })) } : r,
          ),
        )
    return pending
      .then(() => {
        if (!optimistic) apply()
        setWriteErrors(previous=>{
          if(!rows.some(r=>previous[r.id])) return previous
          const next={...previous}
          for(const row of rows) delete next[row.id]
          return next
        })
      })
      .catch((e) => {
        const message=storage ? e.message : "Changes could not be saved locally. Check available browser storage before leaving."
        if(!project) setError(message)
        else setWriteErrors(previous=>({...previous,[rows[0].id]:message}))
        throw e
      })
      .finally(() => setSaving((v) => v - 1))
  }
  function patch(row, changes) {
    store({ ...row, ...changes }).catch(() => {})
  }
  function navigate(nextId, nextTab = "Overview", snapshot = null) {
    if (busy) return
    if (dirty && !window.confirm("Discard unsaved estimate changes?")) return
    if (nextId !== id && !storage)
      patch(
        projects.find((p) => p.id === nextId),
        { visited: Date.now() },
      )
    if (projects.find((p) => p.id === nextId)?.archived && nextTab !== "Documents") nextTab = "Overview"
    setDirty(false)
    setRevision(snapshot)
    setSession((v) => v + 1)
    if (storage && nextId !== id)
      setAll((rows) => rows.map((r) => (r.id === nextId ? { ...r, visited: Date.now() } : r)))
    setEditingHeader(false)
    setId(nextId)
    setTab(nextTab)
    setModal("")
    setQuery("")
    remember(nextId)
    setMediaError("")
  }
  function pick(c) {
    if (c.id === client.id) {
      setModal("")
      return
    }
    navigate(
      activeProjects.filter((p) => p.clientId === c.id).sort((a, b) => (b.visited || 0) - (a.visited || 0))[0].id,
      tab,
    )
  }
  async function create(e) {
    e.preventDefault()
    const values = new FormData(e.currentTarget)
    const c =
      !project || modal === "New client"
        ? { id: crypto.randomUUID(), name: values.get("client").trim(), kind: "client" }
        : client
    const p = {
      id: crypto.randomUUID(),
      kind: "project",
      created: Date.now(),
      visited: Date.now(),
      clientId: c.id,
      name: values.get("project").trim(),
      location: "",
      status: "Concept",
      floorArea: "",
    }
    if (!c.name || !p.name) return
    if (dirty && !window.confirm("Discard unsaved estimate changes?")) return
    lock(true)
    if (!project) setError("")
    try {
      await store(...(project && c === client ? [p] : [c, p]))
      setDirty(false)
      setRevision(null)
      setEditingHeader(false)
      setId(p.id)
      setTab("Overview")
      setModal("")
      remember(p.id)
    } catch {
      setModal("")
    } finally {
      lock(false)
    }
  }
  function field(row, key, label, type = "text") {
    return (
      <label className="min-w-0 font-medium text-slate-600">
        {label}
        <input
          type={type}
          min={type === "number" ? 0 : undefined}
          maxLength={80}
          className={input}
          value={row[key] ?? ""}
          onChange={(e) =>
            patch(row, {
              [key]: type === "number" && e.target.value !== "" ? Math.max(0, +e.target.value) : e.target.value,
            })
          }
        />
      </label>
    )
  }
  async function persist({ kind, item }) {
    if (kind === "rate") {
      await store({ id: crypto.randomUUID(), kind, item })
      return {}
    }
    const version = Math.max(0, ...quotes.filter((q) => q.item.id === item.id).map((q) => q.version)) + 1
    const saved = { ...item, revision: version }
    await store({
      id: crypto.randomUUID(),
      kind,
      projectId: id,
      item: saved,
      name: item.name,
      updated: item.updated,
      version,
    })
    return { revision: version }
  }
  const selectedDraft = revision
    ? { ...revision.item, id: null, revision: undefined, name: revision.name + " copy" }
    : null
  return (
    <main className="min-h-screen bg-[#f7f8fa] text-sm text-slate-900 [&_button]:cursor-pointer [&_button:disabled]:cursor-default [&_:focus-visible]:outline-[#ff5b36]">
      <header className="border-b border-slate-200 bg-white">
        <div className="w-full px-4 py-5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!storage && (
              <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight">
                <svg width="20" height="32" viewBox="0 0 110 180" aria-hidden="true">
                  <path
                    fill="#ff5b36"
                    fillRule="evenodd"
                    d="M1 14 105 1 108 20 4 34Z M3 55H107V180H3Z M21 73V162H89V73Z"
                  />
                </svg>
                Pequeño
              </h1>
            )}
            {!storage && <span className="text-xs text-slate-500">Local preview</span>}
          </div>
          <div className={`flex flex-wrap items-center gap-2 ${storage ? "" : "mt-5"}`} inert={busy}>
            <button
              className={button}
              onClick={() => {
                setArchived(false)
                setQuery("")
                setModal("All clients")
              }}
            >
              <Search size={15} />
              All clients
              <ChevronDown size={14} />
            </button>
            {recent.map((c) => (
              <button
                key={c.id}
                aria-pressed={c === client}
                className={
                  "min-h-10 max-w-48 truncate rounded-xl px-4 font-medium " +
                  (c === client
                    ? "bg-[#fff0eb] text-[#ad3419] ring-1 ring-inset ring-[#ff5b36]/40"
                    : "text-slate-600 hover:bg-slate-100")
                }
                onClick={() => pick(c)}
              >
                {c.pinned && <Pin className="mr-1 inline" size={13} />}
                {c.name || "Unnamed client"}
              </button>
            ))}
            <div className="flex items-center gap-3 sm:ml-auto">
              <span role="status" className="text-xs text-slate-500 empty:hidden">
                {error || saveError ? "Save failed" : busy ? "Working…" : saving ? "Saving…" : dirty ? "Unsaved estimate" : ""}
              </span>
              <button className={button} onClick={() => setModal("New client")}>
                <Plus size={16} />
                New client
              </button>
            </div>
          </div>
        </div>
      </header>
      <div className="w-full px-4 pb-12 pt-7 sm:px-8">
        {(error || saveError) && (
          <p role="alert" className="mb-4 text-red-700">
            {error || saveError}
          </p>
        )}
        <div inert={busy} className={hero ? "mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white" : undefined}
          onKeyDown={(e) => { if (editingHeader && e.key === "Escape") closeHeader() }}>
          <div className={hero ? "relative isolate px-4 pt-4 sm:px-6 sm:pt-5" : undefined}>
            {headerUrl && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
                <div className="absolute inset-0 bg-cover sm:left-[24%]"
                  style={{ backgroundImage: 'url("' + headerUrl + '")', backgroundPosition: `center ${headerPosition}%` }} />
                <div className="absolute inset-0 bg-[linear-gradient(95deg,#fff_4%,rgba(255,255,255,.91)_35%,transparent_94%)] sm:bg-[linear-gradient(95deg,#fff_25%,rgba(255,255,255,.91)_39%,transparent_72%)]" />
                <div className="absolute inset-y-0 left-0 w-[96%] max-w-[840px] bg-[linear-gradient(to_top,#fff_0%,rgba(255,255,255,.94)_25%,transparent_62%)] [mask-image:linear-gradient(to_right,black_68%,transparent)]" />
              </div>
            )}
            {canEditHeader && (
              <button type="button" ref={headerButton} aria-label="Edit project header"
                aria-expanded={editingHeader} aria-controls={editingHeader ? "header-editor" : undefined}
                onClick={() => setEditingHeader(open => !open)}
                className="absolute inset-0 cursor-default rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#ff5b36]"
              />
            )}
            <div className="pointer-events-none relative flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="break-words text-3xl font-semibold tracking-tight">
                  {project.name || "Untitled project"}
                </h2>
                <p className="mt-1 text-slate-500">
                  {[project.location, project.floorArea && project.floorArea + " m²", project.status]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="pointer-events-auto flex flex-wrap max-w-full gap-2">
                <button
                  aria-label={client.pinned ? "Unpin client" : "Pin client"}
                  title={client.pinned ? "Unpin client" : "Pin client"}
                  aria-pressed={!!client.pinned}
                  className={button}
                  onClick={() => patch(client, { pinned: !client.pinned })}
                >
                  <Pin size={16} fill={client.pinned ? "#ff5b36" : "none"} />
                </button>
                {owned.length > 1 && (
                  <select
                    className={button + " min-w-0 max-w-56"}
                    aria-label="Switch project"
                    value={id}
                    onChange={(e) => navigate(e.target.value, tab)}
                  >
                    {owned.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
                <button className={button + " shrink-0"} onClick={() => setModal("New project")}>
                  <Plus size={15} />
                  New project
                </button>
              </div>
            </div>
            <nav
              className={"relative mt-5 flex gap-5 overflow-x-auto sm:gap-8 " + (hero ? "w-fit max-w-full max-lg:rounded-tr-xl max-lg:bg-white/85 max-lg:pr-3" : "mb-6 border-b border-slate-200")}
              aria-label="Project"
            >
              {(project.archived ? ["Overview", "Documents"] : tabs).map((t) => (
                <button
                  key={t}
                  aria-current={t === tab ? "page" : undefined}
                  onClick={() => t !== tab && navigate(id, t)}
                  className={
                    "whitespace-nowrap border-b-2 py-3 font-semibold " +
                    (tab === t ? "border-[#ff5b36]" : "border-transparent text-slate-600 hover:text-slate-950")
                  }
                >
                  {t}
                </button>
              ))}
            </nav>
          </div>
        {editingHeader && canEditHeader && (
          <section id="header-editor" aria-label="Project header settings"
            className="grid items-center gap-3 border-t border-slate-100 px-4 py-3 sm:px-6 md:grid-cols-[1fr_1fr_auto] md:gap-6">
            <label className="min-w-0 text-sm font-semibold">
              Header render
              <select
                className={input + " w-full bg-white"}
                disabled={busy}
                value={chosen?.id || ""}
                onChange={(e) => patch(project, {
                  headerRenderId: e.target.value,
                  headerPosition: defaultHeaderPosition,
                })}
              >
                <option value="">Automatic · First render</option>
                {renders.map((img, index) => (
                  <option key={img.id} value={img.id}>{index + 1} · {img.name}</option>
                ))}
              </select>
            </label>
            <div>
              <div className="flex items-center justify-between text-sm font-semibold">
                <label htmlFor="header-position">Vertical position</label>
                <button type="button" className="text-xs text-slate-600 hover:underline disabled:opacity-40"
                  disabled={busy || headerPosition === defaultHeaderPosition}
                  onClick={() => patch(project, { headerPosition: defaultHeaderPosition })}>
                  Reset position
                </button>
              </div>
              <div className="mt-1 flex items-center gap-3 text-xs text-slate-600">
                Top
                <input id="header-position" className="h-10 min-w-0 flex-1 cursor-pointer accent-[#ff5b36]"
                  type="range" min="0" max="100" value={headerPosition} disabled={busy}
                  onChange={(e) => patch(project, { headerRenderId: chosen?.id || "", headerPosition: Number(e.target.value) })} />
                Bottom
              </div>
            </div>
            <button type="button" onClick={closeHeader}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800">
              <Check size={16} /> Done
            </button>
          </section>
        )}
        </div>
        {project.archived && (
          <div className={card + " mb-5 flex items-center justify-between"}>
            Archived project
            <button className={button} onClick={toggleArchive}>
              Restore project
            </button>
          </div>
        )}
        {tab === "Overview" && quotes.length > 0 && <Snapshot quote={quotes[0]} />}
        {tab === "Overview" && (
          <div className="grid items-start gap-5 lg:grid-cols-[1.45fr_1fr]">
            <div className="min-w-0 space-y-5">
              <fieldset disabled={!!project.archived} className={card + " min-w-0"}>
                <h3 className="text-lg font-semibold">Project details</h3>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {field(project, "name", "Project name")}
                  {field(project, "location", "Location")}
                  {field(project, "floorArea", "Floor area (m²)", "number")}
                  <label className="font-medium text-slate-600">
                    Stage
                    <select
                      className={input}
                      value={project.status}
                      onChange={(e) =>
                        store(
                          { ...project, status: e.target.value },
                          event("Stage changed to " + e.target.value),
                        ).catch(() => {})
                      }
                    >
                      {[
                        "Enquiry",
                        "Concept",
                        "Estimating",
                        "Proposal",
                        "Construction",
                        "Completed",
                        "On hold",
                      ].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                  {field(client, "name", "Client name")}
                  {field(client, "email", "Email", "email")}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Client details apply to all{" "}
                  {owned.length === 1 ? "projects for this client" : owned.length + " projects"}.
                </p>
                <label className="mt-5 block font-medium text-slate-600">
                  Internal notes
                  <textarea
                    rows={4}
                    className={input}
                    placeholder="Site constraints, design preferences and next steps…"
                    value={project.notes || ""}
                    onChange={(e) => patch(project, { notes: e.target.value })}
                  />
                </label>
                <p className="mt-2 text-xs text-slate-500">Notes stay out of client documents.</p>
              </fieldset>
              {!project.archived && (
                <button
                  className="flex items-center gap-2 px-2 text-xs text-slate-500 hover:text-slate-900"
                  onClick={toggleArchive}
                >
                  <Archive size={14} />
                  Archive project
                </button>
              )}
            </div>
            <div className="min-w-0 space-y-5">
              <section className={card}>
                <h3 className="text-lg font-semibold">Project files</h3>
                {!project.archived && images.length > 0 && (
                  <div className="mt-4 flex gap-2 overflow-auto">
                    {images
                      .filter((img) => img.url)
                      .slice(0, 5)
                      .map((img) => (
                        <button
                          key={img.url}
                          aria-label={"Open media for " + img.name}
                          onClick={() => navigate(id, "Media")}
                          className="h-28 w-20 shrink-0 rounded-lg bg-slate-100 bg-cover bg-center"
                          style={{ backgroundImage: 'url("' + img.url + '")' }}
                        />
                      ))}
                  </div>
                )}
                {tabs.slice(1).map(
                  (t, i) =>
                    (!project.archived || t === "Documents") && (
                      <button
                        key={t}
                        className="flex w-full items-center justify-between gap-2 border-b border-slate-100 py-5 text-left last:border-0 hover:text-[#ab3218]"
                        onClick={() => navigate(id, t)}
                      >
                        <span>
                          <strong className="block">{t}</strong>
                          <span className="mt-1 block text-xs text-slate-500">
                            {
                              [
                                briefFields.some(([k]) => project[k]?.trim())
                                  ? "Review the project brief"
                                  : "Capture the client’s priorities",
                                project.smartForm?.designs.find(d => d.id === project.smartForm.preferred)?.name || "Draw a floor plan",
                                "Building defaults, finishes and quantities",
                                images.length
                                  ? images.filter((img) => img.include).length + " selected images"
                                  : "Add plans and renders",
                                latest.length
                                  ? latest.length === 1
                                    ? "1 saved estimate"
                                    : latest.length + " saved estimates"
                                  : "Start a construction estimate",
                                docs.length
                                  ? docs.length === 1
                                    ? "1 saved document"
                                    : docs.length + " saved files and revisions"
                                  : "No saved documents yet",
                                images.length === 1 ? "1 project image" : images.length + " project images",
                              ][i]
                            }
                          </span>
                        </span>
                        <ArrowRight size={17} />
                      </button>
                    ),
                )}
              </section>
              <section className={card}>
                <h3 className="text-lg font-semibold">Activity</h3>
                {!events.length && <p className="mt-3 text-slate-500">New project activity will appear here.</p>}
                <ol className="mt-4 max-h-72 overflow-auto">
                  {events.map((e) => (
                    <li key={e.id} className="relative ml-1 border-l border-slate-200 pb-4 pl-5 last:pb-0">
                      <span className="absolute -left-1 top-1.5 size-2 rounded-full bg-[#ff5b36]" />
                      <p className="break-words">{e.label}</p>
                      <time className="text-xs text-slate-500">{date(e.updated)}</time>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </div>
        )}
        {mediaError && (
          <p role="alert">
            {mediaError}{" "}
            <button
              className={button}
              onClick={() => {
                setMediaError("")
                retry((v) => v + 1)
              }}
            >
              Retry
            </button>
          </p>
        )}
        {missing.length > 0 && !mediaError && <p role="status">Loading project images…</p>}
        {(tab === "Smart Form" || tab === "Smart Spec") && !project.archived && (
          <SmartForm specMode={tab==="Smart Spec"} openForm={()=>setTab("Smart Form")} key={id} value={project.smartForm} recoveryKey={key + ":form:" + id}
            preview={!storage} failed={!!writeErrors[id]} pending={!!saving} busy={busy || !!missing.length}
            save={smartForm => store({...project,smartForm})}
            images={images} details={{project:project.name,client:client.name,location:project.location||""}}
            publish={async (design,drawings) => {
              lock(true)
              const created=drawings.map(d=>({...d,url:URL.createObjectURL(d.file)}))
              try {
                const next=mergeDrawings(images,design,created)
                await store({id:"library-"+id,kind:"library",projectId:id,images:next})
                for(const d of created)blobs.current.add(d.url)
                for(const old of images)if(!next.some(i=>i.url===old.url)){
                  URL.revokeObjectURL(old.url);blobs.current.delete(old.url)
                }
                setTab("Design concept")
              } catch(error){
                for(const d of created)URL.revokeObjectURL(d.url)
                setAll(prev=>[...prev.filter(r=>r.id!=="library-"+id),...(library?[library]:[])])
                throw error
              } finally {lock(false)}
            }}>
            <SmartLayout project={project} save={layout => patch(project, { layout })} brief={() => navigate(id, "Brief")} />
          </SmartForm>
        )}
        {tab === "Brief" && (
          <SmartBrief
            key={id}
            project={project}
            save={(changes) => patch(project, changes)}
            review={() => navigate(id, "Design concept")}
          />
        )}
        {!missing.length && (tab === "Design concept" || tab === "Media") && (
          <ConceptEditor
            key={id + tab}
            workspace={{
              library: tab === "Media",
              details: { client: client.name, project: project.name, location: project.location },
              brief: project,
              editBrief: () => navigate(id, "Brief"),
              updatePdf: (key, change) =>
                patch(project, {
                  pdfSections: { ...project.pdfSections, [key]: { ...project.pdfSections?.[key], ...change } },
                }),
              images,
              lock,
              setImages: (change) => {
                const next = typeof change === "function" ? change(images) : change
                next.forEach((img) => blobs.current.add(img.url))
                const delta = next.length - images.length
                for (const img of images)
                  if (!next.some((x) => x.url === img.url)) {
                    URL.revokeObjectURL(img.url)
                    blobs.current.delete(img.url)
                  }
                store(
                  { id: "library-" + id, kind: "library", projectId: id, images: next },
                  ...(delta
                    ? [
                        event(
                          Math.abs(delta) +
                            " image" +
                            (Math.abs(delta) > 1 ? "s" : "") +
                            (delta > 0 ? " uploaded" : " removed"),
                        ),
                      ]
                    : []),
                ).catch(() => {})
              },
              archive: async (file, name) =>
                store({
                  id: crypto.randomUUID(),
                  projectId: id,
                  kind: "pdf",
                  file,
                  name,
                  updated: Date.now(),
                  version: docs.filter((d) => d.kind === "pdf").length + 1,
                }),
            }}
          />
        )}
        {tab === "Estimate" && (
          <>
            {revision && (
              <p className="mb-4 text-slate-600">
                Editing a copy of {revision.name} · V{revision.version}. Saving creates a separate estimate.
              </p>
            )}
            <ResidentialEstimator
              key={session}
              initial={{
                projects: latest,
                history: all
                  .filter((r) => r.kind === "rate")
                  .map((r) => r.item)
                  .sort((a, b) => a.updated - b.updated),
              }}
              persist={persist}
              workspace={{
                media: (draft, update) => (
                  <EstimateMedia images={images} selected={draft.media || []} update={update} />
                ),
                startingCopy: selectedDraft,
                defaults: { name: project.name, floorArea: project.floorArea },
                onState,
              }}
            />
          </>
        )}
        {tab === "Documents" && (
          <section className={card}>
            <h3 className="text-lg font-semibold">Documents & revisions</h3>
            {!docs.length && (
              <p className="mt-4 text-slate-500">
                Download a design concept or save an estimate to keep a copy here.
              </p>
            )}
            {docs.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center gap-4 border-b border-slate-100 py-4 last:border-0"
              >
                {d.kind === "pdf" ? <FileText size={19} /> : <FolderOpen size={19} />}
                <div className="min-w-0 flex-1">
                  <strong className="break-words">{d.name}</strong>
                  <p className="text-xs text-slate-500">
                    {d.kind === "pdf" ? "Concept PDF" : "Estimate"} · V{d.version} · {date(d.updated)}
                  </p>
                  {d.item?.media?.length > 0 && (
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer">Attached images ({d.item.media.length})</summary>
                      {d.item.media.map((img) => (
                        <button
                          key={img.id}
                          className="block break-all py-2 text-left underline"
                          onClick={() => download(img)}
                        >
                          {img.name}
                        </button>
                      ))}
                    </details>
                  )}
                </div>
                {d.kind === "pdf" ? (
                  <button className={button} onClick={() => download(d)}>
                    <Download size={15} />
                    Download
                  </button>
                ) : (
                  !project.archived && (
                    <button className={button} onClick={() => navigate(id, "Estimate", d)}>
                      Open as copy
                    </button>
                  )
                )}
              </div>
            ))}
          </section>
        )}
      </div>
      <dialog
        ref={dialog}
        onCancel={() => setModal("")}
        className="m-auto w-[min(92vw,460px)] rounded-2xl p-6 shadow-xl backdrop:bg-slate-950/30"
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-xl font-semibold">{modal}</h3>
          <button aria-label="Close" onClick={() => setModal("")}>
            <X size={19} />
          </button>
        </div>
        {modal === "All clients" ? (
          <>
            <input
              className={input}
              type="search"
              placeholder="Search clients or projects"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="mt-3 max-h-[50vh] overflow-y-auto">
              <div className="flex gap-2 mb-3">
                {["Active", "Archived"].map((t, i) => (
                  <button
                    className={button + " aria-pressed:bg-orange-50 aria-pressed:border-orange-300"}
                    aria-pressed={archived === !!i}
                    key={t}
                    onClick={() => setArchived(!!i)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {clients.map((c) => {
                const list = matches.filter((p) => p.clientId === c.id)
                return list.length ? (
                  <div key={c.id} className="border-b border-slate-100 py-2">
                    <button
                      aria-label={(c.pinned ? "Unpin " : "Pin ") + c.name}
                      className="flex items-center gap-2 p-2 font-semibold"
                      onClick={() => patch(c, { pinned: !c.pinned })}
                    >
                      <Pin size={14} fill={c.pinned ? "#ff5b36" : "none"} />
                      {c.name}
                    </button>
                    {list.map((p) => (
                      <button
                        key={p.id}
                        className="flex w-full items-center justify-between rounded-lg p-2 text-left text-slate-600 hover:bg-orange-50"
                        onClick={() => navigate(p.id, archived ? "Overview" : tab)}
                      >
                        {p.name}
                        {p.id === id && <Check size={15} color="#ff5b36" />}
                      </button>
                    ))}
                  </div>
                ) : null
              })}
              {!matches.length && <p>No matching projects.</p>}
            </div>
          </>
        ) : (
          <form onSubmit={create} key={modal} className="space-y-4">
            {modal === "New client" ? (
              <label className="block">
                Client name
                <input className={input} required pattern=".*\S.*" maxLength={70} name="client" />
              </label>
            ) : (
              <p>For {client.name}</p>
            )}
            <label className="block">
              Project name
              <input className={input} required pattern=".*\S.*" maxLength={70} name="project" />
            </label>
            <button disabled={busy} className={button + " w-full bg-orange-50"}>
              Create project
            </button>
          </form>
        )}
      </dialog>
    </main>
  )
}

function Snapshot({ quote }) {
  const { selling, profit, achieved, floor, pending } = calculate(openDraft(quote.item))
  const money = (n) => "R " + n.toLocaleString("en-ZA", { maximumFractionDigits: 0 })
  const metrics = [
    [profit == null ? "Priced items excl. VAT" : "Construction estimate excl. VAT", money(selling)],
    ["Floor area", floor ? floor + " m²" : "—"],
    ["Rate per m²", floor && profit != null ? money(selling / floor) : "—"],
    ["Estimated margin", achieved == null ? "—" : achieved.toFixed(1) + "%"],
  ]
  return (
    <section className={card + " mb-5"}>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
        <span>
          Latest estimate · {quote.name} · V{quote.version}
        </span>
        {profit == null && (
          <span className="text-amber-800">
            Incomplete pricing {pending > 0 ? "· " + pending + " pending" : ""}
          </span>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function EstimateMedia({ images, selected, update }) {
  const extra = selected.filter((item) => !images.some((img) => img.id === item.id))
  return (
    <details className={card}>
      <summary className="cursor-pointer font-semibold">
        Estimate images <span className="ml-2 text-xs font-normal text-slate-500">{selected.length} selected</span>
      </summary>
      <p className="mt-2 text-xs text-slate-500">
        Choose from Media. These images are saved with this estimate revision.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[...images, ...extra].map((img) => (
          <label className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3" key={img.id}>
            <input
              type="checkbox"
              checked={selected.some((x) => x.id === img.id)}
              onChange={(e) =>
                update({
                  media: e.target.checked
                    ? [...selected, { id: img.id, name: img.name, file: img.file }]
                    : selected.filter((x) => x.id !== img.id),
                })
              }
            />
            {img.url && (
              <span
                className="h-16 w-12 shrink-0 bg-contain bg-center bg-no-repeat"
                style={{ backgroundImage: 'url("' + img.url + '")' }}
              />
            )}
            <span className="truncate">{img.name}</span>
          </label>
        ))}
      </div>
    </details>
  )
}
