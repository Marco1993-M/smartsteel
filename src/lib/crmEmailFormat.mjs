// Only text and known marks cross the API boundary. Never interpolate clipboard HTML.
const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")

export function emailLines(text) {
  return text.replace(/\r\n?/g, "\n").split("\n").map(value => ({ runs: [{ text: value }] }))
}

export function emailText(lines) {
  let number = 0
  return lines.map(({ list, runs }) => {
    if (list !== "ol") number = 0
    const prefix = list === "ol" ? (++number + ". ") : list === "ul" ? "• " : ""
    return prefix + runs.map(run => run.text).join("")
  }).join("\n")
}

export function validEmailLines(lines, body) {
  return Array.isArray(lines) && lines.every(line => Array.isArray(line?.runs)
    && line.runs.every(run => typeof run?.text === "string"))
    && emailText(lines).trim() === body.trim()
}

export function emailHtml(lines, editor = false) {
  let html = "", list = ""
  for (const line of lines) {
    const next = line.list === "ol" || line.list === "ul" ? line.list : ""
    if (next !== list) {
      if (list) html += `</${list}>`
      if (next) html += `<${next} style="padding-left:26px;margin:0;list-style-type:${next === "ol" ? "decimal" : "disc"}">`
      list = next
    }
    const content = line.runs.map(run => {
      let value = escape(run.text).replace(/\n/g, "<br>")
      if (run.bold) value = `<strong>${value}</strong>`
      if (run.italic) value = `<em>${value}</em>`
      return value
    }).join("")
    const tag = list ? "li" : "div"
    html += `<${tag}>${content || "<br>"}</${tag}>`
  }
  if (list) html += `</${list}>`
  return editor ? html : `<div style="white-space:pre-wrap;overflow-wrap:anywhere">${html}</div>`
}
