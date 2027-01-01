import {tone} from "../../lib/drawingStandard.mjs"
import {useId} from "react"
import {conceptPaper} from "../../lib/pequenoConcept"

export const finishes={
  "Polished concrete":{}, Screed:{}, Carpet:{},
  Laminate:{width:190,length:1200,stagger:3},
  "Engineered timber":{width:220,length:2100,stagger:3},
  "Timber decking":{width:140},
  "Porcelain tiles":{width:600,length:600,stagger:1},
  "Rectangular tiles":{width:300,length:600,stagger:1},
  Herringbone:{width:100,length:500}
}
const field="mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2 text-sm"

export function FloorControls({floor,update,connected,defaultFloor}) {
  const set=patch=>update({...floor,...patch})
  const tile=floor?.type.includes("tiles")
  const herring=floor?.type==="Herringbone"
  return <div className="space-y-2 border-t border-slate-200 pt-3">
    <label className="block font-semibold">Floor finish
      <select className={field} value={floor?.type||""} onChange={e=>{
        const type=e.target.value
        update(type?{type,...finishes[type]}:undefined)
      }}>
        <option value="">{defaultFloor?"Default · "+defaultFloor.type:"Unspecified"}</option>
        {Object.keys(finishes).map(type=><option key={type}>{type}</option>)}
      </select>
    </label>
    {floor?.width && <>
      <div className="flex gap-2">
        {["width","length"].filter(k=>floor[k]).map(k=><label className="min-w-0 flex-1" key={k}>
          {k==="width"?"Width":"Length"} · mm
          <input className={field} type="number" min={50} max={6000} required
            key={floor.type+floor[k]} defaultValue={floor[k]} onKeyDown={e=>{if(e.key==="Enter")e.target.blur()}}
            onBlur={e=>{
              const n=e.target.valueAsNumber
              if(!e.target.validity.valid) {e.target.value=floor[k];return}
              if(n===floor[k]) return
              if(herring) {
                const width=k==="width"?Math.min(n,3000):floor.width
                const ratio=Math.max(2,Math.min(Math.floor(6000/width),Math.round((k==="length"?n:floor.length)/width)))
                e.target.value=k==="width"?width:width*ratio
                set({width,length:width*ratio})
              } else set({[k]:n})
            }}/>
        </label>)}
      </div>
      {herring && <p>Length snaps to whole board widths.</p>}
      <label className="block">Laying direction
        <select className={field} value={floor.angle||0} onChange={e=>set({angle:+e.target.value})}>
          <option value="0">0° · Horizontal</option><option value="90">90° · Vertical</option>
        </select>
      </label>
      {floor.stagger && <label className="block">{tile?"Tile layout":"Board stagger"}
        <select className={field} value={floor.stagger} onChange={e=>set({stagger:+e.target.value})}>
          <option value="1">Aligned</option><option value="2">Half offset</option><option value="3">Third offset</option>
        </select>
      </label>}
    </>}
    {connected && floor && <button className="font-semibold text-[#ab3218]" onClick={()=>update(floor,true)}>Apply to connected open plan</button>}
  </div>
}

function Hatch({id,floor,pen}) {
  const {width:w,length:l,type,angle=0,stagger=1}=floor
  if(!w) {
    const carpet=type==="Carpet", size=carpet?120:800
    return <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
      {Array.from({length:carpet?1:type==="Screed"?50:25},(_,i)=>{
        const random=k=>Math.abs(Math.sin(k*124.63)*9751)%1
        return <circle key={i} cx={carpet?60:20+760*random(i+1)} cy={carpet?60:20+760*random(i+82)}
          r={pen*(carpet?1:type==="Screed"?.8:1+random(i+42))} fill="#b4b0a6"/>
      })}
    </pattern>
  }
  const herring=type==="Herringbone"
  const width=herring?2*l:l||1000,height=herring?2*l:w*stagger
  const lines=[]
  if(herring) {
    for(let y=-w;y<height+l;y+=w) for(const x of [y-2*l,y,y-4*l])
      lines.push(`M${x} ${y+w}v-${w}h${l}v${w}Z M${x+l} ${y+w}v-${l}h${w}v${l}Z`)
  } else {
    for(let i=0;i<stagger;i++) {
      lines.push(`M0 ${i*w+pen/2}H${width}`)
      if(l) lines.push(`M${l*(i+.5)/stagger} ${i*w}v${w}`)
    }
  }
  return <pattern id={id} patternUnits="userSpaceOnUse" width={width} height={height}
    patternTransform={`rotate(${angle+(herring?45:0)})`}>
    <path d={lines.join(" ")} stroke={tone.hatch} strokeWidth={pen} fill="none"/>
  </pattern>
}

function finishKey(f) {
  return f && [f.type,f.width,f.length,f.stagger,f.angle||0].join(":")
}

export function FloorLayer({spaces,rooms,tags,pen,presentation,doors}) {
  const prefix=useId().replace(/[^a-zA-Z0-9]/g,"")
  const patterns=new Map()
  const areas=spaces.map((s,i)=>{
    const floor=tags[i]?.floor
    if(!floor) return null
    const key=finishKey(floor)
    if(!patterns.has(key)) patterns.set(key,{floor,id:"floor"+prefix+"-"+i})
    // Open zones include half of the former partition in each room.
    const cells=s.rectangular?[{x:rooms[i].x*1000,y:rooms[i].y*1000,w:rooms[i].w*1000,h:rooms[i].h*1000}]:s.cells
    return <path key={i} data-floor={floor.type} fill={`url(#${patterns.get(key).id})`}
      d={cells.map(r=>`M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}Z`).join(" ")}/>
  })
  return <g pointerEvents="none">
    <defs>{[...patterns.values()].map(p=><Hatch key={p.id} {...p} pen={pen}/>)}</defs>
    {presentation && rooms.map((r,i)=>spaces[i].rectangular && <rect key={i} x={r.x*1000} y={r.y*1000}
      width={r.w*1000} height={r.h*1000} fill={conceptPaper}/>)}
    {presentation && doors.filter(d=>d.kind==="Open").map(d=>{
      const [a,b]=d.sides.map(r=>tags[rooms.indexOf(r)]?.floor)
      const key=finishKey(a)
      const pattern=key===finishKey(b) && patterns.get(key)
      const w=1000*(d.vertical?d.thickness:d.len),h=1000*(d.vertical?d.len:d.thickness)
      const rect={x:d.x*1000-w/2,y:d.y*1000-h/2,width:w,height:h}
      return <g key={d.key}>
        <rect {...rect} fill={conceptPaper} stroke={conceptPaper} strokeWidth={pen*2}/>
        {pattern && <rect {...rect} fill={`url(#${pattern.id})`}/>}
      </g>
    })}
    {areas}
  </g>
}

export function finishGroups(rooms,tags) {
  const totals=new Map()
  rooms.forEach((r,i)=>{
    const f=tags[i]?.floor
    const label=f?f.type+(f.width?" · "+[f.width,f.length].filter(Boolean).join(" × ")+" mm":""):"Unspecified"
    totals.set(label,(totals.get(label)||0)+r.area)
  })
  return [...totals]
}
