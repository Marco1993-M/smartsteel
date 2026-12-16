import Link from "../../components/BuilderEntryLink"
import { getWarehouseCostPageConfig, getWarehouseCostSlugs } from "./warehouseCostData"

export const metadata = {
  title: "Warehouse Cost South Africa by Size | Smart Steel",
  description: "Compare current Atlas warehouse prices by target footprint, standard 4m module, steel finish and sheeting scope. Supply-only guides excluding VAT.",
  alternates: { canonical: "/warehouse-cost" },
  openGraph: { title: "Atlas Warehouse Cost South Africa", description: "Current modular Atlas warehouse cost guides by size.", url: "https://www.smartsteel.co.za/warehouse-cost", images: ["/og-warehouse.jpg"] },
}

export default function WarehouseCostHubPage() {
  const pages = getWarehouseCostSlugs().map((slug) => getWarehouseCostPageConfig(slug)).filter(Boolean).sort((a, b) => a.searchedArea - b.searchedArea)
  return (
    <main className="bg-white px-4 pb-14 pt-28 text-[#001d2e] sm:px-6 sm:pt-32 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="max-w-3xl">
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Steel warehouse costs in South Africa</h1>
          <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
            Compare Atlas supply-only guide prices by size, steel finish and sheeting. Choose a footprint below or configure your own warehouse in 3D. Guide prices exclude VAT.
          </p>
          <Link href="/warehouse-builder" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#0043f3] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0036c4]">
            Build and price my warehouse <span aria-hidden="true" className="ml-2">→</span>
          </Link>
          <Link href="/warehouse-cost/2027" className="mt-4 block w-fit font-semibold text-[#0043f3] hover:underline">
            Compare 2027 warehouse budgets per m² →
          </Link>
        </header>

        <section aria-labelledby="warehouse-sizes" className="mt-9">
          <h2 id="warehouse-sizes" className="text-2xl font-bold tracking-tight">Compare warehouse prices by size</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Atlas lengths run in 4-metre bays. Each guide shows the closest standard configuration and the actual dimensions used for pricing.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map(page => {
              const recommended = page.atlasOptions[page.recommendedIndex]
              return (
                <li key={page.slug}>
                  <Link href={page.path} className="block rounded-2xl border border-slate-200 p-4 transition hover:border-[#0043f3] hover:bg-slate-50">
                    <span className="block text-lg font-bold">{page.displaySize}</span>
                    <span className="mt-1 block text-sm text-slate-600">Closest Atlas size: {recommended.width}m × {recommended.length}m</span>
                    <span className="mt-3 block text-sm font-semibold text-[#0043f3]">View price guide <span aria-hidden="true">→</span></span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="mt-9 max-w-3xl border-t border-slate-200 pt-6">
          <h2 className="text-xl font-bold tracking-tight">What affects the final warehouse cost?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Span, length, eave height, steel finish and the areas you sheet determine the Atlas supply price. Confirm whether roof sheeting, side walls, gable ends and openings are included when comparing quotes. Foundations, slab, delivery, unloading and installation are reviewed separately.
          </p>
          <Link href="/contact" className="mt-4 inline-flex text-sm font-semibold text-[#0043f3] underline-offset-4 hover:underline">Discuss a custom warehouse</Link>
        </section>
      </div>
    </main>
  )
}
