import { NextResponse } from "next/server"
import { getOsRequestContext } from "lib/osRouteAuth"
import { supabaseServer as db } from "lib/supabase-server"
import { recordFor } from "lib/residentialStorage.mjs"

const bucket = db.storage.from("pequeno-private")
const reply = (data, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
const invalid = () => reply({ error: "Invalid Pequeño record or file." }, 400)
const key = (x) => typeof x === "string" && /^[0-9a-z-]{1,120}$/i.test(x)
const file = (x) => typeof x === "string" && /^[a-f0-9-]{36}\.(png|jpg|webp|pdf)$/.test(x)
function valid({ payload: r, expected }) {
  if (!key(r?.id) || !Number.isSafeInteger(expected) || expected < 0) return false
  if (r.kind === "client") return typeof r.name === "string"
  if (r.kind === "project") return key(r.clientId) && typeof r.name === "string"
  if (!key(r.projectId)) return false
  if (r.kind === "library")
    return (
      Array.isArray(r.images) &&
      r.images.every((img) => key(img.id) && file(img.file) && !img.file.endsWith(".pdf") && !img.url)
    )
  if (expected) return false
  if (r.kind === "event") return typeof r.label === "string"
  if (!Number.isSafeInteger(r.version) || r.version < 1) return false
  if (r.kind === "pdf") return file(r.file) && r.file.endsWith(".pdf")
  return r.kind === "quote" && recordFor("quote", r.item) && (r.item.media || []).every((img) => file(img.file))
}
async function handle(req) {
  try {
    const auth = await getOsRequestContext(req)
    if (auth.response) return auth.response
    const owner = auth.user.id
    if (req.headers.get("x-residential-owner") !== owner)
      return reply({ error: "Account changed. Reopen Pequeño." }, 403)
    if (req.method === "GET") {
      const rows = []
      let cursor = ""
      while (true) {
        const { data, error } = await db
          .from("os_pequeno_records")
          .select("id,revision,payload")
          .eq("owner_id", owner)
          .gt("id", cursor)
          .order("id")
          .limit(100)
        if (error) throw error
        rows.push(...data)
        if (data.length < 100) break
        cursor = data.at(-1).id
      }
      return reply({ rows })
    }
    const raw = await req.text()
    if (raw.length > 2500000) return invalid()
    const body = JSON.parse(raw)
    if (body.action === "upload") {
      const ext = new Map([
        ["application/pdf", "pdf"],
        ["image/png", "png"],
        ["image/jpeg", "jpg"],
        ["image/webp", "webp"],
      ]).get(body.mime)
      if (!ext) return invalid()
      const name = crypto.randomUUID() + "." + ext
      const { data, error } = await bucket.createSignedUploadUrl(owner + "/" + name)
      if (error) throw error
      return reply({ name, token: data.token })
    }
    if (body.action === "read") {
      if (!Array.isArray(body.files) || !body.files.length || body.files.length > 100 || !body.files.every(file))
        return invalid()
      const { data, error } = await bucket.createSignedUrls(
        body.files.map((f) => owner + "/" + f),
        3600,
      )
      if (error || data.some((row) => !row.signedUrl)) throw error || Error()
      return reply({ urls: data.map((row) => row.signedUrl) })
    }
    if (
      body.action !== "save" ||
      !Array.isArray(body.rows) ||
      !body.rows.length ||
      body.rows.length > 25 ||
      !body.rows.every(valid)
    )
      return invalid()
    const { error } = await db.rpc("save_pequeno", { p_owner: owner, p_rows: body.rows })
    if (error) throw error
    return reply({ ok: true })
  } catch (e) {
    if (["23505", "40001"].includes(e?.code))
      return reply({ error: "Another session saved changes. Copy your edits and reload before continuing." }, 409)
    if (["PGRST205", "PGRST202", "42P01"].includes(e?.code))
      return reply({ error: "Run supabase/os_pequeno.sql to enable the workspace." }, 503)
    if (e instanceof SyntaxError || e instanceof TypeError) return invalid()
    return reply({ error: "Pequeño storage is unavailable. Please retry." }, 503)
  }
}
export { handle as GET, handle as POST }
