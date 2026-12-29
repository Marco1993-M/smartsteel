import { PriceSelection, PriceSelector, PriceBreakdown, SelectedBuildLink } from "./PriceSelector"
import Image from "next/image"
import Link from "../../../components/BuilderEntryLink"
import { formatWarehouseCurrency as rand, getWarehouseCostPageConfig } from "../warehouseCostData"

const path = "/warehouse-cost/2027"
const origin = "https://www.smartsteel.co.za"
const title = "2027 Steel Warehouse Prices per m² South Africa | Smart Steel"
const description = "Compare South African steel warehouse kit prices per m² for 160–480 m² buildings. Calculate your kit cost and see what to budget for a complete build in 2027."

export const metadata = {
  title: { absolute: title }, description,
  alternates: { canonical: path },
  openGraph: { title, description, url: origin + path, images: ["/atlas/Atlas-W08.png"] },
  twitter: { card: "summary_large_image", title, description, images: ["/atlas/Atlas-W08.png"] },
}

const guides = ["20x8", "20x10", "20x12", "40x8", "40x10", "40x12"].map(getWarehouseCostPageConfig)
function rateRange(scope) {
  const rates = guides.map(({ atlasOptions: [kit] }) => kit.prices.ZAM[scope].total / kit.area)
  return `${rand(Math.min(...rates))}–${rand(Math.max(...rates))}`
}
const small = guides[0].atlasOptions[0]
const example = guides[1].atlasOptions[0]
const scopeNames = { structure_only: "Frame", roof_only: "Frame + roof", fully_enclosed: "Frame + roof + sides" }
const breadcrumbs = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [["Home", ""], ["Warehouse costs", "/warehouse-cost"], ["2027 pricing", path]]
    .map(([name, url], index) => ({ "@type": "ListItem", position: index + 1, name, item: origin + url })),
}

function configure(price, placement) {
  return price.url + "&source=warehouse-cost&sourcePage=2027&sourcePlacement=" + placement
}

export default function WarehouseBudgetGuide() {
  return (
    <main className="bg-white pb-16 text-[#001d2e]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
      <PriceSelection>
      <header className="bg-white px-5 pb-8 pt-24 sm:px-8 sm:pb-12 sm:pt-28 lg:pb-16 lg:pt-30">
        <div className="mx-auto grid max-w-7xl gap-5 sm:gap-7 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:gap-16">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0043f3]">South Africa · 2027 cost guide</p>
            <h1 className="mt-2 text-balance text-[30px] font-bold leading-[1.06] tracking-[-0.04em] sm:mt-3 sm:text-5xl xl:text-[56px]">Steel warehouse prices per m²</h1>
            <p className="mt-3 max-w-lg text-sm leading-[22px] text-[#526a78] sm:mt-4 sm:text-base sm:leading-7">For the six warehouse sizes below, an Atlas steel frame with roof sheeting costs {rateRange("roof_only")} per m² in South Africa. This covers supply only and excludes VAT.</p>
            <figure className="relative mt-4 h-32 overflow-hidden rounded-2xl bg-[#edf4f8] sm:mt-6 sm:h-52 lg:h-56">
              <Image src="/atlas/Atlas-W08.png" alt="Bolted roof ridge of a Smart Steel Atlas W08 warehouse frame" fill priority sizes="(min-width:1280px) 680px, (min-width:1024px) 50vw, 100vw" className="object-cover object-[50%_35%]" />
              <figcaption className="absolute bottom-2 left-2 rounded-lg bg-white/95 px-3 py-1.5 text-[11px] font-semibold sm:bottom-3 sm:left-3">Atlas W08 · Roof frame detail</figcaption>
            </figure>
            <a href="#prices" className="mt-5 hidden font-semibold text-[#0043f3] hover:underline lg:inline-block">Compare prices for six sizes ↓</a>
          </div>
          <div className="rounded-3xl border border-[#dce6ed] bg-white p-5 shadow-[0_20px_60px_-35px_rgba(0,29,46,0.3)] sm:p-7">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Warehouse cost calculator</h2>
            <PriceSelector scopeNames={scopeNames} />
            <p className="mt-4 text-center text-xs leading-5 text-[#526a78]">Use current prices to plan for 2027. Allow separately for delivery, foundations, the floor slab and erection. Prices may change.</p>
          </div>
          <a href="#prices" className="text-center text-sm font-semibold text-[#0043f3] lg:hidden">Compare prices for six sizes ↓</a>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <section id="prices" className="scroll-mt-28 py-12">
          <h2 className="text-3xl font-bold">Warehouse kit costs at a glance</h2>
          <p className="mt-3 leading-7 text-[#42596b]">Current supply prices for six Atlas warehouses from 160 to 480 m², excluding VAT.</p>
          <dl className="my-6 grid gap-4 border-y border-[#bfd3df] py-5 md:grid-cols-3">
            {Object.entries(scopeNames).map(([key, label]) => (
              <div key={key} className="flex flex-wrap items-baseline justify-between gap-1 md:block">
                <dt className="text-sm text-[#42596b]">{label}</dt>
                <dd className="text-lg font-bold tabular-nums md:text-xl">{rateRange(key)}/m²</dd>
              </div>
            ))}
          </dl>
          <h3 className="pt-4 text-2xl font-bold">Steel warehouse prices by size</h3>
          <p className="mt-3 max-w-3xl leading-7">Every kit includes a ZAM steel frame, purlins, bracing and connection hardware. Roofs and side walls use galvanised IBR sheeting. Both gable ends remain open.</p>
          <p className="mt-4 text-sm text-[#42596b]">Select a size for its cost guide or a price to open that kit in 3D. All prices exclude VAT.</p>
          <div className="mt-3 hidden grid-cols-4 bg-[#001d2e] px-4 py-4 font-semibold text-white md:grid">
            <span>Width × length</span>
            {guides[0].scopes.map(({ key }) => <span key={key}>{scopeNames[key]}</span>)}
          </div>
          {guides.map(({ slug, atlasOptions: [kit], scopes, path: guide }) => (
            <div key={slug} className="grid border-b border-[#bfd3df] px-3 py-4 even:bg-[#f2f8fb] md:grid-cols-4 md:items-center md:px-4">
              <Link href={guide} className="mb-2 hover:underline md:mb-0">
                <strong>{kit.width} m × {kit.length} m →</strong>
                <span className="block text-sm">{kit.areaLabel} · {kit.wallHeight} m eaves</span>
              </Link>
              {scopes.map(({ key }) => {
                const price = kit.prices.ZAM[key]
                return (
                  <Link key={key} href={configure(price, slug + "-" + key)}
                    aria-label={`Configure ${kit.areaLabel} ${scopeNames[key]} at ${price.label} in 3D`}
                    className="group flex items-center justify-between gap-2 py-2 md:block">
                    <span className="text-sm md:hidden">{scopeNames[key]}</span>
                    <span className="shrink-0 text-right md:block md:text-left">
                      <strong className="text-[#0043f3] group-hover:underline">{price.label} ↗</strong>
                      <span className="block text-sm text-[#42596b]">{rand(price.total / kit.area)}/m²</span>
                    </span>
                  </Link>
                )
              })}
            </div>
          ))}
        </section>
        <section className="grid gap-10 border-t border-[#bfd3df] pt-12 leading-7 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-3xl font-bold">Your kit cost breakdown</h2>
            <PriceBreakdown />
            <p>For covered parking or equipment storage, start with the frame and roof. For lockable storage, include side walls and request separate prices for gable cladding, doors and framed openings.</p>
          </div>
          <div className="space-y-4">
            <h2 className="text-3xl font-bold">From steel kit to completed warehouse</h2>
            <p>Start with the kit total. Ask for separate quotes for the work your site needs, and check what each contractor includes.</p>
            <ul className="list-disc space-y-2 pl-5 marker:text-[#0043f3]">
              <li><strong>Groundworks and concrete.</strong> Share the site slope, soil conditions and expected floor loads when pricing foundations and the slab.</li>
              <li><strong>Delivery and erection.</strong> Give the installer your location, truck access and eaves height so they can price transport, unloading and lifting equipment.</li>
              <li><strong>Fit-out and approvals.</strong> Allow for electrical work, plumbing, fire protection, professional fees and approvals where required.</li>
            </ul>
          </div>
          <div className="space-y-3 border-t border-[#bfd3df] pt-8">
            <h3 className="text-xl font-bold">What affects the cost per square metre?</h3>
            <p>A wider clear span changes the steelwork needed to support the roof. Higher eaves increase the area of wall sheeting. Compare the same height, steel finish and cladding on each quote.</p>
            <p>For example, doubling the length of an 8 m wide Atlas warehouse from 20 m to 40 m changes the frame and roof price from {rand(small.prices.ZAM.roof_only.total / small.area)}/m² to {rand(guides[3].atlasOptions[0].prices.ZAM.roof_only.total / guides[3].atlasOptions[0].area)}/m², excluding VAT.</p>
          </div>
          <div className="space-y-3 border-t border-[#bfd3df] pt-8">
            <h3 className="text-xl font-bold">Building, renting or paying for storage</h3>
            <p>When comparing warehousing costs in South Africa, check the unit first. A kit price is a once-off cost per m². Rent is usually quoted per m² per month, while managed storage may be priced per pallet per month.</p>
            <p>Compare the same period and storage capacity. For ownership, include land, construction, finance and upkeep. For a lease, include rent increases and fit-out costs. For managed storage, check handling fees.</p>
          </div>
          <div className="space-y-4 border-t border-[#bfd3df] pt-8 lg:col-span-2">
            <h2 className="text-3xl font-bold">How much does it cost to build a warehouse in South Africa?</h2>
            <p>For a 10 m × 20 m warehouse, the Atlas frame and roof cost {example.prices.ZAM.roof_only.label} excluding VAT. That works out to {rand(example.prices.ZAM.roof_only.total / example.area)}/m² for the kit alone.</p>
            <p>For a completed building, add quotes for wall cladding, doors, delivery, site preparation, foundations, the slab, erection and services. Include any professional fees and approvals, then divide the total by 200 m² to compare installed prices per square metre.</p>
            <h3 className="pt-3 text-xl font-bold">How much does it cost to build a small warehouse?</h3>
            <p>For an 8 m × 20 m warehouse (160 m²), the frame costs {small.prices.ZAM.structure_only.label}. With the roof and both side walls, the kit costs {small.prices.ZAM.fully_enclosed.label}. Both prices exclude VAT and installation. Budget separately for the gable ends and doors.</p>
            <Link className="block font-semibold text-[#0043f3] hover:underline" href="/warehouse-cost">Explore all warehouse cost guides →</Link>
          </div>
          <div className="flex flex-col items-start gap-6 border-t border-[#bfd3df] pt-10 lg:col-span-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <h2 className="text-3xl font-bold">Planning to order in 2027?</h2>
              <p className="mt-3 text-[#42596b]">Review your selected kit in 3D and request a quote. Include your site location and delivery month so we can confirm transport costs and how long your price is valid.</p>
            </div>
            <SelectedBuildLink className="shrink-0 rounded-lg bg-[#0043f3] px-5 py-3 font-bold text-white hover:bg-[#0036c4]" placement="closing">Review my kit and get a quote →</SelectedBuildLink>
          </div>
        </section>
      </div>
      </PriceSelection>
    </main>
  )
}
