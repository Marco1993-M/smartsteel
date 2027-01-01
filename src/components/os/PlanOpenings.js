import { garagePreset } from "../../lib/freeformExterior.mjs"
import { useRef } from "react"
import { openingTravel, placeOpening } from "../../lib/planOpenings.mjs"

const presets=[
  ["Link · 3 × 600 × 2100","Window",1800,2100,3],
  ["Bathroom · 600 × 600","Window",600,600,1],
  ["Bedroom · 1200 × 600","Window",1200,600,1],
  ["Bedroom · 1200 × 900","Window",1200,900,1],
  ["Stacking · 2100 × 2100","Stacking",2100,2100,3],
  ["Sliding · 1800 × 2100","Sliding",1800,2100,2],
  ["Hinged · 900 × 2100","Hinged",900,2100,1],garagePreset
]
function preset(edge,index,id) {
  const [,kind,width,height,panels]=presets[index]
  const [l,r]=edge.spans.find(([a,b])=>b-a>=width)||edge.spans[0]
  return {id,wall:edge.key,kind,width,height,panels,sill:2100-height,offset:Math.max(l,Math.round((l+r-width)/2))}
}
export function newOpening(edge) {
  const type=edge.b.type
  return preset(edge,type==="link"?0:["suiteBath","bath","halfBaths"].includes(type)?1:
    ["dining","living"].includes(type)?4:3)
}
function label(e) {return (e.b.name||e.b.type)+" · "+e.side}

function preview(plan,o) {
  if(!o) return null
  const others=[...plan.doors,...plan.openings].filter(d=>!d.opening || !o.id || d.opening.id!==o.id)
  return placeOpening(plan.walls,o,others)
}

export function OpeningLayer({plan,edit,draft,dragging,locked,onSelect}) {
  const {walls,openings}=plan
  const active=useRef(null)
  const pending=edit && !dragging.change && preview(plan,draft)
  function handle(d) {
    if(!dragging.enabled&&onSelect&&d.opening)return {className:"cursor-pointer",onPointerDown(e){
      if(e.shiftKey||e.button!==0)return
      e.stopPropagation()
      onSelect(d.opening)
    }}
    if(!dragging.enabled || (!d.opening && locked.includes(d.swing.id))) return {pointerEvents:"none"}
    const finish=e=>{
      const a=active.current
      if(!a || a.pointer!==e.pointerId) return
      active.current=null
      dragging.preview(null)
      if(e.type!=="pointerup") return
      if(a.change) dragging.commit(a.change)
      if(d.opening&&!a.change&&onSelect)onSelect(d.opening)
      else if(d.opening) edit?.(a.change?.opening || d.opening)
    }
    return {
      className:d.vertical?"touch-none cursor-ns-resize":"touch-none cursor-ew-resize",
      onPointerDown(e) {
        if(!e.isPrimary || e.button!==0 || e.shiftKey) return
        e.stopPropagation()
        const inverse=e.currentTarget.parentNode.getScreenCTM().inverse()
        const coord=p=>new DOMPoint(p.clientX,p.clientY).matrixTransform(inverse)[d.vertical?"y":"x"]
        active.current={pointer:e.pointerId,coord,origin:coord(e),limit:openingTravel(plan,d)}
        e.currentTarget.setPointerCapture(e.pointerId)
      },
      onPointerMove(e) {
        const a=active.current
        if(!a || a.pointer!==e.pointerId) return
        e.stopPropagation()
        a.change=a.limit(a.coord(e)-a.origin)
        dragging.preview(a.change)
      },
      onPointerUp:finish,onPointerCancel:finish,onLostPointerCapture:finish
    }
  }
  return <>
    {edit && walls.map(e=>e.spans.map(([l,r])=><path key={e.key+l} data-exterior={e.key}
      className="cursor-crosshair hover:opacity-80" opacity={draft?.wall===e.key? .65:.22}
      stroke="#ff5b36" strokeWidth=".34" onPointerDown={e=>{if(!e.shiftKey && e.button===0)e.stopPropagation()}} onClick={()=>edit(newOpening(e))}
      d={e.vertical?`M${e.face} ${e.start+l/1000}v${(r-l)/1000}`:`M${e.start+l/1000} ${e.face}h${(r-l)/1000}`}>
      <title>{label(e)}</title></path>))}
    {pending && <rect pointerEvents="none" fill="#ff5b36" opacity=".8"
      transform={`translate(${pending.x} ${pending.y}) rotate(${pending.vertical?90:0})`}
      x={-pending.len/2} y="-.2" width={pending.len} height=".4"/>}
    {plan.doors.filter(d=>!plan.freeform && d.swing && !d.opening).map(d=>
      <rect key={d.swing.id} data-drag-door={d.swing.id} {...handle(d)}
        transform={`translate(${d.x} ${d.y}) rotate(${d.vertical?90:0})`}
        x={-d.len/2} y="-.22" width={d.len} height=".44" fill="transparent">
        <title>Drag door along wall</title>
      </rect>)}
    {openings.map(({x,y,len,vertical,opening:o},i)=><g key={o.id} data-opening={o.kind}
      transform={`translate(${x} ${y}) rotate(${vertical?90:0}) translate(${-len/2} 0)`}
      {...handle(openings[i])}
      stroke={edit && draft?.id===o.id?"#ff5b36":"#24313a"} strokeWidth=".022">
      <title>{`${o.kind} · ${o.width} × ${o.height} mm · Sill ${o.sill} mm`}</title>
      <rect y="-.085" width={len} height=".17" fill="white" stroke="none"/>
      {plan.freeform && o.kind==="Hinged" && <g transform={`translate(${o.far?len:0} 0) scale(${o.far?-1:1} ${(openings[i].sides[0]?-1:1)*(vertical?-1:1)})`} fill="none" pointerEvents="none">
        <path d={`M0 .075v${len}`} strokeWidth=".05"/>
        <path d={`M${len} .075 A${len} ${len} 0 0 1 0 ${len+.075}`}/>
      </g>}
      {o.kind==="Sectional" && <g strokeWidth=".025">
        <rect y="-.035" width={len} height=".07" fill="#eef2f5"/>
        <path d={`M0 -.08v.16 M${len} -.08v.16`} strokeWidth=".065"/>
      </g>}
      {o.kind!=="Sectional" && o.kind!=="Hinged" && Array.from({length:o.panels},(_,i)=>{
        const w=len/o.panels
        return <rect key={i} x={w*i} width={w} height=".055" fill="#d4eef9"
          y={o.kind==="Window"?-.028:-.075+.1*(o.kind==="Sliding"?i%2:i/Math.max(1,o.panels-1))}/>
      })}
      <rect y="-.22" width={len} height=".44" fill="transparent" stroke="none"/>
    </g>)}
  </>
}

export function OpeningEditor({plan,items,draft:o,edit,commit,hideEntry}) {
  const {walls}=plan
  const edge=walls.find(e=>e.key===o?.wall)
  const update=patch=>edit({...o,...patch})
  const valid=preview(plan,o)
  const field="mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2 text-sm"
  return <div className="space-y-3 text-xs">
    <strong className="text-base">Exterior openings</strong>
    <p>Pick a highlighted wall to add an opening. Drag an opening along its wall to move it. All sizes in mm.</p>
    {!hideEntry && plan.doors.some(d=>d.entry&&!d.opening) &&
      <button className="underline" onClick={()=>commit(items,true)}>Remove standard entrance</button>}
    {hideEntry && <button className="underline" onClick={()=>commit(items,false)}>Restore standard entrance</button>}
    <select className={field} aria-label="Edit opening" value={o?.id||""} onChange={e=>edit(items.find(i=>i.id===e.target.value)||null)}>
      <option value="">+ New opening</option>
      {items.map(i=><option key={i.id} value={i.id}>{plan.invalid.includes(i)?"Check · ":""}{label(walls.find(w=>w.key===i.wall) || {b:{name:i.wall},side:""})} · {i.kind} {i.width} × {i.height} · {i.offset}</option>)}
    </select>
    <select className={field} aria-label="Exterior wall" value={edge?.key||""} onChange={e=>{
      const w=walls.find(w=>w.key===e.target.value)
      edit(o?.id?{...o,wall:w.key,offset:w.spans[0][0]}:newOpening(w))
    }}>
      <option disabled value="">Choose wall</option>
      {walls.map(w=><option key={w.key} value={w.key}>{label(w)}</option>)}
    </select>
    {o && <>
      {edge && <select className={field} aria-label="Opening preset" value="" onChange={e=>edit(preset(edge,+e.target.value,o.id))}>
        <option disabled value="">Choose size preset</option>
        {presets.slice(0,plan.freeform?8:7).map(([name],i)=><option key={name} value={i}>{name}</option>)}
      </select>}
      <select className={field} aria-label="Opening type" value={o.kind} onChange={e=>{
        const kind=e.target.value
        update({kind,sill:kind==="Window"?o.sill:0,panels:kind==="Hinged"||kind==="Sectional"?1:Math.max(2,o.panels)})
      }}>{["Window","Hinged","Sliding","Stacking",...(plan.freeform?["Sectional"]:[])].map(k=><option key={k} value={k}>{k==="Window"?k:k+" door"}</option>)}</select>
      <div className="grid grid-cols-2 gap-2">
        {["width","height","offset",...(o.kind==="Window"?["sill"]:[]),...(o.kind==="Hinged"||o.kind==="Sectional"?[]:["panels"])].map(k=>
          <label className="capitalize" key={k}>{k}<input type="number" className={field} value={o[k]} onChange={e=>update({[k]:e.target.value===""?"":+e.target.value})}/></label>)}
      </div>
      {o.kind==="Hinged" && <label className="block"><input type="checkbox" checked={!!o.far} onChange={()=>update({far:!o.far})}/> Flip hinge</label>}
      {edge && <p>Offset from {edge.vertical?"top":"left"} of room · Wall {edge.spans.map(s=>s.join("–")).join(", ")} mm</p>}
      {edge && <div className="flex gap-2">{edge.spans.map(([a,b])=>
        <button key={a} className="underline disabled:opacity-40" disabled={!o.width || o.width>b-a}
          onClick={()=>update({offset:Math.round((a+b-o.width)/2)})}>Centre{edge.spans.length>1?" on "+a+"–"+b:""}</button>)}</div>}
      {!valid && <p role="alert" className="text-red-700">Check dimensions, panel count (1–12) and overlap with other openings.</p>}
      <button disabled={!valid} className="rounded-lg bg-slate-900 px-3 py-2 text-white disabled:opacity-40" onClick={()=>{
        const next={...o,id:o.id||crypto.randomUUID()}
        commit(o.id?items.map(i=>i.id===o.id?next:i):[...items,next],hideEntry)
      }}>{o.id?"Update":"Add opening"}</button>
      {o.id && <button className="ml-4 text-red-700" onClick={()=>commit(items.filter(i=>i.id!==o.id),hideEntry)}>Remove</button>}
    </>}
  </div>
}
