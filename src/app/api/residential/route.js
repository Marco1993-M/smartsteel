import { NextResponse } from "next/server"
import { getOsRequestContext } from "lib/osRouteAuth"
import { supabaseServer } from "lib/supabase-server"
import { recordFor, unpack } from "lib/residentialStorage.mjs"

export const runtime = "nodejs"
const table = () => supabaseServer.from("os_residential_records")
const reply = (body, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } })
const conflict = () =>
  reply({ error: "Another save exists. Duplicate the quote or reload to see the latest version." }, 409)
function failure(error) {
  if (["42P01", "PGRST205"].includes(error?.code))
    return reply({ error: "Database setup required. Run supabase/os_residential.sql." }, 503)
  return reply({ error: "Cloud storage unavailable. Please retry." }, 503)
}
async function authorize(request) {
  const auth = await getOsRequestContext(request)
  if (auth.response) return auth
  if (request.headers.get("x-residential-owner") !== auth.user.id)
    return { response: reply({ error: "Account changed. Reopen the estimator." }, 403) }
  return auth
}
export async function GET(request) {
  try {
    const auth = await authorize(request)
    if (auth.response) return auth.response
    const records = []
    for (const kind of ["quote", "rate"]) {
      let cursor = ""
      while (true) {
        const { data, error } = await table()
          .select("kind,record_id,revision,payload")
          .eq("owner_id", auth.user.id)
          .eq("kind", kind)
          .gt("record_id", cursor)
          .order("record_id")
          .limit(100)
        if (error) return failure(error)
        records.push(...data)
        if (data.length < 100) break
        cursor = data[data.length - 1].record_id
      }
    }
    return reply(unpack(records))
  } catch (error) {
    return failure(error)
  }
}
export async function POST(request) {
  try {
    const auth = await authorize(request)
    if (auth.response) return auth.response
    const owner_id = auth.user.id
    const raw = await request.text()
    if (raw.length > 2000000) return reply({ error: "Save is too large." }, 413)
    let body
    try {
      body = JSON.parse(raw)
    } catch {
      return reply({ error: "Invalid request." }, 400)
    }
    const invalid = () => reply({ error: "Check the quote or rate details." }, 400)
    if (body?.action === "import") {
      if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) return invalid()
      const rows = body.items.map((v) => recordFor(v?.kind, v?.item))
      if (rows.some((r) => !r)) return invalid()
      const { error } = await table().upsert(
        rows.map((r) => ({ ...r, owner_id })),
        { onConflict: "owner_id,kind,record_id", ignoreDuplicates: true },
      )
      return error ? failure(error) : reply({ ok: true })
    }
    const row = recordFor(body?.kind, body?.item)
    if (!row) return invalid()
    const revision = body.item.revision
    if (row.kind === "quote" && revision != null) {
      if (!Number.isSafeInteger(revision) || revision < 1) return invalid()
      const { data, error } = await table()
        .update({ payload: row.payload, revision: revision + 1, updated_at: new Date().toISOString() })
        .eq("owner_id", owner_id)
        .eq("kind", "quote")
        .eq("record_id", row.record_id)
        .eq("revision", revision)
        .select("revision")
        .maybeSingle()
      if (error) return failure(error)
      return data ? reply(data) : conflict()
    }
    const { error } = await table().insert({ ...row, owner_id })
    if (error?.code === "23505") return conflict()
    return error ? failure(error) : reply({ revision: 1 })
  } catch (error) {
    return failure(error)
  }
}
