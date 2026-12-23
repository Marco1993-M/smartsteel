import { supabase } from "./supabase"
import { getOsAuthHeaders } from "./osClientAuth"

export function pequenoCloud(owner, legacy, saveRate) {
  const versions = new Map(),
    uploads = new WeakMap()
  let queue = Promise.resolve()
  async function request(body) {
    const headers = await getOsAuthHeaders({ "x-residential-owner": owner, "Content-Type": "application/json" })
    const res = await fetch("/api/os/pequeno", {
      headers,
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data) throw Error(data?.error || "Pequeño could not reach Supabase.")
    return data
  }
  async function upload(file) {
    if (typeof file === "string") return file
    if (uploads.has(file)) return uploads.get(file)
    if (file.size > 52428800) throw Error("Each file must be 50 MB or smaller.")
    const { name, token } = await request({ action: "upload", mime: file.type })
    const { error } = await supabase.storage
      .from("pequeno-private")
      .uploadToSignedUrl(owner + "/" + name, token, file, { contentType: file.type })
    if (error) throw Error("File upload failed. Check your connection and retry.")
    uploads.set(file, name)
    return name
  }
  async function serialize(row) {
    if (row.kind === "pdf") return { ...row, file: await upload(row.file) }
    if (row.kind === "library") {
      const images = []
      for (const img of row.images) images.push({ ...img, url: undefined, file: await upload(img.file) })
      return { ...row, images }
    }
    if (row.kind === "quote" && row.item.media) {
      const media = []
      for (const img of row.item.media) media.push({ ...img, file: await upload(img.file) })
      return { ...row, item: { ...row.item, media } }
    }
    return row
  }
  async function save(rows) {
    if (rows[0].kind === "rate") return saveRate({ kind: "rate", item: rows[0].item })
    const batch = []
    for (const row of rows) batch.push({ expected: versions.get(row.id) || 0, payload: await serialize(row) })
    await request({ action: "save", rows: batch })
    for (const row of batch) versions.set(row.payload.id, row.expected + 1)
  }
  function enqueue(...rows) {
    const pending = queue.then(() => save(rows))
    queue = pending.catch(() => {})
    return pending
  }
  // Coalesce keystrokes, but flush before a different record or a new document.
  let buffered
  function flush() {
    if (!buffered) return
    const { rows, resolve, reject, timer } = buffered
    clearTimeout(timer)
    buffered = null
    enqueue(...rows).then(resolve, reject)
  }
  function write(...rows) {
    if (buffered && buffered.rows[0].id !== rows[0].id) flush()
    if (
      rows.length !== 1 ||
      !["client", "project", "library"].includes(rows[0].kind) ||
      !versions.has(rows[0].id)
    ) {
      flush()
      return enqueue(...rows)
    }
    if (!buffered) {
      buffered = {}
      buffered.promise = new Promise((resolve, reject) => Object.assign(buffered, { resolve, reject }))
    }
    clearTimeout(buffered.timer)
    buffered.rows = rows
    buffered.timer = setTimeout(flush, 350)
    return buffered.promise
  }
  async function read(names) {
    const urls = []
    for (let i = 0; i < names.length; i += 100)
      urls.push(...(await request({ action: "read", files: names.slice(i, i + 100) })).urls)
    return urls
  }
  async function open() {
    const { rows } = await request()
    const data = rows.map((r) => {
      versions.set(r.id, r.revision)
      return r.payload
    })
    for (const item of legacy.projects) {
      const projectId = "legacy-" + item.id,
        clientId = "client-" + item.id
      if (!data.some((r) => r.id === projectId)) {
        const imported = [
          { id: clientId, kind: "client", name: item.name },
          {
            id: projectId,
            kind: "project",
            name: item.name,
            clientId,
            location: "",
            status: "Estimating",
            floorArea: item.floorArea ?? "",
            created: item.updated,
          },
          {
            id: "quote-" + item.id,
            kind: "quote",
            projectId,
            item,
            name: item.name,
            updated: item.updated,
            version: item.revision || 1,
          },
        ]
        await write(...imported)
        data.push(...imported)
      }
    }
    for (const item of legacy.history) data.push({ id: "rate-" + item.updated, kind: "rate", item })
    return data
  }
  let opening
  return { open: () => (opening ??= open()), write, read, key: "pequeno-project-" + owner }
}
