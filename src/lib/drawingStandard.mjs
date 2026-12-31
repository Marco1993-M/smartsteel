// Pequeño presentation pens in millimetres on the finished A4 sheet.
export const pens={hatch:.05,extension:.07,dimension:.10,swing:.10,furniture:.13,
  cabinet:.18,fitting:.18,leaf:.18,frame:.25,wall:.35,structure:.50,section:.70}
export const tone={paper:"#f6f4eb",ink:"#252621",wall:"#666666",partition:"#85847f",
  low:"#dedbd2",tall:"#cecbc2",fabric:"#e9e7de",hatch:"#c9c7bf",orange:"#ff5b36",dotRadius:.30}
export const planWidthMM=210*712/840

// Fixtures and opening symbols use metres. Wall geometry and dimensions use mm.
export function penSet(mm) {
  return Object.fromEntries(Object.entries(pens).map(([key,width])=>[
    "--"+key,width*mm/(["wall","dimension","extension","hatch","structure","section"].includes(key)?1:1000)
  ]))
}

// Keep the styles in the SVG for the standalone PDF snapshot.
export const planStyle=`
  .pequeno-proof [data-dimensions] path {stroke-width:var(--dimension)}
  .pequeno-proof [data-dimensions] path[opacity] {stroke-width:var(--extension)}
  .pequeno-proof [data-dimensions] {stroke:${tone.orange};fill:${tone.orange};font-family:monospace}
  .pequeno-proof [data-dimensions] text {stroke:none;fill:#cf4828}
  .pequeno-proof [data-space] {--line:var(--furniture)}
  .pequeno-proof [data-space] :is([data-kitchen],[data-bic]) {--line:var(--cabinet)}
  .pequeno-proof [data-space] [data-bathroom] {--line:var(--fitting)}
  .pequeno-proof [data-space] [stroke]:not([stroke="none"]) {stroke:#85847d}
  .pequeno-proof [data-space] [stroke-width] {stroke-width:var(--line)}
  .pequeno-proof [data-space] [fill]:not([fill="none"]) {fill:${tone.paper}}
  .pequeno-proof [data-space] :is([data-lounge],[data-table] g,[data-stool]) rect,
  .pequeno-proof [data-space] [data-furniture] rect[rx=".08"],
  .pequeno-proof [data-space] [data-furniture] path[fill="#f2f5f5"] {fill:${tone.fabric}}
  .pequeno-proof [data-space] [data-kitchen] g:not([data-appliance]):not([data-stool]) > rect,
  .pequeno-proof [data-space] [data-lounge="focus"] rect {fill:${tone.low}}
  .pequeno-proof [data-space] [data-bic] rect[fill],
  .pequeno-proof [data-space] [data-kitchen] [data-appliance="fridge"] rect {fill:${tone.tall}}
  .pequeno-proof [data-space] [data-appliance="sink"] :is(rect,circle) {fill:${tone.paper}}
`
