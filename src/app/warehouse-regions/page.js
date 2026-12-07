import Link from "next/link"
import BuilderEntryLink from "../../components/BuilderEntryLink"
import { buildRegionWarehouseHubMetadata, getRegionWarehouseConfigs } from "./regionWarehouseData"

export const metadata = buildRegionWarehouseHubMetadata()

export default function WarehouseRegionsHubPage() {
  const regions = getRegionWarehouseConfigs().sort((a, b) => a.name.localeCompare(b.name))

  return (
    <main className="bg-white px-4 pb-14 pt-28 text-[#001d2e] sm:px-6 sm:pt-32 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="max-w-3xl">
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Steel warehouse guides by region</h1>
          <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
            Find Atlas warehouse sizes, supply-only guide prices and planning information for your area in South Africa.
          </p>
        </header>

        <section aria-labelledby="warehouse-areas" className="mt-8">
          <h2 id="warehouse-areas" className="text-2xl font-bold tracking-tight">Find your area</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {regions.map(region => (
              <li key={region.citySlug}>
                <Link href={`/${region.legacySlug}`} className="block h-full rounded-2xl border border-slate-200 p-4 transition hover:border-[#0043f3] hover:bg-slate-50">
                  <span className="block text-lg font-bold">{region.name}</span>
                  <span className="mt-1 block text-sm text-slate-600">{region.province}</span>
                  <span className="mt-3 block text-sm font-semibold text-[#0043f3]">View warehouse guide <span aria-hidden="true">→</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-9 max-w-3xl border-t border-slate-200 pt-6">
          <h2 className="text-xl font-bold tracking-tight">Planning outside these areas?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            You can still use the Atlas builder for a supply-only guide price. Tell us your project location and site access when you enquire, so we can review delivery and installation for your site.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <BuilderEntryLink href="/warehouse-builder" className="inline-flex min-h-11 items-center rounded-xl bg-[#0043f3] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0036c4]">
              Build and price my warehouse <span aria-hidden="true" className="ml-2">→</span>
            </BuilderEntryLink>
            <Link href="/contact" className="text-sm font-semibold text-[#0043f3] underline-offset-4 hover:underline">Ask about delivery</Link>
          </div>
        </section>
      </div>
    </main>
  )
}
