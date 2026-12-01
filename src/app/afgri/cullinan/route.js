import { NextResponse } from "next/server"
import { AFGRI_CULLINAN_REFERRAL } from "lib/afgriCullinanReferral"

export function GET(request) {
  const destination = new URL("/warehouse-builder", request.url)
  destination.searchParams.set("referral", AFGRI_CULLINAN_REFERRAL)
  return NextResponse.redirect(destination)
}
