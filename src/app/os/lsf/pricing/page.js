"use client"

import { usePathname } from "next/navigation"
import { useState, useEffect } from "react"
import { supabase } from "../../../../lib/supabase"
import { getOsAuthHeaders } from "../../../../lib/osClientAuth"
import { localImport } from "../../../../lib/residentialStorage.mjs"
import PequenoWorkspace from "../../../../components/os/PequenoWorkspace"
import { pequenoCloud } from "../../../../lib/pequenoCloud"

function Projects({ owner, cloud, concept }) {
  const [storage] = useState(() => pequenoCloud(owner, cloud, (body) => request(owner, body)))
  return <PequenoWorkspace storage={storage} concept={concept} />
}

async function request(owner, body, signal) {
  const headers = await getOsAuthHeaders({ "x-residential-owner": owner, "Content-Type": "application/json" })
  const response = await fetch("/api/os/residential", {
    headers,
    signal,
    cache: "no-store",
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (response.status === 404 && !data) {
    throw new Error("Residential API missing (404). Check the deployment of src/app/api/os/residential/route.js.")
  }
  if (!response.ok || !data) {
    throw new Error(data?.error || `Unexpected residential API response (HTTP ${response.status}). Please retry.`)
  }
  return data
}

function CloudEstimator({ owner, concept }) {
  const [cloud, setCloud] = useState(null)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [skip, setSkip] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    request(owner, null, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setCloud({ ...data, ...localImport(owner, data) })
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message)
      })
    return () => controller.abort()
  }, [owner, attempt])
  function retry() {
    setCloud(null)
    setError("")
    setAttempt((a) => a + 1)
  }
  async function migrate() {
    setBusy(true)
    setError("")
    try {
      for (let i = 0; i < cloud.missing.length; i += 25) {
        await request(owner, { action: "import", items: cloud.missing.slice(i, i + 25) })
      }
      retry()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  if (!cloud)
    return (
      <div className="p-6 text-sm" role="status">
        {error ? (
          <>
            {error}{" "}
            <button className="underline" onClick={retry}>
              Retry
            </button>
          </>
        ) : (
          "Loading saved quotes and rates…"
        )}
      </div>
    )
  if (cloud.missing.length && !skip) {
    const count = cloud.missing.filter((r) => r.kind === "quote").length
    return (
      <section className="m-5 max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <h2 className="text-lg font-bold">Bring your local work into Pequeño</h2>
        <p>
          This browser has {count} drafts and {cloud.missing.length - count} rate entries missing from your
          account. Importing keeps the originals here and leaves existing cloud records intact.
        </p>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="mr-4 rounded-xl bg-[#ff5b36] px-4 py-3 font-semibold" onClick={migrate}>
          {busy ? "Importing…" : "Import to Supabase"}
        </button>
        <button disabled={busy} onClick={() => setSkip(true)}>
          Skip for now
        </button>
      </section>
    )
  }
  return (
    <>
      {cloud.warning && (
        <p role="status" className="px-5 text-sm text-amber-800">
          {cloud.warning}
        </p>
      )}
      <Projects owner={owner} cloud={cloud} concept={concept} />
    </>
  )
}

export default function LsfPricingPage() {
  const concept = usePathname() === "/os/lsf/concept"
  const [owner, setOwner] = useState(null)
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_, session) => setOwner(session?.user.id))
    return () => subscription.unsubscribe()
  }, [])
  return owner ? <CloudEstimator key={owner} owner={owner} concept={concept} /> : null
}
