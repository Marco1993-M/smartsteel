import Image from "next/image"
import Link from "next/link"
import BuilderEntryLink from "../../components/BuilderEntryLink"

export const metadata = {
  title: "Steel Warehouses South Africa | Atlas Kits & Custom Projects",
  description:
    "Price a standard Atlas steel warehouse kit in the 3D builder or request a custom warehouse quote from Smart Steel in South Africa.",
  alternates: {
    canonical: "/warehouses",
  },
  openGraph: {
    title: "Steel Warehouses South Africa | Smart Steel",
    description:
      "Choose a standard Atlas warehouse with live 3D pricing or discuss a custom steel warehouse project with Smart Steel.",
    url: "https://www.smartsteel.co.za/warehouses",
    siteName: "Smart Steel",
    locale: "en_ZA",
    type: "website",
  },
}

const questions = [
  {
    question: "How much does a steel warehouse cost in South Africa?",
    answer:
      "The cost depends on the span, length, eave height, steel finish and sheeting. Use the Atlas 3D builder for a live supply-only guide price excluding VAT. For a custom warehouse, send your dimensions and site location so we can review the scope.",
  },
  {
    question: "What sizes are available for Atlas warehouse kits?",
    answer:
      "Atlas offers standard widths of 6, 8, 10, 12 and 15 metres. Choose a width first, then configure the length, eave height and sheeting in the builder.",
  },
  {
    question: "What is included in a standard steel warehouse kit?",
    answer:
      "A standard Atlas kit includes the main steel frame, bracing, purlins or hats, fasteners, and drawings or an installation guide. Sheeting and flashings depend on the scope you select and are confirmed in the quote.",
  },
  {
    question: "Are delivery, installation and foundations included?",
    answer:
      "The online guide is for supply only. Tell us if you need delivery or installation so those services can be reviewed separately. Foundations and concrete floors are outside the standard kit scope.",
  },
  {
    question: "Can I use an Atlas warehouse for a farm or workshop?",
    answer:
      "Atlas warehouses can be configured for uses such as farm equipment storage, workshops and general commercial storage. Choose the sheeting you need in the builder and tell us how you plan to use the building when you request a quote.",
  },
  {
    question: "How do I request a custom warehouse quote?",
    answer:
      "Contact us with your approximate width, length and height, the project location and what the building will be used for. Mention any unusual roof shape, openings, access restrictions or drawings you already have.",
  },
]

export default function WarehousesHubPage() {
  return (
    <main className="bg-white px-4 pb-14 pt-28 text-[#001d2e] sm:px-6 sm:pt-32 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="grid items-center gap-6 lg:grid-cols-[1fr_0.8fr] lg:gap-12">
          <div>
            <h1 className="max-w-xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Steel warehouses in South Africa
            </h1>
            <p className="mt-4 max-w-lg text-base leading-7 text-slate-600 sm:text-lg">
              Planning a warehouse for storage, a workshop or a farm? Get a live price for a standard Atlas steel kit, or talk to us about a custom build.
            </p>
          </div>
          <div className="relative hidden aspect-[2/1] overflow-hidden rounded-3xl sm:block">
            <Image
              src="/atlas_warehouse_email.webp"
              alt="Bolted steel frame and ridge connection on an Atlas warehouse"
              fill
              priority
              sizes="(min-width:1024px) 520px, 100vw"
              className="object-cover"
            />
          </div>
        </header>

        <section aria-label="Warehouse options" className="mt-7 grid gap-4 sm:gap-5 lg:grid-cols-2">
          <article className="flex flex-col items-start rounded-3xl border border-[#c6d7fa] bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-2xl font-bold tracking-tight">Standard Atlas warehouse</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-600 sm:text-base">
              Start with a standard Atlas span, then choose the length, eave height and sheeting. See your steel warehouse in 3D and get a live supply-only guide price excluding VAT.
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-5">
              <BuilderEntryLink href="/warehouse-builder" className="inline-flex min-h-11 items-center rounded-xl bg-[#0043f3] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0036c4]">
                Build and price my warehouse <span aria-hidden="true" className="ml-2">→</span>
              </BuilderEntryLink>
              <Link href="/products/cflc-diy-warehouse-kits" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#0043f3] underline-offset-4 hover:underline">
                Browse Atlas kits
              </Link>
            </div>
          </article>

          <article className="flex flex-col items-start rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-2xl font-bold tracking-tight">Custom warehouse project</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-600 sm:text-base">
              For a non-standard span, a different roof or a building shaped around your site, send us your approximate dimensions, location and intended use. We’ll review the brief with you.
            </p>
            <div className="mt-auto pt-5">
              <Link href="/contact" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-[#001d2e] transition hover:border-[#0043f3] hover:text-[#0043f3]">
                Discuss my custom warehouse <span aria-hidden="true" className="ml-2">→</span>
              </Link>
            </div>
          </article>
        </section>

        <section aria-labelledby="warehouse-faq" className="mt-10 border-t border-slate-200 pt-7">
          <h2 id="warehouse-faq" className="text-xl font-bold tracking-tight">Steel warehouse FAQs</h2>
          <div className="mt-2 max-w-3xl divide-y divide-slate-200">
            {questions.map(({ question, answer }) => (
              <div key={question} className="py-4">
                <h3 className="text-base font-semibold text-[#001d2e]">{question}</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">{answer}</p>
              </div>
            ))}
          </div>
          <nav aria-label="Warehouse planning guides" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#0043f3]">
            <Link className="underline-offset-4 hover:underline" href="/warehouse-cost">Warehouse pricing guide</Link>
            <Link className="underline-offset-4 hover:underline" href="/news/self-build-steel-warehouse-kits-south-africa">Self-build warehouse guide</Link>
            <Link className="underline-offset-4 hover:underline" href="/warehouse-regions">Warehouse service regions</Link>
          </nav>
        </section>
      </div>
    </main>
  )
}
