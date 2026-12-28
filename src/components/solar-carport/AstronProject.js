import Image from "next/image"
import Link from "next/link"

export const astron = {
  title: "Solar carports for Astron in Colesberg",
  system: "Atlas",
  application: "Solar carport",
  location: "Colesberg, Northern Cape",
  stage: "Steelwork and roofing",
  description: "The Atlas steel canopy shelters vehicles at Astron in Colesberg. The site photos show the covered parking bays, the roof framing from below and the bolted connection between a column and a roof beam.",
  cover: "/projects/astron-colesberg/1.webp",
  gallery: [1, 2, 3].map(n => `/projects/astron-colesberg/${n}.webp`),
  captions: [
    "Vehicles parked beneath the Atlas carports at Astron in Colesberg",
    "Steel beams and roof sheeting seen from below the Astron carport",
    "Bolted beam connection and diagonal brace on an Atlas carport column",
  ],
}

export default function AstronProject() {
  return (
    <article className="mx-auto max-w-6xl pb-12 text-[#071d2b]">
      <Link href="/recent#astron-colesberg" className="group grid items-center gap-5 rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 lg:grid-cols-2 lg:gap-9">
        <div className="grid grid-cols-3 gap-2">
          {astron.gallery.map((src,i) => (
            <div key={src} className="relative aspect-[4/3] overflow-hidden rounded-xl">
              <Image src={src} alt={astron.captions[i]} fill sizes="(min-width:1024px) 180px, 30vw" className="object-cover" />
            </div>
          ))}
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-600">{astron.location}</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">Atlas solar carports for Astron</h2>
          <span className="mt-3 inline-block text-sm font-semibold text-[#0043f3] group-hover:underline">View all 3 project photos →</span>
        </div>
      </Link>
    </article>
  )
}
