"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Bold, Italic, List, ListOrdered, Eye, Pencil } from "lucide-react"
import { emailHtml, emailLines } from "../../lib/crmEmailFormat.mjs"

const tools = [
  ["bold", "Bold", Bold],
  ["italic", "Italic", Italic],
  ["insertOrderedList", "Numbered list", ListOrdered],
  ["insertUnorderedList", "Bulleted list", List],
]

// Safari and Chromium use different elements for line breaks and inline styles.
function readLines(root) {
  const lines = []
  let current
  function walk(node, marks = {}, list = "") {
    if (node.nodeType === 8) return
    if (node.nodeType === 3) {
      if (!node.data) return
      current ??= { list, runs: [] }
      current.runs.push({ ...marks, text: node.data.replaceAll("\u00a0", " ") })
      return
    }
    const tag = node.tagName
    if (tag === "BR") {
      current ??= { list, runs: [] }
      if (node.nextSibling) flush()
      return
    }
    const block = /^(DIV|P|LI|UL|OL|H[1-6])$/.test(tag)
    if (block) flush()
    if (tag === "OL" || tag === "UL") list = tag.toLowerCase()
    const weight = node.style?.fontWeight
    const style = node.style?.fontStyle
    const next = {
      bold: weight ? weight === "bold" || Number(weight) >= 600 : tag === "B" || tag === "STRONG" || marks.bold,
      italic: style ? style === "italic" : tag === "I" || tag === "EM" || marks.italic,
    }
    node.childNodes.forEach(child => walk(child, next, list))
    if (block) flush()
  }
  function flush() {
    if (current) lines.push(current)
    current = null
  }
  root.childNodes.forEach(child => walk(child))
  flush()
  return lines
}

export default function EmailBodyEditor({ lines, onChange, branded, previewProposal }) {
  const ref = useRef(null)
  const last = useRef(null)
  const [active, setActive] = useState([])
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const requestId = useRef(0)
  useLayoutEffect(() => {
    if (last.current === lines) return
    ref.current.innerHTML = emailHtml(lines, true)
    last.current = lines
  }, [lines])
  useEffect(() => {
    requestId.current++
    setPreview(null)
    setError("")
    setBusy(false)
  }, [lines, previewProposal])
  useEffect(() => {
    const update = () => {
      if (ref.current?.contains(document.getSelection()?.anchorNode)) {
        setActive(tools.filter(([cmd]) => document.queryCommandState(cmd)).map(([cmd]) => cmd))
      }
    }
    document.addEventListener("selectionchange", update)
    return () => document.removeEventListener("selectionchange", update)
  }, [])
  const commit = () => {
    const next = readLines(ref.current)
    last.current = next
    onChange(next)
  }
  const format = cmd => {
    ref.current.focus()
    document.execCommand(cmd)
    setActive(tools.filter(([key]) => document.queryCommandState(key)).map(([key]) => key))
  }
  const showPreview = async () => {
    if (preview) return setPreview(null)
    const id = ++requestId.current
    setBusy(true)
    setError("")
    try {
      const html = branded ? await previewProposal() : emailHtml(lines)
      if (id === requestId.current) setPreview(html)
    } catch (err) {
      if (id === requestId.current) setError(err.message)
    } finally {
      if (id === requestId.current) setBusy(false)
    }
  }
  return (
    <section aria-label="Email body">
      <div className="overflow-hidden rounded-2xl border border-slate-300 focus-within:border-blue-500">
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-1.5">
          {tools.map(([cmd, label, Icon]) => (
            <button key={cmd} type="button" title={label} aria-label={label} aria-pressed={active.includes(cmd)}
              disabled={Boolean(preview)} onMouseDown={e => e.preventDefault()} onClick={() => format(cmd)}
              className="grid size-9 place-items-center rounded-lg text-slate-700 hover:bg-white aria-pressed:bg-blue-100 aria-pressed:text-blue-700 disabled:opacity-40">
              <Icon size={17} />
            </button>
          ))}
          <button type="button" onClick={showPreview} disabled={busy}
            className="ml-auto flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">
            {preview ? <Pencil size={15} /> : <Eye size={15} />}
            {busy ? "Loading…" : preview ? "Edit" : "Preview"}
          </button>
        </div>
        <div ref={ref} role="textbox" aria-label="Email body" aria-multiline="true" contentEditable suppressContentEditableWarning
          hidden={Boolean(preview)} onInput={commit} onDrop={e => e.preventDefault()}
          onPaste={e => {
            e.preventDefault()
            const text = e.clipboardData.getData("text/plain")
            const html = e.clipboardData.getData("text/html")
            if (!html) return void document.execCommand("insertText", false, text)
            const template = document.createElement("template")
            template.innerHTML = html
            template.content.querySelectorAll("style,script,noscript").forEach(el => el.remove())
            const pasted = readLines(template.content)
            if (!pasted.length && !text) return
            document.execCommand("insertHTML", false, emailHtml(pasted.length ? pasted : emailLines(text), true))
          }}
          className="min-h-52 whitespace-pre-wrap break-words bg-white p-4 text-sm leading-6 text-slate-800 outline-none sm:min-h-64 [&_ol]:list-decimal [&_ul]:list-disc [&_ol]:pl-6 [&_ul]:pl-6" />
        {preview && (branded
          ? <iframe sandbox="" title="Branded proposal preview" srcDoc={preview} className="h-[48vh] w-full border-0" />
          : <div className="bg-white p-4 text-sm leading-6 text-slate-800" dangerouslySetInnerHTML={{ __html: preview }} />)}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <p className="mt-2 text-xs leading-5 text-slate-500">{branded ? "Preview shows the branded email. " : ""}Copy email keeps formatting in supported apps. Open email app uses plain text.</p>
    </section>
  )
}
