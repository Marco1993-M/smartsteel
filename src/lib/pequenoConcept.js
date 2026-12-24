export const briefFields = [
  ["background", "Project Overview", "Who will live here and what brings them to this project?"],
  ["designBrief", "The Brief", "Describe daily life, rooms, accessibility and priorities."],
  ["siteResponse", "Site & Context", "Location, orientation, views and constraints."],
  ["designDirection", "Architectural Expression", "How will form, volume and light respond to the brief?"],
  ["spatial", "Spatial Organisation", "How should living, private and service spaces connect?"],
  ["materials", "Materiality & Construction", "Proposed structure, finishes and material palette."],
  ["clientBudget", "Client budget", "Only include the budget the client has shared.", true],
  ["confirmations", "Questions for the client", "What decisions still need confirmation?", true],
]

export function narrativePages(sections) {
  if (!sections.length) return []
  const ctx = document.createElement("canvas").getContext("2d")
  ctx.font = "20px Arial"
  const pages = []
  const leading = 32,
    blockGap = 101,
    available = 770
  const maxLines = Math.floor((available - blockGap) / leading)
  let page,
    space = 0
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
    let continued = false
    while (lines.length) {
      if (space < blockGap + leading * Math.min(lines.length, maxLines)) {
        page = { url: "text-" + pages.length, blocks: [], size: 20, leading, blockGap }
        pages.push(page)
        space = available
      }
      let n = Math.floor((space - blockGap) / leading)
      if (lines.length === n + 1) n--
      const part = lines.splice(0, n)
      page.blocks.push({ key, heading: heading + (continued ? " (continued)" : ""), number: i + 1, lines: part })
      continued = true
      space -= blockGap + part.length * leading
    }
  }
  // Keep the design response together when it fits on the following page.
  if (pages.length === 2) {
    const [first, second] = pages
    const boundary = first.blocks.findIndex((b) => b.key === "designDirection")
    if (boundary > 0) {
      const response = [...first.blocks.slice(boundary), ...second.blocks]
      if (response.reduce((sum, b) => sum + blockGap + b.lines.length * leading, 0) <= available) {
        first.blocks = first.blocks.slice(0, boundary)
        second.blocks = response
      }
    }
  }
  return pages
}

// One drawing routine for the browser proof and the high-resolution A4 export.
export async function drawSheet(canvas, details, sheet, index, count, width) {
  canvas.width = width
  canvas.height = Math.round((width * 297) / 210)
  const ctx = canvas.getContext("2d")
  ctx.scale(width / 840, width / 840)
  const ink = "#252621",
    orange = "#ff5b36"
  ctx.fillStyle = "#f6f4eb"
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
    const ratio = image.naturalWidth / image.naturalHeight
    const full = Math.abs(ratio - 210 / 297) < 0.003 && !sheet.caption.trim()
    const scale = Math.min((full ? 840 : 712) / image.naturalWidth, (full ? 1188 : 856) / image.naturalHeight)
    const w = image.naturalWidth * scale,
      h = image.naturalHeight * scale
    ctx.drawImage(image, (840 - w) / 2, (1188 - h) / 2, w, h)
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
  text(details.date, 64, 1140, 14, mono, 325)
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
  const { PDFDocument } = await import("pdf-lib")

  const pdf = await PDFDocument.create()
  pdf.setTitle(details.project.trim() + " — Design Concept")
  pdf.setAuthor("Pequeño")
  const canvas = document.createElement("canvas")
  for (const [i, sheet] of [null, ...sheets].entries()) {
    await drawSheet(canvas, details, sheet, i, sheets.length + 1, 2480)
    const photo = i && !sheet.blocks
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, photo ? "image/jpeg" : "image/png", 0.94))
    if (!blob) throw Error("Could not render page " + (i + 1))
    const bytes = await blob.arrayBuffer()
    const image = photo ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes)
    const page = pdf.addPage([595.28, 841.89])
    page.drawImage(image, { x: 0, y: 0, ...page.getSize() })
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
