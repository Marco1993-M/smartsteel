import Image from "next/image"
import Link from "next/link"
import BuilderEntryLink from "../../../components/BuilderEntryLink"

const PAGE_PATH = "/news/self-build-steel-warehouse-kits-south-africa"
const SITE_URL = "https://www.smartsteel.co.za"
const SHARE_IMAGE = "/warehouse.jpg"

export const metadata = {
  title: "Self-Build Steel Warehouse Kits in South Africa | Smart Steel",
  description:
    "Learn what it takes to plan a self-build steel warehouse kit in South Africa, from site prep and foundations to assembly, pricing, and common mistakes to avoid.",
  keywords: [
    "self-build warehouse",
    "steel warehouse kits south africa",
    "DIY steel warehouse kits",
    "build your own steel shed",
    "warehouse kits",
    "steel shed kits south africa",
  ],
  alternates: {
    canonical: PAGE_PATH,
  },
  openGraph: {
    title: "Self-Build Steel Warehouse Kits in South Africa | Smart Steel",
    description:
      "A practical guide to self-build steel warehouse kits in South Africa, including planning, foundations, assembly, and pricing logic.",
    url: `${SITE_URL}${PAGE_PATH}`,
    siteName: "Smart Steel",
    locale: "en_ZA",
    type: "article",
    images: [
      {
        url: SHARE_IMAGE,
        alt: "Self-build steel warehouse kit guide",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Self-Build Steel Warehouse Kits in South Africa | Smart Steel",
    description:
      "A practical guide to self-build steel warehouse kits in South Africa, including planning, foundations, assembly, and pricing logic.",
    images: [SHARE_IMAGE],
  },
}

const planningSteps = [
  {
    title: "Choose a standard warehouse size",
    body: "Start with the clear space you need for storage, machinery or work. Check the span, eave height and access openings against the intended use. Atlas widths are standard, and the length extends in 4-metre bays. If the site needs an unusual roof or layout, send us a custom project brief.",
  },
  {
    title: "Check what the kit includes",
    body: "An Atlas kit includes the main steel frame, purlins or hats, bracing, fasteners, and drawings or an installation guide. Confirm the sheeting, flashings and openings shown on your quote. The online guide is supply only. Allow separately for transport, foundations, lifting equipment and assembly labour.",
  },
  {
    title: "Confirm foundations and delivery access",
    body: "Share your site location and access constraints before ordering. Confirm the project-specific foundation and anchor requirements from the reviewed drawings before preparing the slab or footings. Check where the delivery vehicle can unload and where components can be stored safely.",
  },
  {
    title: "Plan assembly with your installer",
    body: "Give your installer the project drawings and installation guide before the kit arrives. Agree who will check the delivered components, coordinate lifting and complete assembly. Confirm the installation scope and responsibilities before fixing a build date.",
  },
]

export default function SelfBuildSteelWarehouseKitsPage() {
  return (
    <main className="bg-white px-4 pb-14 pt-28 text-[#001d2e] sm:px-6 sm:pt-32 lg:px-8">
      <article className="mx-auto max-w-6xl">
        <header className="grid items-center gap-6 lg:grid-cols-[1fr_0.8fr] lg:gap-12">
          <div>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Self-build steel warehouse kits in South Africa</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Planning to arrange your own build? Here’s what to check before ordering a bolted Atlas warehouse kit for a workshop, farm or storage building.
            </p>
            <BuilderEntryLink href="/warehouse-builder" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#0043f3] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0036c4]">
              Build and price my warehouse <span aria-hidden="true" className="ml-2">→</span>
            </BuilderEntryLink>
          </div>
          <div className="relative hidden aspect-[2/1] overflow-hidden rounded-3xl sm:block">
            <Image src="/atlas_warehouse_email.webp" alt="Bolted steel frame and ridge connection on an Atlas warehouse" fill sizes="(min-width:1024px) 520px, 100vw" className="object-cover" />
          </div>
        </header>
        <div className="mt-8 max-w-3xl divide-y divide-slate-200 border-y border-slate-200">
          {planningSteps.map(({ title, body }) => (
            <section key={title} className="py-5">
              <h2 className="text-xl font-bold tracking-tight">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">{body}</p>
            </section>
          ))}
        </div>
        <nav aria-label="Warehouse kit next steps" className="mt-5 flex flex-wrap gap-5 text-sm font-semibold text-[#0043f3]">
          <Link href="/products/cflc-diy-warehouse-kits" className="underline-offset-4 hover:underline">Browse Atlas kits</Link>
          <Link href="/warehouse-cost" className="underline-offset-4 hover:underline">Compare warehouse price guides</Link>
          <Link href="/contact" className="underline-offset-4 hover:underline">Discuss a custom warehouse</Link>
        </nav>
      </article>
    </main>
  )
}
