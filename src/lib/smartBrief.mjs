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
  configuration: [
    "Linear",
    "L-shaped",
    "U-shaped",
    "H-shaped",
    "Courtyard",
    "Linked pavilions",
    "Clustered volumes",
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
  livingLayout: ["Open plan living", "Separate rooms"],
  qualities: ["Double volume", "Indoor-outdoor living", "Courtyard", "Exposed structure", "Compact footprint"],
  priorities: [
    "Natural light",
    "Privacy",
    "Accessibility",
    "Low maintenance",
    "Energy independence",
    "Future expansion",
    "Construction efficiency",
  ],
  finishes: ["Light steel framing", "Pitched roof"],
  exterior: [
    "Plastered walls",
    "Timber",
    "Standing seam",
    "Dark aluminium",
    "Natural stone",
    "Face brick",
    "Exposed concrete",
    "Fibre cement",
    "White cladding",
  ],
  interior: [
    "To be confirmed",
    "Painted plaster",
    "Gypsum board",
    "Timber",
    "Natural stone",
    "Porcelain tiles",
    "Vinyl flooring",
    "Laminate flooring",
    "Polished concrete",
    "Exposed concrete",
    "Timber flooring",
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

export function livingLayout(s) {
  return s.livingLayout ?? (s.qualities?.includes("Open plan") ? "Open plan living" : "")
}

function livingDescription(s) {
  const layout = livingLayout(s)
  const spaces = [
    ["kitchens", "kitchen"],
    ["dining", "dining room"],
    ["living", "living room"],
  ]
  const selected = spaces.filter(([key]) => +s[key] > 0)
  if (!layout) return ""
  const open = layout === "Open plan living"
  if (!selected.length || (open && selected.length === 1)) {
    return open
      ? "The brief calls for open-plan living."
      : "The brief calls for separate rooms for everyday living."
  }
  const names = selected.map(([, name]) => (open && name === "dining room" ? "dining area" : name))
  const extra = selected
    .filter(([key]) => +s[key] > 1)
    .map(([key, name]) => noun(+s[key] - 1, "additional " + name))
  if (!open && selected.length === 1)
    return "The plan includes " + noun(s[selected[0][0]], "separate " + names[0]) + "."
  return join(
    "The " + list(names) + (open ? " share one open space." : " are separate rooms."),
    extra.length ? "The brief also calls for " + list(extra) + "." : "",
  )
}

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
    noun(s.halfBaths, "guest WC"),
    ...(!livingLayout(s) ||
    (livingLayout(s) === "Open plan living" && [s.kitchens, s.dining, s.living].filter((n) => +n > 0).length === 1)
      ? [noun(s.kitchens, "kitchen"), noun(s.dining, "dining room"), noun(s.living, "living room")]
      : []),
    noun(s.study, "study"),
    noun(s.garage, "garage bay"),
  ].filter(Boolean)

  const atelier = has("extras", "Artist’s atelier")
  const light = has("priorities", "Natural light")
  const extra = (s.extras || []).filter((x) => x !== "Artist’s atelier").map((x) => "a " + x.toLowerCase())
  const terrain = s.land?.toLowerCase()
  const describe = (items) =>
    items.map(
      (x) =>
        ({
          "Plastered walls": "plastered external walls",
          "Standing seam": "standing-seam metal roofing",
          "Dark aluminium": "dark aluminium window frames",
          "Fibre cement": "fibre cement cladding",
        })[x] || x.toLowerCase(),
    )
  // Older briefs did not distinguish between internal and external materials.
  const palette = describe((s.finishes || []).filter((x) => !choices.finishes.includes(x)))
  const exterior = describe((s.exterior || []).filter((x) => x !== "Estate guidelines"))
  const interior = describe((s.interior || []).filter((x) => x !== "To be confirmed"))
  const courtyard = has("qualities", "Courtyard") || s.configuration === "Courtyard"
  const linked = s.configuration === "Linked pavilions"
  const layout = {
    Linear: "A linear plan arranges the rooms along a single axis.",
    "L-shaped": "Two wings meet at right angles, framing an outdoor space between them.",
    "U-shaped": "Three sides of the house enclose a sheltered outdoor space.",
    "H-shaped": "A central link connects two parallel wings and defines an outdoor space on either side.",
    Courtyard: "The rooms are arranged around a courtyard that brings light into the centre of the plan.",
    "Linked pavilions":
      "A connecting passage separates the private rooms from the shared living spaces while linking the two pavilions.",
    "Clustered volumes": "A cluster of smaller volumes gives each part of the home its own identity.",
  }[s.configuration]
  const sites = s.site === "Still looking"
  const priority = (k) => has("priorities", k)
  const quality = (k) => has("qualities", k)
  const volume = quality("Double volume")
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
      linked && courtyard
        ? "A central link connects the private and communal wings around a shared courtyard."
        : layout,
      livingDescription(s),
      !layout && volume && +s.beds > 0 && "The bedrooms take on a quieter, more intimate scale.",
      courtyard &&
        !linked &&
        s.configuration !== "Courtyard" &&
        "The courtyard gives the surrounding rooms a shared outlook.",
      quality("Indoor-outdoor living") &&
        (courtyard ? "The living area opens directly onto the courtyard." : "The living area extends outdoors."),
      quality("Compact footprint") && "Short circulation routes keep more of the floor area available for living.",
      priority("Accessibility") &&
        (s.storeys === "Single storey"
          ? "A step-free route connects the entrance with the main rooms."
          : "Clear routes and generous doorways make movement through the home easier."),
      priority("Future expansion") &&
        "The layout should leave space for an addition without disrupting the main living area.",
      extra.length ? "The layout includes " + list(extra) + "." : "",
    ),
    materials: join(
      has("finishes", "Light steel framing") &&
        "Light steel framing is under consideration for the primary structure.",
      has("finishes", "Pitched roof") && "The brief calls for a pitched roof.",
      palette.length
        ? "The proposed palette " + (palette.length === 1 ? "includes " : "combines ") + list(palette) + "."
        : "",
      priority("Low maintenance") && "Finishes should weather well and be easy to repair.",
      priority("Construction efficiency") &&
        "Consistent spans and aligned walls can simplify fabrication and assembly.",
      priority("Energy independence") &&
        "Early planning for solar exposure and energy storage will support the aim of greater energy independence.",
    ),
    exteriorFinishes: exterior.length ? "The proposed exterior finishes include " + list(exterior) + "." : "",
    interiorFinishes: interior.length
      ? "Inside, we propose " + list(interior) + "."
      : has("interior", "To be confirmed")
        ? "Interior finishes are still to be confirmed."
        : "",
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
