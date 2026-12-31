import {useMemo} from "react"
import {solid} from "../../lib/freeform.mjs"
import {tone} from "../../lib/drawingStandard.mjs"

// Trace only exposed edges of the union. Shared caps at corners and wall
// intersections have no internal strokes. Openings are cut before outlining.
export function wallEdges(walls,holes) {
  const blocks=walls.map(solid)
  const cuts=holes.map(d=>{
    const w=(d.vertical?d.wallThickness||d.thickness:d.len)*1000
    const h=(d.vertical?d.len:d.wallThickness||d.thickness)*1000
    return {x:d.x*1000-w/2,y:d.y*1000-h/2,w,h}
  })
  const snap=n=>Math.round(n*1000)/1000
  const axes=(k,size)=>[...new Set([...blocks,...cuts].flatMap(b=>[snap(b[k]),snap(b[k]+b[size])]))].sort((a,b)=>a-b)
  const xs=axes("x","w"),ys=axes("y","h")
  const grid=ys.map(()=>new Uint8Array(xs.length))
  function mark(b,value) {
    const start=xs.indexOf(snap(b.x)),end=xs.indexOf(snap(b.x+b.w))
    for(let j=ys.indexOf(snap(b.y));ys[j]<snap(b.y+b.h);j++) grid[j].fill(value,start,end)
  }
  blocks.forEach(b=>mark(b,1))
  blocks.forEach((b,i)=>{if(walls[i].type==="external") mark(b,2)})
  cuts.forEach(b=>mark(b,0))
  const fills=[[],[],[]]
  grid.forEach((row,j)=>{
    let start=0
    row.forEach((v,i)=>{
      if(row[start]===v) return
      if(row[start]) fills[row[start]].push(`M${xs[start]} ${ys[j]}H${xs[i]}V${ys[j+1]}H${xs[start]}Z`)
      start=i
    })
  })
  const segments=[]
  function scan(rows,cols,vertical) {
    rows.forEach((r,i)=>{
      let start=null
      cols.forEach((c,j)=>{
        const boundary=vertical?!!grid[j][i]!==!!grid[j][i-1]:!!grid[i][j]!==!!grid[i-1]?.[j]
        if(boundary && start===null) start=c
        if(!boundary && start!==null) {
          segments.push(vertical?`M${r} ${start}V${c}`:`M${start} ${r}H${c}`)
          start=null
        }
      })
    })
  }
  scan(xs,ys,true)
  scan(ys,xs,false)
  return {edges:segments.join(" "),outer:fills[2].join(" "),inner:fills[1].join(" ")}
}

function Opening({d}) {
  const {x,y,vertical,len,thickness,swing,opening}=d
  const kind=opening?.kind||d.kind
  const panels=opening?.panels||1
  const window=kind==="Window",sectional=kind==="Sectional"
  const jamb=Math.min(.035,len/6)
  const span=(len-2*jamb)/panels
  return <g data-opening={kind} fill={tone.paper} stroke={tone.ink} strokeWidth="var(--frame)">
    <g transform={`translate(${x} ${y}) rotate(${vertical?90:0}) translate(${-len/2} 0)`}>
      {[0,len-jamb].map(a=><rect key={a} x={a} y={-thickness/2} width={jamb} height={thickness}/>)}
      {sectional && <rect x={jamb} y="-.034" width={len-2*jamb} height=".068" fill={tone.low}/>}
      {!swing && !sectional && <>
        {!window && <path d={`M0 -.063H${len}M0 .063H${len}`} strokeWidth="var(--swing)"/>}
        {Array.from({length:panels},(_,i)=>{
          const track=window?0:kind==="Sliding"?(i%2-.5)*.055:((i+.5)/panels-.5)*.12
          return <g key={i} transform={`translate(${jamb+i*span} ${track})`}>
            <rect width={span} y="-.025" height=".05" strokeWidth="var(--leaf)"/>
            <path d={`M0 0H${span}M.026 -.025v.05M${span-.026} -.025v.05`} strokeWidth="var(--swing)"/>
          </g>
        })}
      </>}
    </g>
    {swing && <g transform={`matrix(${swing.matrix.join(" ")})`}>
      <rect x="0" width=".04" height={len} strokeWidth="var(--leaf)" fill={tone.fabric}/>
      <path d={`M${len} 0A${len} ${len} 0 0 1 .04 ${len}`} stroke="#89887e" strokeWidth="var(--swing)" fill="none"/>
    </g>}
  </g>
}

export default function PresentationWalls({walls,doors,openings}) {
  const {edges,outer,inner}=useMemo(()=>wallEdges(walls,[...doors,...openings]),[walls,doors,openings])
  return <g pointerEvents="none">
    <path d={inner} fill={tone.partition}/>
    <path d={outer} fill={tone.wall}/>
    <path d={edges} stroke={tone.ink} strokeWidth="var(--wall)" strokeLinecap="square" fill="none"/>
    <g transform="scale(1000)">
      {[...doors.filter(d=>d.swing),...openings].map(d=><Opening key={d.key||d.opening.id} d={d}/>)}
    </g>
  </g>
}
