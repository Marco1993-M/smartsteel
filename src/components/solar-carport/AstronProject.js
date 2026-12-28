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

export const solarProjects = [
  {
    title: "Solar carports at Centurion Golf Club",
    location: "Centurion, Gauteng",
    gallery: [1, 2, 3].map(n => `/solar_car_port_${n}.jpg`),
    captions: ["Completed commercial solar carports at Centurion Golf Club", "Steel columns and covered parking bays", "Atlas structure supporting the solar array"],
    summary: "At Centurion Golf Club, more than 300 solar panels sit above the parking bays. The steel structure provides shade while keeping the bays accessible to visitors.",
    highlights: ["Covered parking", "The canopy shades visitors’ vehicles throughout the day.", "Solar array", "The steel frame supports more than 300 panels."],
    details: ["Customer parking at Centurion Golf Club", "More than 300 solar panels above the bays", "Steel columns positioned for vehicle access"],
  },
  {
    ...astron,
    summary: "In Colesberg, the Atlas canopy shelters vehicles at Astron. From below, you can see how the steel beams span the bays and connect to the columns.",
    highlights: ["Covered bays", "The roof extends across the parking area.", "Steel connections", "Bolted joints connect the beams and braces to the columns."],
    details: ["Covered parking at Astron in Colesberg", "Steel framing beneath the roof sheeting", "Bolted beam connections and diagonal bracing"],
    href: "/recent#astron-colesberg",
  },
]
