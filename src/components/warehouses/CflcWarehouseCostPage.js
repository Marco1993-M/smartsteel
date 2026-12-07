import Image from "next/image"
import Link from "next/link"

const COST_BANDS = [
  {
    title: "Structure direction only",
    price: "From concept stage",
    summary:
      "Useful when you want to understand the likely structural direction and compare the system before finalising the full project brief.",
  },
  {
    title: "Indicative shell budget",
    price: "Use estimator or builder",
    summary:
      "Best when you want a faster budget starting point before Smart Steel prepares a more detailed quotation.",
  },
  {
    title: "Project-specific quotation",
    price: "Refined after review",
    summary:
      "Best when delivery, access, foundations, openings, and project detail need to be confirmed properly.",
  },
]

const FACTORS = [
  "Warehouse span, length, and wall height",
  "Steel finish choice",
  "Gable direction and overall shell strategy",
  "Delivery location and site access",
  "Openings, project notes, and final scope direction",
]

const FAQS = [
  {
    question: "How do I get an Atlas warehouse price online?",
    answer:
      "The fastest way is to use the Smart Steel estimator or warehouse builder, choose the Atlas lip channel warehouse system, and send the enquiry through with your project details.",
  },
  {
    question: "Does this page show a final fixed price?",
    answer:
      "No. It is a client-facing guide to help you understand how Atlas warehouse pricing is shaped and where to start the enquiry process.",
  },
  {
    question: "What affects the final Atlas warehouse quote most?",
    answer:
      "Span, length, wall height, steel finish, gable direction, delivery location, site access, and how complete the final project scope needs to be.",
  },
  {
    question: "Should I use the builder or the estimator first?",
    answer:
      "Use the builder if you want a more visual design flow. Use the estimator if you want a quicker budget starting point.",
  },
]

export default function CflcWarehouseCostPage() {
  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,_#fff8f6,_#ffffff_24%,_#edf3f7)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="rounded-[2.25rem] border border-slate-200 bg-white/90 px-6 py-10 shadow-sm backdrop-blur sm:px-8 lg:px-10">
          <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div className="max-w-4xl">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#da1a33]">
                Atlas Lip Channel Warehouse Cost
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                Atlas lip channel warehouse cost in South Africa
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg">
                Use this page to understand the main factors that shape Atlas warehouse pricing. It is a
                strong starting point if you want to compare Smart Steel&apos;s cold formed lip channel warehouse system,
                understand what affects budget, and then continue into the estimator or builder.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/tools/estimator"
                  className="rounded-full bg-[#da1a33] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#bf172d]"
                >
                  Estimate an Atlas warehouse
                </Link>
                <Link
                  href="/warehouse-builder?productType=Atlas%20Warehouse"
                  className="rounded-full border border-slate-900 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-900 hover:text-white"
                >
                  Build my Atlas warehouse
                </Link>
                <Link
                  href="/products/cflc-diy-warehouse-kits"
                  className="rounded-full border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                >
                  Explore Atlas warehouses
                </Link>
              </div>
            </div>

            <div className="relative min-h-[320px] overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-50 shadow-sm">
              <Image
                src="/CFLC.webp"
                alt="Atlas lip channel warehouse"
                fill
                priority
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-6 md:grid-cols-3">
          {COST_BANDS.map((band) => (
            <div key={band.title} className="rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-sm font-semibold text-slate-900">{band.title}</p>
              <p className="mt-3 text-2xl font-semibold text-[#da1a33]">{band.price}</p>
              <p className="mt-3 text-sm leading-6 text-slate-600">{band.summary}</p>
            </div>
          ))}
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#da1a33]">
              What Changes The Budget
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">
              The main things that shape an Atlas warehouse cost
            </h2>
            <div className="mt-5 space-y-3">
              {FACTORS.map((factor) => (
                <div key={factor} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-sm leading-6 text-slate-700">{factor}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#da1a33]">
              Best Use Of This Page
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">
              When this guide is most useful
            </h2>
            <div className="mt-5 space-y-3">
              {[
                "You already know the project may suit an Atlas lip channel warehouse.",
                "You want to understand the main budget drivers before you contact Smart Steel.",
                "You want a simpler starting point before using the builder or estimator.",
                "You want a cleaner first step before moving into a more detailed warehouse enquiry.",
              ].map((item) => (
                <div key={item} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-sm leading-6 text-slate-700">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-[2rem] border border-slate-200 bg-slate-950 px-6 py-8 text-white shadow-sm sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-300">
            Best Next Step
          </p>
          <h2 className="mt-3 text-3xl font-semibold">
            Move from cost curiosity into a proper project conversation
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
            Smart Steel gives you three strong ways to continue: explore the Atlas warehouse page, use the
            estimator for a quick budget check, or use the builder if you want to shape the warehouse visually first.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/products/cflc-diy-warehouse-kits"
              className="rounded-full bg-[#da1a33] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#bf172d]"
            >
              Explore Atlas warehouses
            </Link>
            <Link
              href="/tools/estimator"
              className="rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white hover:text-slate-950"
            >
              Use the estimator
            </Link>
            <Link
              href="/warehouse-builder?productType=Atlas%20Warehouse"
              className="rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white hover:text-slate-950"
            >
              Use the builder
            </Link>
          </div>
        </section>

        <section className="mt-8 grid gap-6 xl:grid-cols-[1fr_320px]">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#da1a33]">
              Common Questions
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">
              FAQs about Atlas warehouse cost
            </h2>
            <div className="mt-5 space-y-3">
              {FAQS.map((faq) => (
                <details key={faq.question} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-900">
                    {faq.question}
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>

          <aside className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#da1a33]">
              Related Pages
            </p>
            <div className="mt-5 space-y-3">
              {[
                {
                  href: "/products/cflc-diy-warehouse-kits",
                  title: "Atlas warehouses",
                  description: "Explore the main Atlas warehouse page for Smart Steel's cold formed lip channel system.",
                },
                {
                  href: "/warehouses/lsf-vs-cflc",
                  title: "LSF vs Atlas",
                  description: "Compare the two warehouse systems side by side before choosing the best fit.",
                },
                {
                  href: "/warehouse-regions",
                  title: "Warehouse regions",
                  description: "Use the warehouse regions page if you want to compare delivery areas and regional project context across South Africa.",
                },
                {
                  href: "/warehouse-cost",
                  title: "Warehouse pricing",
                  description: "See the wider warehouse pricing guidance if you want another budget reference before you enquire.",
                },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 transition hover:border-slate-300 hover:bg-white"
                >
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                </Link>
              ))}
            </div>
          </aside>
        </section>
      </div>
    </main>
  )
}
