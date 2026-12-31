"use client"

import { FurnitureControls, FurnitureDrawing, FurnitureLabel } from "./RoomFurniture"
import FreeformPlan from "./FreeformPlan"
import { useRef, useState } from "react"
import { OpeningEditor, OpeningLayer } from "./PlanOpenings"
import { resolveOpenings } from "../../lib/planOpenings.mjs"
import { DoorOpen, MoveHorizontal, BedDouble, Ruler, Undo2, Trash2, Lock, LockOpen, SlidersHorizontal, MousePointer2, Plus, ArrowLeftRight, Scan } from "lucide-react"
import { furnishSocial } from "../../lib/socialFurniture.mjs"
import { kitchenLayout } from "../../lib/kitchenLayout.mjs"
import { movePavilion, serviceBay, slideLink, moveLounge, removeRoom, addBay, addGuestWC, resizeLink, alternatives, dragBox, editRoom, evaluate, exchange, fits, mirrorSocial } from "../../lib/layoutEditor.mjs"
import { pavilionDoors } from "../../lib/pavilionDoors.mjs"
import { bathroomLayout } from "../../lib/bathroomLayout.mjs"
import { furnish } from "../../lib/bedroomFurniture.mjs"
import { pavilionEdges, withWalls } from "../../lib/layoutWalls.mjs"
import { concept, options } from "../../lib/hoedspruitPlans.mjs"

const tones = { Social:"#f6e5d8", Private:"#e4ebef", Service:"#e7e1d6", Passage:"#fff" }
const dimension = n => mm(n) + " mm"
const area = n => (Math.round(n*100+1e-8)/100).toFixed(2) + " m²"

const mm = value => String(Math.round(value*1000))

// Run all four chains in local horizontal coordinates, rotating vertical text
// to read from the right of the sheet. Merge coincident partition lines.
function DimensionChain({points, transform, side=-1, overall=false}) {
  const marks = [...new Set(points.map(n=>Math.round(n*1e6)/1e6))].sort((a,b)=>a-b)
  if (marks.length<2) return null
  const first=marks[0], last=marks.at(-1)
  function line(stops,offset) {
    const y=side*offset
    return <g>
      <path stroke="#65737b" strokeWidth=".016" d={`M${first-.12} ${y}H${last+.12}`}/>
      {stops.map((n,i)=>{
        const span=n-stops[i-1]
        return <g key={n}>
          <path stroke="#94a0a6" strokeWidth=".014" d={`M${n} ${side*(offset>.9?.82:.13)}V${y+side*.16}`}/>
          <path stroke="#263741" strokeWidth=".035" d={`M${n-.085} ${y+.085}l.17 -.17`}/>
          {i>0 && span>.54 && <text x={n-span/2} y={y+(side<0?-.14:.35)}
            fontSize={Math.min(offset>.9?.31:.28,span*.36)}>{mm(span)}</text>}
        </g>
      })}
    </g>
  }
  return <g transform={transform} fill="#34444c" textAnchor="middle" style={{fontVariantNumeric:"tabular-nums"}}>
    {line(marks,.57)}
    {overall && marks.length>2 && line([first,last],1.29)}
  </g>
}

function Dimensions({plan}) {
  const {boxes,minX:x,minY:y,width:w,depth:h}=plan
  const near=(a,b)=>Math.abs(a-b)<1e-5
  const horizontal = list=>list.flatMap(b=>[b.x,b.x+b.w])
  const vertical = list=>list.flatMap(b=>[-b.y,-b.y-b.h])
  const top = boxes.filter((b,i)=>near(plan.source[i].y,plan.clearY))
  const bottom = boxes.filter((b,i)=>near(plan.source[i].y+plan.source[i].h,plan.clearBottom))
  const right = boxes.filter((b,i)=>near(plan.source[i].x+plan.source[i].w,plan.clearRight))
  if (plan.perpendicular) {
    const social=boxes.filter((_,i)=>plan.source[i].y>=0)
    const link=boxes.find(b=>b.type==="link")
    return <>
      <DimensionChain points={[x,x+w,...horizontal(top)]} transform={`translate(0 ${y})`} overall/>
      <DimensionChain points={[Math.min(...bottom.map(b=>b.x))-.15,...horizontal(bottom),Math.max(...bottom.map(b=>b.x+b.w))+.15]} transform={`translate(0 ${y+h})`} side={1} overall/>
      <DimensionChain points={[-y,-y-.15,-y-plan.pavilionWidth+.15,-link.y,-link.y-link.h,...vertical(social),-y-h]} transform={`translate(${x} 0) rotate(-90)`} overall/>
      <DimensionChain points={vertical(right)} transform={`translate(${x+w} 0) rotate(-90)`} side={1}/>
    </>
  }
  const connector=boxes.find(b=>b.type==="link")
  const breaks = connector ? [-y,-y-.15,-y-plan.pavilionWidth+.15,...vertical([connector]),-y-h+plan.pavilionWidth-.15,-h-y+.15,-h-y] :
    [-y,-y-h,...vertical(boxes.filter(b=>near(b.x,x+.15)))]
  return <>
    <DimensionChain points={[x,x+w,...horizontal(top)]} transform={`translate(0 ${y})`} overall/>
    <DimensionChain points={plan.pavilionWidth ? [Math.min(...bottom.map(b=>b.x))-.15,...horizontal(bottom),Math.max(...bottom.map(b=>b.x+b.w))+.15] : horizontal(bottom)} transform={`translate(0 ${y+h})`} side={1} overall={!!plan.pavilionWidth}/>
    <DimensionChain points={breaks} transform={`translate(${x} 0) rotate(-90)`} overall/>
    <DimensionChain points={vertical(right)} transform={`translate(${x+w} 0) rotate(-90)`} side={1}/>
  </>
}

function Drawing({dragging,edit,draft,wingMode,placements,place,plan,furniture,clearances,title,dimensions,selected,locked,start,move,end,ghost}) {
  const {boxes,doors,minX:x,minY:y,width:w,depth:h} = plan
  const ink = "#24313a"
  const width=w+3.6, height=h+4.35
  return <svg onPointerMove={move} onPointerUp={end} onPointerCancel={end} role="group" aria-label={title + " schematic floor plan"} viewBox={plan.frame || [x-2.05,y-1.98,width,height].join(" ")}

    className="mx-auto block h-[420px] w-full min-w-[610px] select-none lg:h-[485px]">
    {dimensions && <Dimensions plan={plan}/>}
    {plan.envelopes.map((r,i)=><rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={ink}/>)}
    {boxes.map((b,i) => <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h}
      fill={tones[b.zone]} data-lining={b.lining}/>)}
    {doors.map(({x,y,len,vertical,thickness},i)=><path key={i} stroke={thickness<.001?tones.Social:"#fff"} strokeWidth={thickness+.018}
      d={vertical ? `M${x} ${y-len/2}v${len}` : `M${x-len/2} ${y}h${len}`}/>)}
    {doors.map(({swing,len,thickness},i)=>swing && (
      <g key={i} data-door={swing.id} transform={`matrix(${swing.matrix.join(" ")})`}
        fill="none" stroke={selected===swing.id?"#c43b17":ink} pointerEvents="none">
        <path d={`M0 0v${-thickness} M${len} 0v${-thickness}`} strokeWidth=".045"/>
        <path d={`M${len} 0 A${len} ${len} 0 0 1 0 ${len}`} strokeWidth=".022" opacity=".78"/>
        <path d={`M0 0v${len}`} strokeWidth=".05"/>
      </g>
    ))}
    {boxes.filter(b=>b.id===selected).map(b=><rect key={b.id} pointerEvents="none"
      x={b.x} y={b.y} width={b.w} height={b.h} fill="#ff5b3614" stroke="#ff5b36" strokeWidth=".075"/>)}
    {plan.route && <g pointerEvents="none" fill="none">
      <polyline data-route="900" points={plan.route.map(p=>[p.x,p.y].join(",")).join(" ")}
        stroke="#128579" strokeWidth=".9" opacity=".13" strokeLinejoin="miter"/>
      <polyline points={plan.route.map(p=>[p.x,p.y].join(",")).join(" ")}
        stroke="#13766b" strokeWidth=".036" strokeDasharray=".12 .09"/>
    </g>}
    {Object.entries(furniture).map(([id,layout])=>
      <FurnitureDrawing key={id} layout={layout} clearances={clearances && selected===id}/>)}
    {boxes.map((b,i)=>{
      const layout=furniture[b.id]
      if (layout?.placement) return <FurnitureLabel key={i} b={b} layout={layout} doors={doors}/>
      const rotate = b.h > b.w && b.w < 2.7 && b.type!=="halfBaths"
      const name = b.type==="halfBaths" ? "WC" : b.type==="bath" ? "Shared bath" : b.name.replace(" room","")
      const length=rotate?b.h:b.w
      const size = Math.min(.34,length*1.55/Math.max(name.length,7),(rotate?b.w:b.h)*.3)
      const door=doors.find(d=>d.swing && d.swing.id===b.id)
      const wc=door && b.type==="halfBaths"
      const offset=door && ["halfBaths","Scullery","suiteBath"].includes(b.type) ?
        (door[door.vertical?"y":"x"] < (door.vertical?b.y+b.h/2:b.x+b.w/2) ? 1 : -1) *
        (wc ? Math.min(b.h*.28,door.len*.56) : .34) : 0
      const shift=door && ["bath","suiteBath"].includes(b.type) ? door.swing.side*.38 : 0
      return <g key={i} textAnchor="middle" fill={ink} transform={`translate(${b.x+b.w/2+(door?.vertical?shift:offset)} ${b.y+b.h/2+(door?.vertical?offset:shift)}) rotate(${rotate?-90:0})`}>
        <text fontSize={size} y={-size*.2} fontWeight={b.zone==="Passage"?400:600}>{name}</text>
        <text fill="#465964" fontSize={size*.81} y={size*1.05}>{area(b.area).replace(/\.?0+ m²$/, " m²")}</text>
      </g>
    })}
    <g transform={`translate(${x} ${y+h+2.03})`} fill={ink}>
      <path d="M0 0h1v.1H0zM2 0h1v.1H2zM4 0h1v.1H4z"/>
      <path d="M0 .1H5" stroke={ink} strokeWidth=".02"/>
      <text x="5.2" y=".15" fontSize=".29">5000 mm</text>
    </g>
    {pavilionEdges(plan).map(({room,d},i)=><path key={i} d={d} data-wall={room.y>=0?"social":"sleeping"}
      fill="none" stroke="transparent" strokeWidth=".48" className="touch-none cursor-ew-resize hover:stroke-[#ff5b3633]"
      onPointerDown={e=>start(e,room,false,true)}>
      <title>Drag exterior wall to move pavilion</title>
    </path>)}
    {boxes.map((b,i)=>b.type==="link" && <rect key="connector" x={b.x} y={b.y} width={b.w} height={b.h}
      data-link="primary" pointerEvents={wingMode?"none":"auto"} fill="transparent" className="touch-none cursor-ew-resize hover:fill-[#ff5b3614]"
      onPointerDown={e=>start(e,plan.source[i],false)}><title>Drag link sideways</title></rect>)}
    {boxes.filter(b=>b.id).map(b=><g key={b.id}>
      <rect x={b.x} y={b.y} width={b.w} height={b.h}
        fill="transparent"
        data-room={b.id} onPointerDown={e=>start(e,plan.source[boxes.indexOf(b)],false)}
        className={wingMode?"touch-none cursor-ew-resize":locked.includes(b.id)?"cursor-pointer":"touch-none cursor-grab active:cursor-grabbing"} />
      {locked.includes(b.id) && <g transform={`translate(${b.x+.14} ${b.y+.16})`} pointerEvents="none">
        <path d="M.04 .14V.08a.08 .08 0 0 1 .16 0v.06" stroke={ink} strokeWidth=".04" fill="none"/>
        <rect y=".13" width=".24" height=".18" rx=".03" fill={ink}/>
      </g>}
    </g>)}
    {boxes.map((room,i)=>{
      const placement=furniture[room.id]?.placement
      const b=placement?.island?.projection ? placement.island.box : placement?.chairs
      if (!b) return null
      return <rect key={room.id} x={b.x} y={b.y} width={b.w} height={b.h} fill="transparent"
        className="touch-none cursor-grab" onPointerDown={e=>start(e,plan.source[i],false)}/>
    })}
    {boxes.filter(b=>b.id && b.id===selected && !locked.includes(b.id)).map(b=>
      <circle key={b.id} data-resize={b.id} cx={b.x+b.w} cy={b.y+b.h} r=".21" fill="#ff5b36" stroke="white" strokeWidth=".05"
        className="touch-none cursor-nwse-resize" onPointerDown={e=>start(e,plan.source[boxes.indexOf(b)],true)} />)}
    {ghost?.links?.map(b=><rect key={b.type} pointerEvents="none" x={b.x} y={b.y} width={b.w} height={b.h} fill="#ff5b361a" stroke="#ff5b36" strokeWidth=".05" strokeDasharray=".14 .09"/>)}
    {ghost && <rect pointerEvents="none" x={ghost.x} y={ghost.y} width={Math.max(.1,ghost.w)} height={Math.max(.1,ghost.h)}
      stroke={ghost.ok?"#ff5b36":"#b91c1c"} strokeWidth=".07" fill={ghost.ok?"#ff5b3626":"#b91c1c30"} />}
    {placements.map(({x,y,label},i)=><g key={label} role="button" tabIndex={0}
      aria-label={label} transform={`translate(${x} ${y})`} className="cursor-pointer"
      onClick={()=>place(i)} onKeyDown={e=>{if (["Enter"," "].includes(e.key)) {e.preventDefault();place(i)}}}>
      <title>{label}</title>
      <circle r=".54" fill="#c43b17" stroke="white" strokeWidth=".07"/>
      <path d="M-.23 0H.23M0 -.23V.23" stroke="white" strokeWidth=".08"/>
    </g>)}
    <OpeningLayer dragging={dragging} locked={locked} plan={plan} edit={edit} draft={draft}/>
  </svg>
}

function Tool({icon:Icon,label,children,...props}) {
  return <button type="button" title={label} aria-label={label}
    className="inline-flex h-9 min-w-9 items-center justify-center gap-2 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-white hover:text-slate-950 disabled:opacity-35 aria-pressed:bg-white aria-pressed:text-[#ab3218] aria-pressed:shadow-sm"
    {...props}><Icon size={17} strokeWidth={1.75}/>{children}</button>
}

export default function HoedspruitPlans({rooms:scheduled}) {
  const rooms = scheduled.filter(r=>r.zone!=="Outdoor")
  const [showFurniture,toggleFurniture]=useState(true)
  const [clearances,setClearances]=useState(false)
  const [dimensions,setDimensions] = useState(true)
  const choice = 2 // Twin pavilions
  const [drafts,setDrafts] = useState({})
  const [selected,select] = useState("")
  const [editing,setEditing]=useState(false)
  const [draft,edit]=useState(null)
  const [wingMode,setWingMode]=useState(false)
  const [travel,setTravel]=useState(null)
  const [ghost,preview] = useState(null)
  const [message,notify] = useState("")
  const drag = useRef(null)
  const [absorb,setAbsorb] = useState(true)
  const [linen,setLinen] = useState(false)
  const [showLayout,setShowLayout]=useState(false)
  const [adding,setAdding]=useState("")
  const [freeform,setFreeform]=useState(false)
  const [perpendicular,orient]=useState(false)
  const original = concept(rooms,choice,absorb,linen,perpendicular)
  const key = JSON.stringify([choice,absorb,linen,rooms.map(r=>[r.id,r.width,r.length])])
  const history = drafts[key] || []
  const current = history.at(-1) || {locked:[]}
  const {locked} = current
  // Only the social wing has orientation-specific coordinates.
  const social=current.wings?.[perpendicular] ?? original?.boxes.filter(b=>b.y>=0)
  const combined=current.shared ? [...social,...current.shared] : original?.boxes
  const sliding=useRef(false)
  const [shift,setShift]=useState(null)
  function shifted(change) {
    const base=current.settings || {}
    if(!change) return base
    const {opening,id,position}=change
    if(opening) return {...base,openings:base.openings.map(o=>o.id===opening.id?opening:o)}
    return {...base,[id]:{...base[id],position}}
  }
  const settings=shifted(shift)
  const dragging={enabled:!wingMode && !adding,change:shift,preview:setShift,
    commit:change=>save(boxes,locked,shifted(change))}
  const offsetMm=perpendicular ? (settings.offsetMm ?? 0) : 0
  // Fit the shared connector to the receiving wall when its orientation changes.
  const boxes=combined && (slideLink(combined,0,locked,offsetMm/1000) || combined)
  const project=next=>withWalls({...original,...evaluate(next),offsetMm})
  const shown=travel?.next ?? boxes
  const clear = original && {...original,...evaluate(shown),offsetMm:travel?.offsetMm ?? offsetMm}
  const plan = clear && {...withWalls(clear),source:shown,frame:travel?.frame,clearY:clear.minY,
    clearBottom:clear.minY+clear.depth,clearRight:clear.minX+clear.width}
  const items=settings.openings||[]
  if (plan) {
    plan.doors=pavilionDoors(plan,settings)
    resolveOpenings(plan,items)
  }
  const furniture={}
  if (plan && showFurniture) for (const b of plan.boxes) {
    if (b.type==="kitchens") furniture[b.id]=kitchenLayout(b,plan.doors,settings[b.id]?.furniture)
    if (["suiteBath","bath","halfBaths"].includes(b.type)) furniture[b.id]=bathroomLayout(b,plan.doors,settings[b.id]?.furniture)
    if (b.type==="bed" || b.type==="main") furniture[b.id]=furnish(b,plan.doors,settings[b.id]?.furniture)
  }
  if (plan && showFurniture) furnishSocial(plan,furniture,settings)
  const layout=furniture[selected]
  const lounge=Object.values(furniture).find(f=>f.sofa)
  const showRoute=clearances && (layout?.kitchen || layout?.social) && lounge?.checked
  if (showRoute) plan.route=lounge.placement?.path
  function adjustFurniture(change) {
    const old=settings[selected] || {}
    save(boxes,locked,{...settings,[selected]:{...old,furniture:{...old.furniture,index:0,...change}}})
  }
  const door=plan?.doors.find(d=>!d.opening && d.swing && d.swing.id===selected)
  function adjustDoor(change) {
    save(boxes,locked,{...settings,[selected]:{...settings[selected],far:door.swing.far,position:door.swing.position,...change}})
  }
  const room = boxes?.find(b=>b.id && b.id===selected)
  const finished = plan?.boxes.find(b=>b.id && b.id===selected)
  const fixed = locked.includes(selected)
  const action = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:border-slate-400 disabled:opacity-40"
  function withinSpan(next) {
    const connector=next.find(b=>b.type==="link")
    return next.every(r=>{
      if (!r.id) return true
      if (r.linkOnly) return r.y>=-connector.h-1e-6 && r.y+r.h<=1e-6
      if (r.type==="living" && next.some(b=>b.automatic)) return true
      const source=original.boxes.find(b=>r.type==="Scullery"?b.type==="kitchens":b.id===r.id)
      if (perpendicular && source?.y>=0) {
        const left=original.boxes[0].x
        return r.y>=0 && r.x>=left-1e-6 && r.x+r.w<=left+original.pavilionWidth+1e-6
      }
      const base = (source?.y ?? -1)<0 ? -connector.h-original.pavilionWidth : 0
      return r.y>=base-1e-6 && r.y+r.h<=base+original.pavilionWidth+1e-6
    })
  }
  function save(next, pins=locked, doorSettings=settings, replaceLast=false) {
    if (!withinSpan(next)) return notify("Keep rooms within the shared pavilion width. Adjust the schedule to change the span.")
    if (next.some(b=>pins.includes(b.id) && boxes.some(r=>r.id===b.id && ["x","y","w","h"].some(k=>Math.abs(b[k]-r[k])>1e-6)))) return notify("Unlock affected rooms before moving them.")
    if (!fits(next)) return notify("Check for overlapping rooms or dimensions outside 800–50,000 mm.")
    const wings={...current.wings,[perpendicular]:next.filter(b=>b.y>=0)}
    const shared=next.filter(b=>b.y<0)
    const sc=next.find(b=>b.type==="Scullery")
    if (next===original.boxes) delete wings[!perpendicular]
    else if (!!sc!==boxes.some(b=>b.type==="Scullery")) {
      const other=wings[!perpendicular] ?? concept(rooms,choice,absorb,linen,!perpendicular).boxes.filter(b=>b.y>=0)
      const kitchen=next.find(b=>b.type==="kitchens")
      const side=sc && ((perpendicular?sc.x<kitchen.x:sc.y<kitchen.y)?"first":"last")
      const updated=serviceBay([...other,...shared],!perpendicular,side)
      if (!updated) return notify("Check the service bay in the other orientation.")
      wings[!perpendicular]=updated.filter(b=>b.y>=0)
    }
    // Rebuild a detached lounge in the other orientation using the same gap.
    const lounge=next.find(b=>b.type==="living")
    const previous=boxes.find(b=>b.type==="living")
    const detached=next.some(b=>b.automatic)
    if (!drag.current?.wing && next!==original.boxes && (detached || boxes.some(b=>b.automatic)) && lounge.x!==previous.x) {
      const other=wings[!perpendicular] ?? concept(rooms,choice,absorb,linen,!perpendicular).boxes.filter(b=>b.y>=0)
      const old=other.find(b=>b.type==="living")
      const dining=other.find(b=>b.type==="dining")
      const from=next.find(b=>b.type==="dining")
      const gap=detached ? Math.max(from.x-lounge.x-lounge.w,lounge.x-from.x-from.w) : 0
      const left=perpendicular ? old.x<dining.x : lounge.x<from.x
      const x=!perpendicular && !detached ? dining.x : left ? dining.x-old.w-gap : dining.x+dining.w+gap
      const target=slideLink([...other,...shared],0,pins) || [...other,...shared]
      const result=moveLounge(target,{...old,x},!perpendicular,perpendicular?0:(doorSettings.offsetMm ?? 0)/1000)
      if (result) wings[!perpendicular]=result.filter(b=>b.y>=0)
    }
    if (next.some(b=>b.automatic) && evaluate(next).disconnected.length)
      return notify("Keep both ends of the lounge link connected.")
    const entry={wings,shared,locked:pins,settings:doorSettings}
    setDrafts({...drafts,[key]:[...history.slice(-39,replaceLast ? -1 : undefined),entry]})
    notify("")
  }
  function replace(b) {
    if (locked.includes(b.id)) return
    const next = editRoom(boxes,b,locked)
    if (!next) return notify("The wing cannot resize without moving a locked room or losing access. Check the dimensions and locks.")
    save(next)
  }
  function start(e,b,resize,exterior=false) {
    if (!e.isPrimary || e.button!==0) return
    setAdding("")
    if (wingMode || exterior) {
      if (b.linkOnly || b.type==="link") return notify("Drag a room in either pavilion. The link stays fixed.")
      const social=b.y>=0
      if (!movePavilion(boxes,social,0,perpendicular,offsetMm,locked))
        return notify("Check room locks and connections before moving this pavilion.")
      const svg=e.currentTarget.ownerSVGElement
      svg.setPointerCapture(e.pointerId)
      drag.current={wing:true,social,x:e.clientX,scale:svg.getScreenCTM().a,id:e.pointerId,key,frame:svg.getAttribute("viewBox")}
      notify("")
      return
    }
    select(b.id || "")
    notify("")
    if (locked.includes(b.id)) return
    const svg = e.currentTarget.ownerSVGElement
    svg.setPointerCapture(e.pointerId)
    drag.current = { b,resize,x:e.clientX,y:e.clientY,scale:svg.getScreenCTM().a,id:e.pointerId,key }
  }
  function move(e) {
    const d=drag.current
    if (!d || d.id!==e.pointerId || d.key!==key) return
    if (d.wing) {
      d.result=movePavilion(boxes,d.social,(e.clientX-d.x)/d.scale,perpendicular,offsetMm,locked)
      setTravel(d.result && {...d.result,frame:d.frame})
      return
    }
    const dx=e.clientX-d.x, dy=e.clientY-d.y
    if (Math.hypot(dx,dy)<4) { d.next=null; d.swap=null; preview(null); return }
    if (d.b.type==="link") {
      if (boxes.some(b=>b.type==="spine")) return notify("Reconnect the lounge before moving the main link.")
      const next=slideLink(boxes,dx/d.scale,locked,offsetMm/1000)
      d.next=next?.find(b=>b.type==="link")
      d.swap=next
      if (next) preview({...project(next).boxes[boxes.indexOf(d.b)],ok:true})
      else notify("Check the link position and guest WC lock.")
      return
    }
    d.next=dragBox(boxes.filter(b=>!b.automatic),d.b,dx/d.scale,dy/d.scale,d.resize)
    const point = new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse())
    const target=boxes[plan.boxes.findIndex(r=>point.x>r.x && point.x<r.x+r.w && point.y>r.y && point.y<r.y+r.h)]
    // A deliberate drop on another social room takes precedence over detaching.
    if (!d.resize && target && target!==d.b && target.zone==="Social" && d.b.zone==="Social") {
      const swap=exchange(boxes,d.b,target,locked)
      if (swap && withinSpan(swap)) {
        d.swap=swap
        preview({...project(swap).boxes[boxes.indexOf(d.b)],ok:true})
        return
      }
    }
    if (d.b.type==="living" && !d.resize) {
      d.swap=null
      d.next.y=d.b.y
      const dining=boxes.find(b=>b.type==="dining")
      if (perpendicular && Math.abs(d.next.x-dining.x)<.3) d.next.x=dining.x
      if (perpendicular && Math.abs(d.next.x-dining.x)>.3 && Math.abs(d.next.x-dining.x)<dining.w+.8)
        d.next.x=dining.x+Math.sign(d.next.x-dining.x)*(dining.w+.8)
      if (!perpendicular && !boxes.some(b=>b.automatic) && Math.abs(dx)<Math.abs(dy)) {
        d.next=null
        preview(null)
        return
      }
      const next=moveLounge(boxes,d.next,perpendicular,offsetMm/1000)
      if (next) {
        d.swap=next
        const projected=project(next)
        preview({...projected.boxes.find(b=>b.id===d.b.id),ok:true,links:projected.boxes.filter(b=>b.automatic)})
        return
      }
      d.swap=null
      d.next=null
      preview({...plan.boxes[boxes.indexOf(d.b)],x:d.b.x+dx/d.scale,ok:false})
      return
    }
    const candidate=editRoom(boxes,d.next,locked)
    const ok= candidate && fits(candidate) && withinSpan(candidate)
    d.swap= !ok && !d.resize && !locked.includes(target?.id) && exchange(boxes,d.b,target,locked)
    const i=boxes.indexOf(d.b)
    const b=d.swap?.[i] || candidate?.[i] || d.next
    if (d.swap || ok) {
      const next=d.swap || candidate
      preview({...project(next).boxes[i],ok:true})
    } else preview({...b,x:b.x+plan.boxes[i].x-d.b.x,y:b.y+plan.boxes[i].y-d.b.y,ok:false})
  }
  function end(e) {
    const d=drag.current
    if (!d || d.id!==e.pointerId) return
    if (d.wing) {
      if (e.type==="pointerup" && d.key===key && d.result?.distance) {
        const updated=d.social && perpendicular ? {...settings,offsetMm:d.result.offsetMm} : settings
        save(d.result.next,locked,updated)
      }
      setTravel(null)
      drag.current=null
      return
    }
    if (e.type==="pointerup" && !d.next && ghost && !ghost.ok) notify("Leave at least 800 mm for a straight link or return the lounge to the wing.")
    if (e.type==="pointerup" && d.next && d.key===key) { if (d.swap) save(d.swap); else replace(d.next) }
    drag.current=null
    preview(null)
  }
  function regenerate() {
    const variants=alternatives(boxes,locked)
    if (!variants.length) return notify("No connected alternative fits. Unlock a room or undo your last move.")
    save(variants[history.length % variants.length])
  }
  const [title,copy] = perpendicular
    ? ["Perpendicular pavilions","The social wing runs perpendicular to the bedroom wing. Swap the kitchen and lounge to change where the link opens."]
    : options[choice]
  const card = "rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
  const header=<>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-bold">{freeform?"Smart Form floor plan":"Pavilion floor plan"}</h3>
      <div role="group" aria-label="Layout mode" className="flex rounded-xl bg-slate-100 p-1">
        {["Parallel","Perpendicular","Smart Form"].map((label,i)=><button key={label} type="button"
          aria-pressed={i===2?freeform:!freeform && perpendicular===Boolean(i)}
          className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-[#ab3218] aria-pressed:shadow-sm"
          onClick={()=>{edit(null);setTravel(null);setAdding("");setFreeform(i===2);if(i!==2) orient(Boolean(i));select("");notify("");preview(null);drag.current=null}}>{label}</button>)}
      </div>
    </div>
    <div hidden={!freeform}><FreeformPlan/></div>
  </>
  if (!plan || original.boxes.some(b=>b.zone !== "Passage" && b.type!=="linen" && (Math.min(b.w,b.h)<.82 || Math.max(b.w/b.h,b.h/b.w)>4.5))) {
    return <div className={card}>{header}<p hidden={freeform}>The Pavilion uses the original Hoedspruit room list and proportions. Check the example room dimensions.</p></div>
  }
  const swaps = room && !fixed ? boxes.flatMap(b=>{
    const next=exchange(boxes,room,b,locked)
    return next && withinSpan(next) ? [{id:b.id,name:b.type==="bath"?"Shared bath":b.name,next}] : []
  }) : []
  // Keep the full link within the lounge gable, with a 300 mm return.
  const link=boxes.find(b=>b.type==="link")
  const limit=Math.floor(((original.pavilionWidth-link.w)/2-.3)*20)*50
  const pinned=boxes.some(b=>b.type==="spine" || (b.y>=0 && locked.includes(b.id)))
  const offsetText=offsetMm ? Math.abs(offsetMm)+" mm "+(offsetMm<0?"left":"right") : "Centred"
  function shiftWing(value) {
    const host=boxes.find(b=>b.zone==="Social" && Math.abs(b.y)<1e-6)
    const left=host?.x+value/1000
    if (!host || left>link.x || left+host.w<link.x+link.w)
      return notify("Keep the full link connected to the social wing.")
    save(boxes,locked,{...settings,offsetMm:value},sliding.current==="moving")
    if (sliding.current) sliding.current="moving"
  }
  function resizeConnector(axis,input) {
    const value=input.valueAsNumber/1000
    input.value=mm(link[axis])
    if (value===link[axis]) return
    if (axis==="w" && boxes.some(b=>b.type==="spine")) return notify("Reconnect the lounge before resizing the main link width.")
    const width=axis==="w"?value:link.w
    const length=axis==="h"?value:link.h
    const dining=boxes.find(b=>b.type==="dining")
    const maxWidth=perpendicular ? original.pavilionWidth-.6-2*Math.abs(offsetMm)/1000 : dining.w
    if (!Number.isFinite(value) || width<.9 || width>maxWidth+1e-6 || length<1.2 || length>6)
      return notify(`Use a link width of 900–${mm(maxWidth)} mm and length of 1200–6000 mm. Check the wing offset.`)
    const next=resizeLink(boxes,width,length,locked)
    if (!next) return notify("Check room locks and the passage connection before resizing the link.")
    save(next)
  }
  const hasWC=boxes.some(b=>b.linkOnly)
  const placements=[]
  const hasScullery=boxes.some(b=>b.type==="Scullery")
  const kitchenLocked=locked.includes(boxes.find(b=>b.type==="kitchens").id)
  if (adding==="Scullery" && !kitchenLocked) {
    const kitchen=plan.boxes.find(b=>b.type==="kitchens")
    for (const side of ["first","last"]) {
      const next=serviceBay(boxes,perpendicular,side)
      if (!next) continue
      const fraction=side==="first"?.2:.8
      const label=perpendicular?(side==="first"?"left":"right"):(side==="first"?"top":"bottom")
      placements.push({next,label:"Scullery · "+label,x:kitchen.x+kitchen.w*(perpendicular?fraction:.5),
        y:kitchen.y+kitchen.h*(perpendicular?.5:fraction)})
    }
  } else if (adding==="halfBaths") {
    const finishedLink=plan.boxes[boxes.indexOf(link)]
    for (const side of ["left","right"]) {
      const next=addGuestWC(boxes,side,"pending")
      if (!next) continue
      const test=project(next)
      if (!bathroomLayout(test.boxes.at(-1),pavilionDoors(test)).placement) continue
      placements.push({next,label:"Guest WC "+side+" of link",
        x:finishedLink.x+(side==="left"?-.7:finishedLink.w+.7),y:finishedLink.y+finishedLink.h/2})
    }
  } else if (adding && adding!=="Scullery") {
    const hall=boxes.find(b=>b.zone==="Passage" && !b.type)
    boxes.forEach((b,i)=>{
      if (!["bed","bath","study","main"].includes(b.type) || b.x<hall.x-1e-6) return
      const next=addBay(boxes,adding,locked,"pending",b)
      if (next && withinSpan(next)) placements.push({next,label:"Insert before "+b.name,
        x:plan.boxes[i].x,y:plan.boxes[i].y+1})
    })
  }
  function place(index) {
    const id=adding==="Scullery"?"Scullery":crypto.randomUUID()
    save(placements[index].next.map(b=>b.id==="pending"?{...b,id}:b))
    setAdding("")
    select(id)
  }
  const net = plan.boxes.reduce((n,b)=>n+(b.zone!=="Passage"?b.area:0),0)
  const originalNet = rooms.reduce((n,r)=>n+(r.zone!=="Outdoor"?r.area:0),0)
  const total = plan.gross
  const removable=room && !fixed && (["bed","study","bath","halfBaths"].includes(room.type) || (room.type==="Scullery" && !kitchenLocked))
  function removeSelected() {
    const next=room.type==="Scullery"?serviceBay(boxes,perpendicular,null):removeRoom(boxes,room,locked)
    if (!next) return notify("The passage needs to reach the link. Check locked rooms and link width.")
    const updated={...settings}
    delete updated[room.id]
    if(updated.openings) updated.openings=items.filter(o=>!o.wall.startsWith(room.id+"-"))
    save(next,locked,updated)
    select("")
  }
  const changed = !!current.shared && (Object.keys(settings).length>0 || locked.length>0 || boxes.length!==original.boxes.length || boxes.some((b,i)=>b.id!==original.boxes[i].id || ["x","y","w","h"].some(k=>Math.abs(b[k]-original.boxes[i][k])>1e-6)))
  return <div className={card}>
    {header}
    <div hidden={freeform}>
    <div role="group" aria-label="Plan tools" className="mt-4 flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
      <label className="relative flex h-9 items-center gap-2 rounded-lg px-2 text-xs font-semibold hover:bg-white focus-within:ring-2">
        <MousePointer2 size={16}/>{room?.name || "Select room"}
        <select className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Select room" value={room?.id || ""} onChange={e=>{setEditing(false);setWingMode(false);setAdding("");select(e.target.value);notify("")}}>
          <option value="">Select a room</option>
          {boxes.filter(b=>b.id).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <label className="relative flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold hover:bg-white focus-within:ring-2">
        <Plus size={17}/>{({bed:"Bedroom",bath:"Bathroom",study:"Study",Scullery:"Scullery",halfBaths:"Guest WC"})[adding] || "Add room"}
        <select aria-label="Add room" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={adding} onChange={e=>{setEditing(false);setWingMode(false);setAdding(e.target.value);select("");notify("")}}>
          <option disabled value="">Add room</option>
          <option value="bed">Bedroom</option>
          <option value="bath">Bathroom</option>
          <option value="study">Study</option>
          {!hasScullery && <option disabled={kitchenLocked} value="Scullery">Scullery</option>}
          {!hasWC && <option value="halfBaths">Guest WC</option>}
        </select>
      </label>
      <Tool icon={DoorOpen} label="Openings" aria-pressed={editing}
        onClick={()=>{setEditing(!editing);edit(null);setWingMode(false);setAdding("");select("");notify("")}}>Openings</Tool>
      <Tool icon={MoveHorizontal} label="Move pavilion" aria-pressed={wingMode}
        onClick={()=>{setEditing(false);setWingMode(!wingMode);select("");setAdding("");notify("")}}>Move pavilion</Tool>
      <Tool icon={Trash2} label="Remove room" disabled={!removable} onClick={removeSelected}>Remove</Tool>
      <label title="Swap with" className="relative grid size-9 place-items-center rounded-lg hover:bg-white focus-within:ring-2 has-[:disabled]:opacity-35">
        <ArrowLeftRight size={17}/>
        <select aria-label="Swap with" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value="" disabled={!room || fixed || !swaps.length}
          onChange={e=>save(swaps.find(s=>s.id===e.target.value).next)}>
          <option value="" disabled>Swap with…</option>
          {swaps.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <Tool icon={fixed?Lock:LockOpen} label={fixed?"Unlock":"Lock"} aria-pressed={fixed} disabled={!room}
        onClick={()=>save(boxes,fixed?locked.filter(id=>id!==selected):[...locked,selected])}/>
      <span className="mx-1 h-5 border-l border-slate-200"/>
      <Tool icon={BedDouble} label="Furniture" aria-pressed={showFurniture} onClick={()=>toggleFurniture(!showFurniture)}/>
      <Tool icon={Ruler} label="Dimensions" aria-pressed={dimensions} onClick={()=>setDimensions(!dimensions)}/>
      <Tool icon={Scan} label="Show clearances" disabled={!layout?.placement} aria-pressed={!!layout?.placement && clearances} onClick={()=>setClearances(!clearances)}/>
      <div className="ml-auto flex gap-1">
        <Tool icon={Undo2} label="Undo" disabled={!history.length} onClick={()=>{edit(null);setDrafts({...drafts,[key]:history.slice(0,-1)});notify("");setAdding("")}}>Undo</Tool>
        <Tool icon={SlidersHorizontal} label="Layout settings" aria-expanded={showLayout} aria-pressed={showLayout} onClick={()=>setShowLayout(!showLayout)}>Layout</Tool>
      </div>
    </div>
    {wingMode && <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
      <span>{travel ? (Math.abs(travel.distance)+" mm "+(travel.distance<0?"left":travel.distance>0?"right":"")) :
        "Drag any room sideways to move its pavilion. The link stays fixed."}</span>
      {wingMode && <button className="font-semibold text-[#ab3218]" onClick={()=>{setWingMode(false);notify("")}}>Done</button>}
    </div>}
    {adding && <div role="status" className="mt-3 flex items-center gap-3 text-sm">
      {placements.length ? "Choose a + on the drawing to place the room." :
        adding==="halfBaths" ? "No WC fits here. Try a longer link." : "No position available. Check room locks."}
      <button className={action} onClick={()=>setAdding("")}>Cancel</button>
    </div>}
    {showLayout && <div className="mt-2 rounded-xl border border-slate-100 px-3 py-2 text-xs">
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {["w","h"].map(axis=><label key={axis} className="flex items-center gap-2 font-semibold">
          Link {axis==="w"?"width":"length"} (mm)
          <input type="number" key={link[axis]} className={action+" w-24"} defaultValue={mm(link[axis])}
            onKeyDown={e=>{if(e.key==="Enter") e.currentTarget.blur()}}
            onBlur={e=>resizeConnector(axis,e.currentTarget)}/>
        </label>)}
        {hasWC && <span className="text-slate-500">The guest WC follows the link length.</span>}
      </div>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">Main suite
        <select className={action} value={absorb?"extend":"compact"} onChange={e=>{setAbsorb(e.target.value==="extend");select("");notify("")}}>
          <option value="extend">Use former passage space</option>
          <option value="compact">Keep brief areas · shorter wing</option>
        </select>
      </label>
      <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">Passage end
        <select className={action} value={linen?"linen":"extend"} onChange={e=>{setLinen(e.target.value==="linen");select("");notify("")}}>
          <option value="extend">Extend end room</option>
          <option value="linen">Linen cupboard</option>
        </select>
      </label>
      <button className={action} onClick={()=>{
        const next=mirrorSocial(boxes,locked)
        if (next) save(next)
        else notify("Check locked rooms and connections before mirroring the social wing.")
      }}>Mirror social wing</button>
      <span className="text-xs text-slate-500">Rooms vs brief · {net-originalNet>0.005?"+":""}{area(net-originalNet)}</span>
    </div>
    {perpendicular && <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
      <label htmlFor="wing-offset" className="font-semibold">Social wing offset</label>
      <input id="wing-offset" type="range" min={-limit} max={limit} step={50} value={offsetMm}
        disabled={pinned} aria-valuetext={offsetText} className="w-56 max-w-full accent-[#ff5b36]"
        onPointerDown={()=>{sliding.current=true}}
        onPointerUp={()=>{sliding.current=false}} onPointerCancel={()=>{sliding.current=false}}
        onBlur={()=>{sliding.current=false}} onChange={e=>shiftWing(e.target.valueAsNumber)}/>
      <output htmlFor="wing-offset" className="w-24 tabular-nums text-slate-600">{offsetText}</output>
      {pinned ? <span>Reconnect the lounge or unlock social rooms to move the wing.</span> :
        <button type="button" className="font-semibold text-[#ab3218] disabled:text-slate-400"
          disabled={!offsetMm} onClick={()=>shiftWing(0)}>Centre</button>}
    </div>}
      <div className="my-3 flex flex-wrap items-center gap-2">
      <button className={action} disabled={!changed} onClick={()=>{edit(null);save(original.boxes,[],{});select("")}}>Reset plan</button>
      <button onClick={regenerate} className="ml-auto rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">Try another arrangement</button>
      </div>
      <p className="text-slate-500">Drag an exterior wall to move its pavilion, or drag the link sideways. Pull the lounge sideways to create another link. Drag other rooms to swap them. Choose Add room to see available positions.</p>
    </div>}
    {!!plan.invalid.length && <p role="alert">{plan.invalid.length} exterior opening(s) no longer fit. Review in Openings.</p>}
    {plan.doors.some(d=>d.tight) && <p role="alert">Check narrow openings before placing doors.</p>}
    {plan.boxes.filter(b=>furniture[b.id] && !furniture[b.id].placement).map(b=>
      <p key={b.id} className="mt-2 text-[#ab3218]"><button className="underline" onClick={()=>select(b.id)}>{b.name}</button> · No fit found. Try {furniture[b.id].social?"fewer seats or more floor space":furniture[b.id].shape==="L-shaped + island"?"a shorter island, a different shape or an offset link":furniture[b.id].kitchen?"a different kitchen shape":furniture[b.id].bathroom?"smaller fittings":"a smaller bed or cupboard"} or adjust the door.</p>)}
    {message && <p role="alert" className="mt-2 text-[#ab3218]">{message}</p>}
    {plan.disconnected.length>0 && <p role="alert" className="mt-2 text-[#ab3218]">No connection to living space · {plan.disconnected.map(b=>b.name).join(", ")}</p>}
    <div className="mt-4 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0">
        {dimensions && <p className="mb-2 text-xs text-slate-500">Dimensions in mm · Finished rooms · Overall dimensions to outside faces</p>}
        <div className="overflow-x-auto rounded-xl bg-white" tabIndex={0}><Drawing dragging={dragging} edit={editing?edit:null} draft={draft} {...{wingMode,placements,place,plan,furniture,clearances,title,dimensions,selected,locked,start,move,end,ghost}}/></div>
      </div>
      <div aria-live="polite" className="space-y-4">
        <h4 className="font-serif text-3xl">{title}</h4>
        {editing ? <OpeningEditor {...{plan,items,edit}} draft={shift?.opening||draft} hideEntry={settings.hideEntry}
          commit={(openings,hideEntry)=>{save(boxes,locked,{...settings,openings,hideEntry});edit(null)}}/> : room ? <div className="space-y-3">
          <strong>{room.name} · {area(finished.area)}</strong>
          <p className="text-xs text-slate-500">12 mm {finished.lining.toLowerCase()} lining</p>
          <div className="grid grid-cols-2 gap-2">
            {["w","h"].map((axis,i)=><label key={axis} className="text-xs text-slate-600">
              {["Width","Depth"][i]} (mm)
              <input disabled={fixed} type="number" step="1" key={room.id+axis+finished[axis]}
                className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm disabled:bg-slate-100"
                defaultValue={mm(finished[axis])} onKeyDown={e=>{if(e.key==="Enter")e.target.blur()}}
                onBlur={e=>{
                  const n=Math.round(e.target.valueAsNumber)/1000
                  e.target.value=mm(finished[axis])
                  if (!Number.isFinite(n) || mm(n)===mm(finished[axis])) return
                  if (n<.8 || n>50) return notify("Use a dimension between 800 and 50,000 mm.")
                  // A resize can change which partitions the room spans.
                  // Resolve the finished dimension against the projected plan.
                  let value=n-(finished[axis]-room[axis])
                  for (let attempt=0;attempt<2;attempt++) {
                    const b={...room,[axis]:value}
                    const next=editRoom(boxes,{...b,area:b.w*b.h},locked)
                    if (next && fits(next) && withinSpan(next)) {
                      const projected=project(next)
                      const actual=projected.boxes.find(r=>r.id===room.id)[axis]
                      if (mm(actual)===mm(n)) return save(next)
                      value+=n-actual
                    } else value=n
                  }
                  notify("That size conflicts with the walls, neighbouring rooms or locks.")
                }} />
            </label>)}
          </div>
          {layout && <div className="space-y-3 border-t border-slate-100 pt-3 text-xs">
            {showRoute && <p className={plan.route?"text-teal-800":"text-[#ab3218]"}>
              {plan.route?"900 mm route from the link to the open exterior door.":
                "No clear 900 mm route found. Try another furniture position or fewer seats."}
            </p>}
            <FurnitureControls pavilion {...{layout,adjustFurniture,clearances,fixed,hasScullery,setAdding}}/>
          </div>}
          {door && <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">{door.entry?"Entrance":"Door"} · {dimension(door.len)}</span>
              <button className={action} disabled={fixed} onClick={()=>adjustDoor({far:!door.swing.far})}>Flip hinge</button>
            </div>
            {door.hi-door.lo-door.len>.31 && <label className="block text-xs text-slate-500">
              Position along wall
              <input className="mt-1 block w-full accent-[#ff5b36]" type="range" min="0" max="1" step=".05"
                disabled={fixed} value={door.swing.position} onChange={e=>adjustDoor({position:Number(e.target.value)})}/>
            </label>}
          </div>}
          {["bed","bath","main","suiteBath"].includes(room.type) &&
            <p className="text-xs text-slate-500">Changing width adjusts the bedroom wing length.</p>}
        </div> : <p className="leading-6 text-slate-600">{changed ? "Edited concept · Select a room to inspect its position and dimensions." : copy}</p>}
        <dl className="divide-y divide-slate-100 border-y border-slate-100 text-sm">
          {[["Enclosed (est.)",area(total)],["Pavilion width",dimension(plan.pavilionWidth)],["Overall span",dimension(plan.width)],["Overall depth",dimension(plan.depth)],["Passages",area(plan.circulation)],
            ["Walls",area(plan.wallArea)]].map(([label,value])=>
            <div key={label} className="flex justify-between py-3"><dt>{label}</dt><dd className="font-semibold">{value}</dd></div>)}
        </dl>

        <details className="text-xs leading-5 text-slate-600">
          <summary className="cursor-pointer font-semibold">Wall build-ups · 150 / 87 mm</summary>
          <p className="mt-2"><strong>External and gable walls · 150 mm nominal</strong><br/>Cladding, 38 mm top hat, Tyvek House Wrap, 10 mm shutterply or OSB, insulated 89 mm LSF and 12 mm internal lining.</p>
          <p className="mt-2"><strong>Partitions · 87 mm</strong><br/>63 mm LSF with 12 mm drywall each side. Wet faces use 12 mm fibre cement.</p>
        </details>

      </div>
    </div>
    <p className="mt-4 text-xs leading-5 text-slate-500">Select a room to edit it. Drag windows and doors along their walls. Dimensions exclude outdoor areas. Door positions, windows and site orientation still need design review.</p>
    </div>
  </div>
}
