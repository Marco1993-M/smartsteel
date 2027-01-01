import {tone,planWidthMM} from "../../lib/drawingStandard.mjs"
// Project junctions onto the nearest visible elevation. Inner chains use
// wall centre lines, outer chains include the two exterior half thicknesses.
function elevation(walls,k,sign) {
  const n=k==="x"?"y":"x"
  const runs=walls.filter(w=>w.type==="external" && w.a[n]===w.b[n])
  const pts=walls.flatMap(w=>[w.a,w.b])
  const visible=new Map()
  for(const p of pts) {
    const candidates=runs.filter(w=>(w.a[k]-p[k])*(w.b[k]-p[k])<=0)
    if(!candidates.length) continue
    const face=sign*Math.max(...candidates.map(w=>sign*w.a[n]))
    if(face===p[n]) visible.set(p[k],face)
  }
  return [...visible].sort((a,b)=>a[0]-b[0])
}

function Chain({marks,base,sign,scale,overall,presentation}) {
  const y=base+sign*(75+2000+(overall?650*scale:0))
  // Leave roughly 3 mm of paper beyond the exterior face, even on recessed wings.
  // Cap the gap so large plans retain a visible extension to the first chain.
  const gap=Math.min(900,3*24000*scale/planWidthMM)
  const tick=85*scale
  return <g>
    <path d={`M${marks[0][0]} ${y}H${marks.at(-1)[0]}`} strokeWidth={(presentation?10:14)*scale}/>
    {marks.map(([x,face],i)=>{
      const span=i?x-marks[i-1][0]:0
      const size=Math.min((presentation?205:255)*scale,span/(String(Math.round(span)).length*.62+.4))
      return <g key={x}>
        <path d={`M${x} ${face+sign*(75+gap)}V${y+sign*130*scale}`} strokeWidth={(presentation?8:11)*scale} opacity=".55"/>
        {presentation?<circle data-tick="" cx={x} cy={y} r={tone.dotRadius*24000*scale/planWidthMM} stroke="none"/>:<path data-tick="" d={`M${x-tick} ${y+tick}l${2*tick} ${-2*tick}`} strokeWidth={30*scale}/>}
        {size>=150*scale && <text x={x-span/2} y={y-90*scale} textAnchor="middle" fontSize={size}
          stroke="white" strokeWidth={60*scale} paintOrder="stroke">{Math.round(span)}</text>}
      </g>
    })}
  </g>
}

export default function FreeformDimensions({walls,scale,presentation,deck=false}) {
  return <g data-dimensions="mm" pointerEvents="none" stroke="#344956" fill="#24313a">
    {["x","y"].flatMap(k=>(deck?[-1]:[-1,1]).map(sign=>{
      const points=elevation(walls,k,sign)
      if(points.length<2) return null
      const base=sign*Math.max(...points.map(p=>sign*p[1]))
      const vertical=k==="y"
      const marks=vertical?points.map(([a,b])=>[-a,b]).reverse():points
      const first=marks[0],last=marks.at(-1)
      return <g key={k+sign} transform={vertical?"rotate(-90)":undefined}>
        <Chain presentation={presentation} marks={marks} base={base} sign={sign} scale={scale}/>
        {!deck&&<Chain presentation={presentation} marks={[[first[0]-75,base],[last[0]+75,base]]} base={base} sign={sign} scale={scale} overall/>}
      </g>
    }))}
  </g>
}
