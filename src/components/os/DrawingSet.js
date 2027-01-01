import {useMemo,useRef,useState,useEffect} from "react"
import {createRoot} from "react-dom/client"
import {flushSync} from "react-dom"
import {X,ChevronLeft,ChevronRight} from "lucide-react"
import {conceptPaper,drawSheet,downloadConcept} from "../../lib/pequenoConcept"
import {buildingSchedule} from "../../lib/buildingSchedule.mjs"
import {drawingOptions,sheetList,sheetKey} from "../../lib/drawingSet.mjs"
import {fittedView} from "./usePlanView"
import FreeformPlan from "./FreeformPlan"
import Elevations from "./Elevations"
import {RoofDrawing} from "./RoofPlan"
import FreeformDimensions from "./FreeformDimensions"
import {penSet,planStyle,planWidthMM} from "../../lib/drawingStandard.mjs"

const btn="rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold hover:bg-slate-50 disabled:opacity-40"
const primary=btn+" border-transparent !bg-[#ac3519] text-white"
const mm=v=>v==null?"—":v.toFixed(2)+" m²"

function AreaSheet({building}) {
  const {rows,total}=building
  const groups=new Map()
  for(const r of rows)for(const e of r.entries)groups.set(e.category,(groups.get(e.category)||0)+e.area)
  const top=244+rows.length*50
  return <svg width="840" height={top+160+groups.size*42} fill="#252621" fontSize="19">
    <text fontSize="16" letterSpacing="2" fill="#c84121" y="20">BUILDING AREAS</text>
    <text fontFamily="Georgia,serif" fontSize="46" y="86">{mm(total.net)}</text>
    <text x="820" y="80" textAnchor="end">Ground footprint · {mm(total.gross)}</text>
    {["Level","Net area","At target","Below target"].map((name,i)=><text key={name} x={i?[0,400,605,820][i]:0} y={155} textAnchor={i?"end":"start"} fill="#65645e">{name}</text>)}
    {rows.map((r,i)=><g key={r.id} transform={`translate(0 ${200+i*50})`}>
      <path d="M0 -30H820" stroke="#bbb9b0"/>
      <text>{r.name.length>25?r.name.slice(0,24)+"…":r.name}</text>
      <text x="400" textAnchor="end">{mm(r.net)}</text>
      <text x="605" textAnchor="end">{mm(r.restricted==null?null:r.net-r.restricted)}</text>
      <text x="820" textAnchor="end">{mm(r.restricted)}</text>
    </g>)}
    <text y={top} fontSize="16" letterSpacing="2" fill="#c84121">NET AREA BY USE</text>
    {[...groups].map(([name,n],i)=><g key={name} transform={`translate(0 ${top+45+i*42})`}>
      <text>{name}</text><text textAnchor="end" x="820">{mm(n)}</text><path d="M0 13H820" stroke="#cccac1"/>
    </g>)}
    <text y={top+84+groups.size*42} fontSize="16">Net areas exclude modelled stair openings. A dash indicates unassessed headroom.</text>
    <text y={top+112+groups.size*42} fontSize="16">{[...new Set(rows.filter(r=>r.report).map(r=>r.level.target))].map(v=>"Headroom target "+v+" mm").join(" · ")}</text>
  </svg>
}

function RoofSheet({building}) {
  const {walls,roofs}=building.structure
  const scale=fittedView(building.rows.flatMap(r=>r.plan.walls)).scale
  const wings=roofs.wings.filter(w=>!w.covered).sort((a,b)=>a.ffl-b.ffl).map((w,i)=>({...w,number:String(i+1).padStart(2,"0")}))
  const junctions=roofs.stack.flatMap(row=>row.roofs.wings.some(w=>w.covered)?[]:row.sourceJunctions||[])
  return <svg className="pequeno-proof" style={penSet(scale*24000/planWidthMM)}>
    <style>{planStyle}</style>
    <FreeformDimensions walls={walls} scale={scale} presentation/>
    <RoofDrawing plan={{wings,junctions}} scale={scale} hand/>
  </svg>
}

function Artwork({building,design,sheet}) {
  if(sheet.type==="areas")return <AreaSheet building={building}/>
  if(sheet.type==="roof")return <RoofSheet building={building}/>
  if(sheet.type==="plan")return <FreeformPlan initial={design.plan} print printLevel={sheet.level} printBuilding={building}/>
  return <svg width="1200" height={sheet.members.length*620}>
    {sheet.members.map((face,i)=><g key={face} transform={`translate(0 ${i*620})`}>
      <Elevations {...building.structure} interior={building.interior} printFace={face}/>
      <text x="64" y="580" fontSize="19" letterSpacing="2" fill="#c84121">{face.toUpperCase()} ELEVATION</text>
    </g>)}
  </svg>
}

async function capture(host,building,design,sheet){
  const root=createRoot(host)
  let vector
  const canvas=document.createElement("canvas")
  try {
    if(sheet.type==="model"){
      const Model=(await import("./SmartModel")).default
      flushSync(()=>root.render(<Model {...building.structure} interior={building.interior} printView={sheet.key}/>))
      const start=performance.now()
      while(!host.querySelector("canvas[data-ready]")){
        if(host.querySelector('[role="alert"]')||performance.now()-start>20000)throw Error("Could not render Smart 3D. Check WebGL or deselect that perspective.")
        await new Promise(r=>setTimeout(r,80))
      }
      const source=host.querySelector("canvas")
      canvas.width=source.width
      canvas.height=source.height
      canvas.getContext("2d").drawImage(source,0,0)
    }else{
      flushSync(()=>root.render(<Artwork {...{building,design,sheet}}/>))
      const svg=host.querySelector("svg")
      const copy=svg.cloneNode(true)
      const bounds=sheet.type==="elevation"?{x:0,y:0,width:1200,height:620*sheet.members.length}:svg.getBBox()
      if(!bounds.width||!bounds.height)throw Error("This drawing has no visible geometry.")
      const pad=Math.max(bounds.width,bounds.height)*.016
      const w=bounds.width+2*pad,h=bounds.height+2*pad,fit=Math.min(3600/w,4328/h)
      canvas.width=Math.ceil(w*fit)
      canvas.height=Math.ceil(h*fit)
      copy.setAttribute("viewBox",[bounds.x-pad,bounds.y-pad,w,h].join(" "))
      copy.setAttribute("width",canvas.width)
      copy.setAttribute("height",canvas.height)
      copy.setAttribute("font-family","Arial, sans-serif")
      vector=new Blob([new XMLSerializer().serializeToString(copy)],{type:"image/svg+xml"})
      const src=URL.createObjectURL(vector)
      try{
        const image=new Image()
        image.src=src
        await image.decode()
        const ctx=canvas.getContext("2d")
        ctx.fillStyle=conceptPaper
        ctx.fillRect(0,0,canvas.width,canvas.height)
        ctx.drawImage(image,0,0)
      }finally{URL.revokeObjectURL(src)}
    }
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"))
    if(!blob)throw Error("Image generation failed.")
    const caption=design.name+" · "+sheet.title
    const file=new File([blob],caption+".png",{type:"image/png"})
    return {...sheet,designId:design.id,caption,file,vector,url:URL.createObjectURL(file)}
  }finally{root.unmount();canvas.width=0}
}

function Proof({sheet,index,count,details}){
  const ref=useRef(null)
  useEffect(()=>{
    let live=true
    const canvas=document.createElement("canvas")
    drawSheet(canvas,details,sheet,index,count,1260).then(()=>{
      if(!live)return
      ref.current.width=canvas.width
      ref.current.height=canvas.height
      ref.current.getContext("2d").drawImage(canvas,0,0)
    })
    return ()=>{live=false}
  },[sheet,index,count,details])
  return <canvas ref={ref} aria-label="Drawing set preview" className="mx-auto w-full max-w-[min(48vh,530px)] shadow-lg"/>
}

// Print the vector artwork over the same branded sheet furniture as the concept.
async function printSet(frame,details,pages){
  const doc=frame.contentDocument
  doc.body.replaceChildren()
  const style=doc.createElement("style")
  style.textContent="@page{size:A4;margin:0}body{margin:0;print-color-adjust:exact}section{position:relative;width:210mm;height:296.9mm;break-after:page}section:last-child{break-after:auto}img{position:absolute}"
  doc.head.replaceChildren(style)
  const pending=[]
  for(const [i,page] of [null,...pages].entries()){
    const panel=doc.createElement("section")
    doc.body.append(panel)
    const canvas=document.createElement("canvas")
    let box
    await drawSheet(canvas,details,page,i,pages.length+1,1680,b=>{box=b})
    const place=(src,x,y,w,h)=>{
      const image=doc.createElement("img")
      image.style.cssText=`left:${x/8.4}%;top:${y/11.88}%;width:${w/8.4}%;height:${h/11.88}%`
      image.src=src
      panel.append(image)
      pending.push(image.decode())
    }
    place(canvas.toDataURL(),0,0,840,1188)
    if(box)place(page.vectorUrl||page.url,box.x,box.y,box.w,box.h)
  }
  await Promise.all(pending)
  frame.contentWindow.print()
}

export default function DrawingSet({design,published,details,close,publish}){
  const building=useMemo(()=>buildingSchedule(design.plan),[design.plan])
  const options=drawingOptions(building)
  const [selected,choose]=useState(()=>published.length?published.flatMap(p=>p.members||[sheetKey(p)]):options.filter(o=>o.type==="plan").map(o=>o.key))
  const [pair,pairUp]=useState(()=>!published.some(p=>p.members?.length===1&&options.find(o=>o.key===p.drawingKey)?.type==="elevation"))
  const sheets=sheetList(options,selected,pair)
  const [pages,setPages]=useState([])
  const [index,go]=useState(0)
  const [busy,status]=useState("")
  const [error,warn]=useState("")
  const host=useRef(null),frame=useRef(null),urls=useRef(new Set())
  useEffect(()=>{
    const pool=urls.current
    return ()=>pool.forEach(url=>URL.revokeObjectURL(url))
  },[])
  function reset(){
    urls.current.forEach(url=>URL.revokeObjectURL(url))
    urls.current.clear()
    setPages([]);go(0);warn("")
  }
  async function run(label,action){
    status(label);warn("")
    try{await action()}catch(e){warn(e.message||"Could not prepare the drawing set.")}
    finally{status("")}
  }
  async function prepare(){
    reset()
    await document.fonts.ready
    const output=[]
    for(const sheet of sheets){
      status(`Preparing ${output.length+1} / ${sheets.length} · ${sheet.title}`)
      const page=await capture(host.current,building,design,sheet)
      urls.current.add(page.url)
      if(page.vector){page.vectorUrl=URL.createObjectURL(page.vector);urls.current.add(page.vectorUrl)}
      output.push(page)
    }
    setPages(output);go(1)
  }
  const ready=pages.length>0
  return <dialog aria-label="Drawing set" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={e=>{e.preventDefault();if(!busy)close()}}
    className="m-auto max-h-[94dvh] w-[min(96vw,1120px)] rounded-2xl bg-white p-4 text-sm text-slate-900 backdrop:bg-slate-950/40 sm:p-6">
    <div className="flex items-start justify-between border-b border-slate-200 pb-4">
      <div><div className="text-xs font-semibold uppercase tracking-widest text-[#ab3218]">Smart Form · {design.name}</div>
        <h2 className="mt-1 font-serif text-3xl">Drawing set</h2></div>
      <button className={btn} aria-label="Close drawing set" disabled={!!busy} onClick={close}><X size={16}/></button>
    </div>
    <div className="mt-4 grid gap-5 md:grid-cols-[280px_1fr]">
      <fieldset disabled={!!busy} className="space-y-3">
        <div className="flex items-center gap-3"><strong className="mr-auto">{sheets.length} drawing sheets</strong>
          <button onClick={()=>{reset();choose(options.map(o=>o.key))}}>All</button><button onClick={()=>{reset();choose([])}}>Clear</button></div>
        {["plan","roof","elevation","model","areas"].map(type=><div key={type} className="border-t border-slate-100 pt-2">
          {options.filter(o=>o.type===type).map(o=><label key={o.key} className="flex cursor-pointer items-center gap-2 py-1">
            <input type="checkbox" className="accent-[#ab3218]" checked={selected.includes(o.key)} onChange={e=>{reset();choose(e.target.checked?[...selected,o.key]:selected.filter(k=>k!==o.key))}}/>{o.title}
          </label>)}
          {type==="elevation"&&<label className="mt-1 flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={pair} onChange={e=>{reset();pairUp(e.target.checked)}}/>Two elevations per sheet</label>}
        </div>)}
        <button className={primary+" w-full"} disabled={!sheets.length||ready} onClick={()=>run("Preparing…",prepare)}>Preview set</button>
        <p className="text-xs leading-5 text-slate-500">A4 · Fit to page · Concept drawings only. {building.issues.length} Smart Checks to review.</p>
      </fieldset>
      <div className="min-w-0 rounded-xl bg-stone-100 p-4">
        {ready?<><div className="mb-3 flex items-center justify-between gap-2 text-xs">
          <button className={btn} aria-label="Previous sheet" disabled={!index} onClick={()=>go(index-1)}><ChevronLeft size={15}/></button>
          <strong>{index+1} / {pages.length+1} · {pages[index-1]?.title||"Cover"}</strong>
          <button className={btn} aria-label="Next sheet" disabled={index===pages.length} onClick={()=>go(index+1)}><ChevronRight size={15}/></button>
        </div><Proof details={details} sheet={pages[index-1]} index={index} count={pages.length+1}/></>:
        <div className="flex min-h-64 h-full flex-col items-center justify-center gap-3">
          <h3 className="font-serif text-2xl">{busy||"Sheet order"}</h3>
          {sheets.map((s,i)=><div key={s.key} className="flex w-full max-w-sm gap-4 border-b border-stone-200 py-1"><span className="font-mono text-[#ab3218]">{String(i+2).padStart(2,"0")}</span>{s.title}</div>)}
          {!sheets.length&&<p>Select drawings to prepare a preview.</p>}
        </div>}
      </div>
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 text-xs">
      <p className="mr-auto max-w-sm leading-5 text-slate-600">{!publish?"Local preview · Publishing disabled.":"Publishing updates this option’s selected sheets. Omitted sheets stay in Media, excluded from the PDF. Final numbering follows the Design Concept order."}</p>
      {ready&&<>
        <button className={btn} disabled={!!busy} onClick={()=>run("Preparing print…",()=>printSet(frame.current,details,pages))}>Print / Save as PDF</button>
        <button className={btn} disabled={!!busy} onClick={()=>run("Creating PDF…",()=>downloadConcept(details,pages))}>Download PDF</button>
        {publish&&<button className={primary} disabled={!!busy} onClick={()=>run("Publishing…",async()=>{await publish(design,pages.map(({key,title,type,members,file})=>({key,title,type,members,file})));close()})}>Add to Design Concept</button>}
      </>}
    </div>
    {ready&&<p className="mt-2 text-right text-xs text-slate-500">Print uses vector artwork where supported. Downloads and Design Concept use high-resolution images.</p>}
    <p role="status">{busy}</p>{error&&<p role="alert" className="text-red-700">{error}</p>}
    <div ref={host} aria-hidden="true" className="pointer-events-none fixed top-0 left-[-5000px] w-[1200px]" />
    <iframe ref={frame} title="Print drawing set" className="fixed top-0 left-[-5000px] h-px w-px"/>
  </dialog>
}
