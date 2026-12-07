import Image from "next/image"
import Link from "next/link"

export default function CflcRegionPage({
  city,
  province,
  heroLabel,
  intro,
  marketFocus,
  localZones,
  industries,
  relatedCityLinks,
}) {
  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,_#fff8f6,_#ffffff_24%,_#edf3f7)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="rounded-[2.25rem] border border-slate-200 bg-white/90 px-6 py-10 shadow-sm backdrop-blur sm:px-8 lg:px-10">
          <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div className="max-w-4xl">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#da1a33]">
                Atlas Lip Channel Warehouses {city}
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                Atlas lip channel warehouses in {city}
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg">
                {intro}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/warehouse-builder?productType=Atlas%20Warehouse"
                  className="rounded-full bg-[#da1a33] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#bf172d]"
                >
                  Build my Atlas warehouse
                </Link>
                <Link
                  href="/tools/estimator"
                  className="rounded-full border border-slate-900 px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-900 hover:text-white"
                >
                  Estimate an Atlas warehouse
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
                alt={`${city} Atlas lip channel warehouse`}
                fill
                priority
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#da1a33]">
              Local Market Focus
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">
              Why Atlas warehousing fits projects in {city}
            </h2>
            <p className="mt-5 text-sm leading-7 text-slate-600">{marketFocus}</p>
            <div className="mt-5 space-y-3">
              {[
                `Province: ${province}`,
                `Typical demand areas: ${localZones.join(", ")}`,
                `Common project sectors: ${industries.join(", ")}`,
              ].map((item) => (
                <div key={item} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-sm leading-6 text-slate-700">{item}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#da1a33]">
              What Buyers Usually Need
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">
              Common Atlas warehouse priorities in {city}
            </h2>
            <div className="mt-5 space-y-3">
              {[
                `A practical Atlas lip channel warehouse option for ${city} projects that need a clear structural starting point.`,
                "A quicker way to compare the warehouse direction before moving into a detailed quotation.",
                "A useful option when Atlas lip channel is already part of the project conversation.",
                "A strong next step into the Smart Steel estimator or builder for regional enquiries.",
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
            How To Start
          </p>
          <h2 className="mt-3 text-3xl font-semibold">
            Move from a regional search into a proper warehouse enquiry
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              {
                title: "Choose the system",
                description: `Start with Atlas if that lip channel warehouse system already suits your ${city} project best.`,
              },
              {
                title: "Set the essentials",
                description: "Use the builder or estimator to define span, length, wall height, finish, and overall direction.",
              },
              {
                title: "Refine the quotation",
                description: `Smart Steel reviews the ${city} project context, delivery realities, and the next practical step.`,
              },
            ].map((item) => (
              <div key={item.title} className="rounded-[1.75rem] border border-white/10 bg-white/5 p-5">
                <p className="text-lg font-semibold text-white">{item.title}</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8 grid gap-6 xl:grid-cols-[1fr_320px]">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#da1a33]">
              Common Questions
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">
              FAQs about Atlas warehouses in {city}
            </h2>
            <div className="mt-5 space-y-3">
              {[
                {
                  question: `Can Smart Steel support Atlas warehouse enquiries in ${city}?`,
                  answer: `Yes. This page helps buyers in ${city} start the Atlas lip channel warehouse conversation more clearly before moving into a more detailed quotation.`,
                },
                {
                  question: `Is this a fixed price for ${city}?`,
                  answer: `No. It is a region-focused product page that helps you start the right warehouse enquiry. Final pricing still depends on project detail, delivery, access, and scope.`,
                },
                {
                  question: `Should I use the builder or estimator for a ${city} project?`,
                  answer: `Use the builder if you want a more visual workflow. Use the estimator if you want a faster budget starting point first.`,
                },
              ].map((faq) => (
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
              <Link
                href="/products/cflc-diy-warehouse-kits"
                className="block rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 transition hover:border-slate-300 hover:bg-white"
              >
                <p className="text-sm font-semibold text-slate-900">Atlas warehouses</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Explore the main Atlas warehouse page before you continue into pricing or design.
                </p>
              </Link>
              <Link
                href="/cflc-warehouse-cost"
                className="block rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 transition hover:border-slate-300 hover:bg-white"
              >
                <p className="text-sm font-semibold text-slate-900">Atlas warehouse cost</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  See the Atlas cost guide for a cleaner budget-focused entry point.
                </p>
              </Link>
              {relatedCityLinks.map((item) => (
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
