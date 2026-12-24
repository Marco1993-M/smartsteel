export const choices = {
  use: ["Permanent residence", "Holiday home", "Rental home", "Guest cottage"],
  work: ["New build", "Renovation", "Extension"],
  storeys: ["Single storey", "Two storeys", "Split level"],
  site: ["Still looking", "Site secured"],
  land: ["Level", "Gently sloping", "Steep"],
  style: [
    "Contemporary barn",
    "Modern farmhouse",
    "Minimalist",
    "Scandinavian",
    "Industrial",
    "Contemporary coastal",
    "Bushveld retreat",
    "Pavilion style",
  ],
  extras: [
    "Artist’s atelier",
    "Workshop",
    "Scullery",
    "Pantry",
    "Laundry",
    "Guest suite",
    "Covered patio",
    "Braai area",
  ],
  qualities: [
    "Open plan",
    "Double volume",
    "Indoor-outdoor living",
    "Courtyard",
    "Exposed structure",
    "Compact footprint",
  ],
  priorities: [
    "Natural light",
    "Privacy",
    "Accessibility",
    "Low maintenance",
    "Energy independence",
    "Future expansion",
    "Construction efficiency",
  ],
  finishes: [
    "Timber",
    "Standing seam",
    "Dark aluminium",
    "Natural stone",
    "Face brick",
    "Exposed concrete",
    "Fibre cement",
    "White cladding",
    "Light steel framing",
  ],
}

const styles = [
  "A simple pitched roof gives the house its barn silhouette. We would carry that roofline through to the interior so you can read the shape of the building from inside.",
  "The design draws on the simple forms and generous proportions of a traditional farmhouse, with a restrained approach to detailing.",
  "We would keep the plan simple and align doorways, windows and built-in furniture to give each room a quiet backdrop.",
  "Pale surfaces and warm wood tones could bring reflected daylight into the deeper parts of the house.",
  "Visible connections and a clear rhythm of structural bays would give the interior its industrial character.",
  "A sheltered terrace could extend the living space outdoors while offering protection from coastal winds.",
  "We would keep the roofline low among the trees and frame individual views into the bush from each room.",
  "Separate pavilions could give the living and sleeping spaces their own outlooks, linked by a sheltered walkway.",
]
const influences = {
  "Contemporary barn":
    "The influence of barn architecture comes through in the clarity of the roofline and the scale of the main living spaces.",
  "Modern farmhouse":
    "A modern farmhouse influence brings a more informal, lived-in quality to the shared spaces.",
  Minimalist:
    "A minimalist influence keeps the detailing quiet, allowing changes in light and proportion to define each space.",
  Scandinavian:
    "Scandinavian influences bring warmth to the interiors through natural textures, soft daylight and simple detailing.",
  Industrial: "An industrial influence draws attention to the way materials meet and the rhythm of the structure.",
  "Contemporary coastal":
    "A coastal influence favours an airy interior with gentle contrasts in colour and texture.",
  "Bushveld retreat":
    "The intimacy of a bushveld retreat informs how the rooms frame views and offer a sense of shelter.",
  "Pavilion style":
    "Pavilion architecture informs the transitions between shared spaces and quieter areas of the home.",
}

function architecturalDirection({ style, influence }) {
  const primary = styles[choices.style.indexOf(style)]
  if (!primary || style === influence || !choices.style.includes(influence)) return primary
  const form =
    style === "Contemporary barn"
      ? "The design takes its cue from the simple pitched form of a contemporary barn."
      : primary
  return join(form, influences[influence])
}

const qualities = [
  "The kitchen, dining area and lounge could share one room, with the dining table linking cooking and conversation.",
  "A higher ceiling over the shared living space would give it a sense of scale while the bedrooms remain more intimate.",
  "Wide openings could bring the outdoor seating area into everyday use.",
  "A courtyard could give rooms on opposite sides of the house a shared view and a sheltered place to gather.",
  "Leaving the structure visible would reveal how the roof is supported.",
  "Short routes between rooms would keep more of the floor area available for living.",
]
const priorities = [
  "We would study how daylight moves through the rooms over the course of a day.",
  "Offset windows and carefully placed screens could keep neighbouring sightlines away from private rooms.",
  "We would allow for generous doorways and easy movement between rooms.",
  "We would favour finishes that weather well and are easy to repair.",
  "Roof orientation and space for batteries would be considered early in the design.",
  "The plan should leave a clear place for a future addition without disrupting the main living space.",
  "Repeating spans and aligning walls would help simplify construction.",
]
const join = (...parts) => parts.filter(Boolean).join(" ")
const list = (items) => new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" }).format(items)
const sentences = (key, items, copy) =>
  choices[key].map((label, i) => items?.includes(label) && copy[i]).filter(Boolean)
const noun = (n, word) =>
  Number(n) > 0
    ? (["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] || n) +
      " " +
      (Number(n) === 1 ? word : word === "study" ? "studies" : word + "s")
    : null

export function composeBrief(project) {
  const s = project.smart || {}
  const has = (key, v) => s[key]?.includes(v)
  const use = {
    "Permanent residence": "a permanent home",
    "Holiday home": "a holiday home",
    "Rental home": "a rental home",
    "Guest cottage": "a guest cottage",
  }[s.use]
  const work = { "New build": "a new build", Renovation: "a renovation", Extension: "an extension" }[s.work]
  const levels = {
    "Single storey": "on one level",
    "Two storeys": "over two storeys",
    "Split level": "across staggered levels",
  }[s.storeys]
  const area = +project.floorArea > 0 ? "approximately " + project.floorArea + " m²" : ""
  const rooms = [
    noun(s.beds, "bedroom"),
    noun(s.baths, "bathroom"),
    noun(s.living, "living area"),
    noun(s.study, "study"),
    noun(s.garage, "garage bay"),
  ].filter(Boolean)

  const atelier = has("extras", "Artist’s atelier")
  const light = has("priorities", "Natural light")
  const extra = (s.extras || []).filter((x) => x !== "Artist’s atelier").map((x) => "a " + x.toLowerCase())
  const terrain = s.land?.toLowerCase()
  const palette = (s.finishes || [])
    .filter((x) => x !== "Light steel framing")
    .map(
      (x) =>
        ({
          "Standing seam": "standing-seam metal roofing",
          "Dark aluminium": "dark aluminium window frames",
          "Fibre cement": "fibre cement cladding",
        })[x] || x.toLowerCase(),
    )
  const sites = s.site === "Still looking"
  const direction = sentences("qualities", s.qualities, qualities)
  const goals = sentences("priorities", s.priorities, priorities)
  if (atelier && light) goals.shift()
  const verb = { "New build": "build", Renovation: "renovate", Extension: "extend" }[s.work]
  const aim =
    use && verb ? "You plan to " + verb + " " + use : use || work ? "You are planning " + (use || work) : ""
  return {
    background: join(
      aim ? aim + (project.location?.trim() ? " in " + project.location.trim() : "") + "." : "",
      area || levels
        ? "The plan allows for " + (area || "accommodation") + (levels ? " " + levels : "") + "."
        : "",
    ),
    designBrief: join(
      rooms.length ? "You would like " + list(rooms) + "." : "",
      atelier
        ? light
          ? "For the atelier, soft, even daylight would make it easier to work without glare or strong shadows."
          : "A dedicated place to make art is an important part of the brief."
        : "",
      s.personal?.trim(),
    ),
    designDirection: join(architecturalDirection(s), ...direction.slice(0, 2)),
    siteResponse: join(
      sites
        ? "The search for a site is still open" +
            (terrain ? ", with a preference for " + terrain + " ground" : "") +
            "."
        : s.site
          ? "With the site secured, we can assess access, views and orientation."
          : "",
      !sites && terrain
        ? terrain === "level"
          ? "The level ground offers scope for an easy transition between the house and garden."
          : "On " +
            (terrain === "steep" ? "a steep" : "a gentle") +
            " slope, we would follow the contours to limit excavation."
        : "",
      ...goals,
    ),
    spatial: join(
      ...direction.slice(2),
      extra.length ? "The layout should also make room for " + list(extra) + "." : "",
      s.storeys === "Single storey" && has("priorities", "Accessibility")
        ? "A continuous, step-free route would link the entrance to the living spaces and bedrooms."
        : "",
    ),
    materials: join(
      has("finishes", "Light steel framing")
        ? "We propose exploring light steel framing for the primary structure."
        : "",
      palette.length
        ? "The proposed palette " + (palette.length === 1 ? "includes " : "combines ") + list(palette) + "."
        : "",
    ),
    clientBudget:
      +s.budget > 0
        ? "Your target construction budget is R " + Number(s.budget).toLocaleString("en-ZA") + "."
        : "",
    confirmations: s.questions?.trim() || "",
  }
}

export function draftChanges(project, draft) {
  const changes = {},
    generated = { ...project.generatedBrief }
  for (const [key, value] of Object.entries(draft)) {
    const untouched = Object.hasOwn(generated, key) ? project[key] === generated[key] : !project[key]
    if (untouched) {
      changes[key] = value
      generated[key] = value
    }
  }
  return { ...changes, generatedBrief: generated }
}
