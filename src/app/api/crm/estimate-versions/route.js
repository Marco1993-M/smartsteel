import { NextResponse } from "next/server"
import { requireOsAuth } from "lib/osRouteAuth"
import { supabaseServer } from "lib/supabase-server"

export async function DELETE(request) {
  const authResponse = await requireOsAuth(request)
  if (authResponse) return authResponse

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  const leadId = searchParams.get("leadId")
  if (!id || !leadId) return NextResponse.json({ error: "Choose a saved estimate to delete." }, { status: 400 })

  const { data, error } = await supabaseServer.from("estimates")
    .delete()
    .eq("id", id)
    .eq("lead_id", leadId)
    .in("status", ["draft", "prepared"])
    .is("sent_at", null)
    .select("id")
    .maybeSingle()

  if (error?.code === "23503") {
    return NextResponse.json({ error: "This estimate is linked to another CRM record and must stay in history." }, { status: 409 })
  }
  if (error) return NextResponse.json({ error: "The estimate could not be deleted. Please try again." }, { status: 500 })
  if (!data) return NextResponse.json({ error: "Only unsent estimates can be deleted. Refresh if this version has already been removed." }, { status: 409 })
  return NextResponse.json({ deletedId: data.id })
}
