import { PriceSelection, PriceSelector, PriceBreakdown, SelectedBuildLink } from "./PriceSelector"
import Image from "next/image"
import Link from "../../../components/BuilderEntryLink"
import { formatWarehouseCurrency as rand, getWarehouseCostPageConfig } from "../warehouseCostData"

const path = "/warehouse-cost/2027"
const origin = "https://www.smartsteel.co.za"
const title = "2027 Steel Warehouse Prices per m² South Africa | Smart Steel"
const description = "Plan a 2027 warehouse budget with current South African steel kit prices by size. Compare frame, roof and wall costs and configure a quote in 3D."

export const metadata = {
  title, description,
  alternates: { canonical: path },
  openGraph: { title, description, url: origin + path, images: ["/atlas/Atlas-W08.png"] },
  twitter: { card: "summary_large_image", title, description, images: ["/atlas/Atlas-W08.png"] },
}

const guides = ["20x8", "20x10", "20x12", "40x8", "40x10", "40x12"].map(getWarehouseCostPageConfig)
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
    <main className="bg-white pb-16 pt-24 text-[#001d2e]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
      <PriceSelection>
      <header className="relative isolate border-b border-[#bfd3df]">
        <div className="mx-auto max-w-7xl px-5 pt-7 sm:px-8 lg:py-9">
          <div className="max-w-xl lg:w-[48%]">
            <Image src="/atlas/atlas-logo-horizontal-dark.png" alt="Atlas System developed by Smart Steel" width={210} height={64} className="h-10 w-auto" />
            <h1 className="mt-5 text-balance text-4xl font-bold leading-[1.08] sm:text-5xl xl:text-5xl">2027 steel warehouse prices per m² in South&nbsp;Africa</h1>
            <p className="mt-3 leading-6 text-[#42596b]">Atlas is Smart Steel’s modular, bolt-together warehouse system. Choose your span, length and sheeting to see the supply price.</p>
            <PriceSelector scopeNames={scopeNames} />
            <p className="mt-4 max-w-lg text-sm leading-6 text-[#42596b]">Current supply-only estimate, not a fixed 2027 rate. Allow separately for delivery, foundations, slab and erection.</p>
          </div>
        </div>
        <figure className="relative mt-5 aspect-[4/3] lg:absolute lg:inset-y-0 lg:right-0 lg:-z-10 lg:mt-0 lg:aspect-auto lg:w-[57%]">
          <Image src="/atlas/Atlas-W08.png" alt="Bolted roof ridge of a Smart Steel Atlas W08 warehouse frame" fill priority sizes="(min-width:1024px) 57vw, 100vw" className="object-cover object-[45%_center] lg:[mask-image:linear-gradient(to_right,transparent,black_35%)]" />
          <figcaption className="absolute bottom-4 right-5 bg-white px-3 py-2 text-xs font-bold">Atlas W08 · Roof frame detail</figcaption>
        </figure>
      </header>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <section className="border-b border-[#bfd3df] py-9">
          <h2 className="text-2xl font-bold">Why choose an Atlas steel warehouse?</h2>
          <div className="mt-5 grid gap-6 md:grid-cols-3">
            {[
              ["Frame hardware included", "The frame price includes purlins, bracing and connection hardware. Look for these items when comparing quotes."],
              ["Bolted connections", "Atlas frame members bolt together. Ask your installer how that affects on-site welding, labour and equipment costs for your project."],
              ["Space that fits your site", "Compare lengths in 4 m bays before committing. An extra bay can give you room for a loading aisle without paying for a wider span."],
            ].map(([heading, body]) => (
              <div key={heading} className="border-l-2 border-[#0043f3] pl-4">
                <h3 className="font-bold">{heading}</h3>
                <p className="mt-1 leading-6 text-[#42596b]">{body}</p>
              </div>
            ))}
          </div>
        </section>
        <section id="prices" className="scroll-mt-28 py-12">
          <Link href="/warehouse-cost" className="mb-3 inline-block font-semibold text-[#0043f3] hover:underline">All warehouse cost guides →</Link>
          <h2 className="text-3xl font-bold">Steel warehouse kit prices by size</h2>
          <p className="mt-3 max-w-3xl leading-7">Each price includes the ZAM steel frame. Sheeted options use galvanised IBR. Side walls cover the long sides only, leaving both gable ends open. Select a price to customise that kit in 3D.</p>
          <p className="mt-5 font-semibold">Supply only · Excluding VAT</p>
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
          <h2 className="text-3xl font-bold">What does it cost to add sheeting?</h2>
          <PriceBreakdown />
          <p>For equipment cover, compare the roofed option first. For secure storage, ask for gable cladding, doors and openings to be priced before treating the building as enclosed.</p>
          </div>
          <div className="space-y-4">
          <h2 className="text-3xl font-bold">How much should I budget for a completed warehouse?</h2>
          <p>Start with the kit total, then get site-specific prices for transport and unloading, earthworks, foundations, the floor slab, erection and any services. Add these costs before dividing by the floor area. Compare quotes on the same VAT basis.</p>
          <p>Use the actual building footprint. For example, a 25 m × 8 m target is 200 m², but standard Atlas lengths use 4 m bays. A 24 m building gives you 192 m² and a 28 m building gives you 224 m².</p>
          <Link className="block font-bold text-[#0043f3] hover:underline" href="/warehouse-cost/25x8">Compare the two 8 m wide options →</Link>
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
