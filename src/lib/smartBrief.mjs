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

const styles = {
  "Contemporary barn": "The simple pitched roof of a contemporary barn gives the house its distinctive profile.",
  "Modern farmhouse":
    "The design draws on the generous proportions and straightforward detailing of a traditional farmhouse.",
  Minimalist: "Simple forms and quiet surfaces give the changing light a prominent role in each room.",
  Scandinavian:
    "A Scandinavian approach pairs pale surfaces with natural textures to bring warmth to the interior.",
  Industrial: "The rhythm of the structure and the way materials meet give the interior its industrial character.",
  "Contemporary coastal":
    "A contemporary coastal approach favours light interiors and a close relationship with the outdoors.",
  "Bushveld retreat":
    "The character of a bushveld retreat lies in the contrast between sheltered rooms and expansive views.",
  "Pavilion style":
    "A pavilion layout gives different parts of the home their own outlook while keeping them connected.",
}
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

function architecturalDirection({ style, influence }, volume) {
  const primary = choices.style.includes(style) && styles[style]
  if (!primary) return ""
  const barn = style === "Contemporary barn"
  return join(
    barn && volume
      ? "The double-height living space follows the pitch of the roof, giving the interior the distinctive proportions of a contemporary barn."
      : primary,
    style !== influence &&
      choices.style.includes(influence) &&
      (barn && influence === "Scandinavian"
        ? "Natural textures, warm tones and restrained detailing lend the space a Scandinavian character."
        : influences[influence]),
  )
}

const join = (...parts) => parts.filter(Boolean).join(" ")
const list = (items) => new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" }).format(items)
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
    "Permanent residence": "a permanent residence",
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
  const priority = (k) => has("priorities", k)
  const quality = (k) => has("qualities", k)
  const open = quality("Open plan"),
    volume = quality("Double volume")
  const place = project.location?.trim()
  const location = place
    ? /^the Garden Route$/i.test(place) || /^Garden Route$/i.test(place)
      ? "along the Garden Route"
      : "in " + place
    : ""
  const scope =
    use && s.work === "Renovation"
      ? "the renovation of " + use
      : use && s.work === "Extension"
        ? "an extension to " + use
        : use || work
  const name = project.name?.trim()
  const subject = name || "The proposed home"
  const description = scope ? join(name || "The project", "is conceived as", scope, location) + "." : ""
  const dimension =
    area || levels
      ? join(description ? "The proposed layout" : subject, area ? "covers " + area : "is arranged", levels) + "."
      : ""
  return {
    background:
      use && area && levels && s.work === "New build"
        ? join(subject, "is conceived as", use, location) + ", with " + area + " arranged " + levels + "."
        : join(description, dimension),
    designBrief: join(
      atelier && light
        ? "The home should make space for an artist’s daily practice. In the atelier, soft, even daylight is essential for judging colour and tone without glare or harsh shadows."
        : atelier
          ? "The brief makes room for a regular studio practice at home, with an atelier for making art."
          : "",
      rooms.length ? "The accommodation includes " + list(rooms) + "." : "",
      s.personal?.trim(),
    ),
    designDirection: join(
      architecturalDirection(s, volume),
      volume &&
        s.style !== "Contemporary barn" &&
        "A double-height living space gives the communal part of the home a more generous scale.",
      quality("Exposed structure") && "Exposed structural elements reveal the rhythm of the roof.",
    ),
    siteResponse: join(
      sites
        ? join(
            "The search for a suitable property is still under way.",
            terrain
              ? "The preference is for " +
                  terrain +
                  " ground" +
                  (terrain === "level" && s.storeys === "Single storey"
                    ? " to ease the transition between house and garden and limit excavation"
                    : "") +
                  "."
              : "",
            "Orientation, views and access will guide the final layout once a property is chosen.",
          )
        : s.site
          ? "The position of the house will respond to the site’s orientation, views and points of access."
          : "",
      !sites &&
        terrain &&
        (terrain === "level"
          ? "The level ground lends itself to a gentle transition between house and garden."
          : "Following the contours of the " +
            (terrain === "steep" ? "steep" : "gently sloping") +
            " site can limit excavation."),
      light &&
        !atelier &&
        "The path of the sun will inform the placement of windows and the depth of shade each room needs.",
      priority("Privacy") && "Views from neighbouring properties will help determine where screening is needed.",
    ),
    spatial: join(
      open &&
        (volume
          ? "The kitchen, dining area and lounge form a single room where conversation can carry easily from the kitchen to the table."
          : "An open plan brings the kitchen, dining area and lounge together so that conversation can continue while meals are prepared."),
      volume && +s.beds > 0 && "The transition to the bedrooms calls for a quieter, more intimate scale.",
      quality("Courtyard") &&
        "A courtyard gives the surrounding rooms a shared outlook and a sheltered place to gather.",
      quality("Indoor-outdoor living") &&
        "Direct access from the living area extends everyday activities outdoors.",
      quality("Compact footprint") && "Short circulation routes keep more of the floor area available for living.",
      priority("Accessibility") &&
        (s.storeys === "Single storey"
          ? "A step-free route connects the entrance with the main rooms."
          : "Clear routes and generous doorways make movement through the home easier."),
      priority("Future expansion") &&
        "The layout should leave space for an addition without disrupting the main living area.",
      extra.length ? "The plan also allows for " + list(extra) + "." : "",
    ),
    materials: join(
      has("finishes", "Light steel framing") &&
        "Light steel framing is under consideration for the primary structure.",
      palette.length
        ? "The proposed palette " + (palette.length === 1 ? "includes " : "combines ") + list(palette) + "."
        : "",
      priority("Low maintenance") && "Finishes should weather well and be easy to repair.",
      priority("Construction efficiency") &&
        "Consistent spans and aligned walls can simplify fabrication and assembly.",
      priority("Energy independence") &&
        "Early planning for solar exposure and energy storage will support the aim of greater energy independence.",
    ),
    clientBudget:
      +s.budget > 0 ? "The target construction budget is R " + Number(s.budget).toLocaleString("en-ZA") + "." : "",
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
