import {tone} from "./drawingStandard.mjs"
export const conceptPaper = tone.paper
export const briefFields = [
  ["background", "Project Overview", "Who will live here and what brings them to this project?"],
  ["designBrief", "The Brief", "Describe daily life, rooms, accessibility and priorities."],
  ["siteResponse", "Site & Context", "Location, orientation, views and constraints."],
  ["designDirection", "Architectural Expression", "How will form, volume and light respond to the brief?"],
  ["spatial", "Spatial Organisation", "How should living, private and service spaces connect?"],
  ["materials", "Materiality & Construction", "Proposed structure, finishes and material palette."],
  ["exteriorFinishes", "Exterior Finishes", "External walls, roofing and window frames."],
  ["interiorFinishes", "Interior Finishes", "Internal walls, floors and finishes still to be decided."],
  ["clientBudget", "Client budget", "Only include the budget the client has shared.", true],
  ["confirmations", "Questions for the client", "What decisions still need confirmation?", true],
]

export function narrativePages(sections) {
  if (!sections.length) return []
  const ctx = document.createElement("canvas").getContext("2d")
  ctx.font = "20px Arial"
  const blocks = []
  const available = 770
  for (const [i, { key, heading, value }] of sections.entries()) {
    const lines = []
    for (const paragraph of value.trim().split(/\r?\n/)) {
      let line = ""
      for (const word of paragraph.trim().split(/\s+/)) {
        if (line && ctx.measureText(line + " " + word).width > 643) {
          lines.push(line)
          line = ""
        }
        if (line) line += " "
        for (const char of word) {
          if (ctx.measureText(line + char).width > 643) {
            lines.push(line)
            line = ""
          }
          line += char
        }
      }
      lines.push(line)
    }
    blocks.push({ key, heading, number: i + 1, lines })
  }
  const pages = []
  // Keep type size fixed. Reduce spacing only if it keeps complete sections together.
  function fit(group) {
    const lines = group.reduce((total, b) => total + b.lines.length, 0)
    for (let step = 0; step <= 4; step++) {
      const leading = 32 - step,
        blockGap = 101 - 3 * step
      if (lines * leading + group.length * blockGap <= available) return { leading, blockGap }
    }
    return null
  }
  function add(group) {
    pages.push({ url: "text-" + pages.length, blocks: group, size: 20, ...fit(group) })
  }
  function paginate(group) {
    let pending = []
    for (const block of group) {
      if (pending.length && !fit([...pending, block])) {
        add(pending)
        pending = []
      }
      let rest = block
      while (!fit([rest])) {
        const n = Math.min(21, rest.lines.length - 2)
        add([{ ...rest, lines: rest.lines.slice(0, n) }])
        rest = { ...block, heading: block.heading + " (continued)", lines: rest.lines.slice(n) }
      }
      pending.push(rest)
    }
    if (pending.length) add(pending)
  }
  const start = blocks.findIndex((b) =>
    ["designDirection", "spatial", "materials", "exteriorFinishes", "interiorFinishes"].includes(b.key),
  )
  if (start > 0 && !fit(blocks) && fit(blocks.slice(0, start)) && fit(blocks.slice(start))) {
    add(blocks.slice(0, start))
    add(blocks.slice(start))
  } else paginate(blocks)
  // Balance a short final page without separating a heading from its text.
  for (let i = pages.length - 1; i > 0; i--) {
    const prev = pages[i - 1],
      last = pages[i]
    if (last.blocks.length !== 1 || prev.blocks.length < 3) continue
    const together = [prev.blocks.at(-1), ...last.blocks]
    if (fit(together)) {
      prev.blocks.pop()
      Object.assign(prev, fit(prev.blocks))
      Object.assign(last, { blocks: together }, fit(together))
    }
  }
  return pages
}

// One drawing routine for the browser proof and the high-resolution A4 export.
// Older Smart Form snapshots include the entire landscape editor frame.
function planBounds(image) {
  const w = image.naturalWidth, h = image.naturalHeight
  if (w !== 3600 || h !== 2400) return [0, 0, w, h]
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, w, h).data
  canvas.width = 0
  let left = w, top = h, right = -1, bottom = -1
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      if (Math.abs(pixels[i] - pixels[0]) < 16 && Math.abs(pixels[i+1] - pixels[1]) < 16 &&
          Math.abs(pixels[i+2] - pixels[2]) < 16) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = y
    }
  }
  if (right < left) return [0, 0, w, h]
  left = Math.max(0, left - 40)
  top = Math.max(0, top - 40)
  return [left, top, Math.min(w, right + 41) - left, Math.min(h, bottom + 41) - top]
}

export async function drawSheet(canvas, details, sheet, index, count, width, placePlan) {
  canvas.width = width
  canvas.height = Math.round((width * 297) / 210)
  const ctx = canvas.getContext("2d")
  ctx.scale(width / 840, width / 840)
  const ink = "#252621",
    orange = "#ff5b36"
  ctx.fillStyle = conceptPaper
  ctx.fillRect(0, 0, 840, 1190)
  function text(value, x, y, size, font, limit, align = "left", color = ink) {
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.font = font.replace("@", size)
    while (ctx.measureText(value).width > limit && size > 16) ctx.font = font.replace("@", --size)
    ctx.fillText(value, x, y, limit)
  }
  const mono = "@px Menlo, monospace",
    serif = '@px "Times New Roman", serif'
  const rule = (y, x = 64, length = 712, color = ink, height = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, length, height)
  }
  if (sheet?.blocks) {
    const brief = sheet.blocks.every((b) =>
      ["background", "designBrief", "siteResponse", "clientBudget", "confirmations"].includes(b.key),
    )
    text(brief ? "The" : "Design", 60, 248, 92, serif, 315)
    text(brief ? "Brief" : "Intent", brief ? 226 : 347, 248, 92, "italic " + serif, 410)
    {
      let y = 325
      for (const block of sheet.blocks) {
        rule(y, 64, 712, ink)
        text(String(block.number).padStart(2, "0"), 64, y + 47, 16, mono, 50, "left", orange)
        text(block.heading, 132, y + 47, 35, serif, 644)
        y += sheet.blockGap - 9
        for (const line of block.lines) {
          text(line, 132, y, sheet.size, "@px Arial", 644)
          y += sheet.leading
        }
        y += 9
      }
    }
  } else if (sheet) {
    const image = new Image()
    image.src = sheet.url
    await image.decode()
    const [sx, sy, sw, sh] = sheet.designId ? planBounds(image) : [0, 0, image.naturalWidth, image.naturalHeight]
    const full = !sheet.designId && Math.abs(sw / sh - 210 / 297) < 0.003 && !sheet.caption.trim()
    const scale = Math.min((full ? 840 : 712) / sw, (full ? 1188 : 856) / sh)
    const w = sw * scale, h = sh * scale
    const x = (840 - w) / 2, y = (1188 - h) / 2
    if (sheet.designId && placePlan) {
      placePlan({x, y, w, h, left:x-sx*scale, top:y-sy*scale,
        width:image.naturalWidth*scale, height:image.naturalHeight*scale})
    } else {
      ctx.imageSmoothingQuality = "high"
      ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h)
    }
    if (full) return
    text(sheet.caption.trim(), 64, 1087, 30, serif, 712)
  } else {
    const title = details.project.trim() || "Project name"
    const words = title.split(/\s+/)
    let split = 1
    for (let i = 2; i < words.length; i++) {
      if (
        Math.abs(words.slice(0, i).join(" ").length - title.length / 2) <
        Math.abs(words.slice(0, split).join(" ").length - title.length / 2)
      )
        split = i
    }
    text(words.slice(0, split).join(" "), 58, 354, 160, serif, 714)
    text(words.slice(split).join(" "), 270, 488, 156, "italic " + serif, 505)
    rule(590, 64, 110, orange, 6)
    rule(590, 288, 488)
    text("Design Concept", 288, 662, 58, serif, 480)
    text("PREPARED FOR", 64, 949, 14, mono, 310)
    text(details.client.trim() || "Client name", 64, 1003, 38, serif, 712)
    if (details.location.trim()) text(details.location.trim(), 64, 1053, 22, "@px Arial", 712)
  }
  rule(62)
  ctx.fillStyle = orange
  ctx.fill(new Path2D("M64 84L82 82L82 85L64 87Z M64 91H82V112H64Z M67 94V109H79V94Z"))
  text("Pequeño", 92, 108, 28, "bold @px Arial", 220)
  text(sheet ? details.project.trim() : "RESIDENTIAL DESIGN", 776, 103, 16, mono, 455, "right")
  rule(1106)
  text("+", 420, 1142, 22, mono, 30, "center", orange)
  text(
    "SHEET   " + String(index + 1).padStart(2, "0") + " / " + String(count).padStart(2, "0"),
    776,
    1140,
    14,
    mono,
    260,
    "right",
  )
}

export async function downloadConcept(details, sheets, archive) {
  const { PDFDocument, pushGraphicsState, popGraphicsState, rectangle, clip, endPath } = await import("pdf-lib")

  const pdf = await PDFDocument.create()
  pdf.setTitle(details.project.trim() + " — Design Concept")
  pdf.setAuthor("Pequeño")
  const canvas = document.createElement("canvas")
  for (const [i, sheet] of [null, ...sheets].entries()) {
    let plan
    await drawSheet(canvas, details, sheet, i, sheets.length + 1, 2480, box => { plan = box })
    const photo = i && !sheet.blocks && !sheet.designId
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, photo ? "image/jpeg" : "image/png", 0.94))
    if (!blob) throw Error("Could not render page " + (i + 1))
    const bytes = await blob.arrayBuffer()
    const image = photo ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes)
    const page = pdf.addPage([595.28, 841.89])
    page.drawImage(image, { x: 0, y: 0, ...page.getSize() })
    if (plan) {
      // Embed the native PNG directly. Clip legacy margins without resampling.
      const file = sheet.file || await (await fetch(sheet.url)).blob()
      const drawing = await pdf.embedPng(await file.arrayBuffer())
      const unit = page.getWidth() / 840
      const bottom = y => page.getHeight() - y * unit
      page.pushOperators(pushGraphicsState(), rectangle(plan.x * unit, bottom(plan.y + plan.h),
        plan.w * unit, plan.h * unit), clip(), endPath())
      page.drawImage(drawing, { x: plan.left * unit, y: bottom(plan.top + plan.height),
        width: plan.width * unit, height: plan.height * unit })
      page.pushOperators(popGraphicsState())
    }
  }
  canvas.width = 0
  const link = document.createElement("a")
  const blob = new Blob([await pdf.save()], { type: "application/pdf" })
  link.href = URL.createObjectURL(blob)
  link.download = (
    "Pequeño - " +
    details.project.trim() +
    " - " +
    details.client.trim() +
    " - Design Concept.pdf"
  ).replace(/[/\\:*?"<>|]/g, "-")
  if (archive) await archive(blob, link.download)
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
