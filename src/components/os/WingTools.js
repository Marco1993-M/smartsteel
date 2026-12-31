import { useState } from "react"
import { library } from "../../lib/smartLayout.mjs"
import { arrangeWing, bounds, functions, offsetWing, wing } from "../../lib/wingLayout.mjs"
import { enclosed, valid } from "../../lib/freeform.mjs"

const input="w-full rounded-lg border border-slate-200 bg-white p-2"
const action="rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white disabled:opacity-40"
export default function WingTools({walls,spaces,chosen,apply}) {
  const [kinds,set]=useState(["main","suiteBath","halfBaths","bath","bed"])
  const [width,size]=useState(1050)
  const [left,flip]=useState(false)
  const [offset,change]=useState(null)
  const here=bounds(chosen)
  const ref=spaces.find(s=>{
    if(s===chosen || !wing(s,walls)) return false
    const r=bounds(s)
    return (here.r===r.l || here.l===r.r) && here.t<r.b && here.b>r.t
  })
  const current=ref?here.b-bounds(ref).b:0
  const plan=arrangeWing(chosen,kinds,+width,left)
  const next=plan.walls && walls.concat(plan.walls)
  const preview=next && valid(next)?enclosed(next):[]
  const ready=next && preview.length===spaces.length+kinds.length
  const shifted=ref && offset!==null && offset!=="" && +offset!==current && offsetWing(walls,chosen,ref,+offset)
  return <div className="space-y-3 border-t border-slate-200 pt-3">
    {ref && <div className="space-y-2">
      <label className="block">Bottom offset · mm
        <input className={input} type="number" value={offset??current} onChange={e=>change(e.target.value)}/>
      </label>
      <p>Relative to the wing on the {here.r===bounds(ref).l?"right":"left"}. Positive moves this wing below its neighbour.</p>
      {offset!==null && +offset!==current && !shifted && <p>Choose an end wing and keep the shared wall connected.</p>}
      <button className={action} disabled={!shifted} onClick={()=>apply(shifted,[])}>Set offset</button>
    </div>}
    <details>
      <summary className="cursor-pointer font-semibold">Plan this wing</summary>
      <div className="mt-2 space-y-2">
        <p>Top to bottom · The first and last rooms use the full width.</p>
        {kinds.map((kind,i)=><div className="flex gap-1" key={i}>
          <select className={input} aria-label={"Room "+(i+1)} value={kind} onChange={e=>set(kinds.map((k,j)=>i===j?e.target.value:k))}>
            {functions.map(k=><option key={k} value={k}>{library[k][0]}</option>)}
          </select>
          <button aria-label={"Remove room "+(i+1)} onClick={()=>set(kinds.filter((_,j)=>j!==i))}>×</button>
        </div>)}
        <button className="font-semibold" onClick={()=>set([...kinds,"bed"])}>+ Add room</button>
        <label className="block">Passage width · mm<input className={input} type="number" value={width} onChange={e=>size(e.target.value)}/></label>
        <select className={input} aria-label="Passage side" value={left?"left":"right"} onChange={e=>flip(e.target.value==="left")}>
          <option value="right">Passage on right</option><option value="left">Passage on left</option>
        </select>
        {ready && <svg viewBox={`${here.l-150} ${here.t-150} ${chosen.w+450} ${chosen.h+450}`} className="h-60 w-full" aria-label="Wing preview">
          <rect x={here.l} y={here.t} width={chosen.w+150} height={chosen.h+150} stroke="#24313a" strokeWidth="150" fill="#e5edf1"/>
          {plan.walls.map(({a,b},i)=><line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#24313a" strokeWidth="87"/>)}
          {plan.tags.map(({x,y,kind},i)=><text key={i} transform={`translate(${x} ${y}) rotate(${kind==="passage"?-90:0})`} fontSize={Math.min(480,chosen.w/10)} textAnchor="middle" dominantBaseline="central" fill="#24313a">
            {kind==="passage"?"Passage":kind==="main"?"Main":library[kind][0]}
          </text>)}
        </svg>}
        {ready?<p>{kinds.length} rooms · {plan.walls.length} partitions. Apply before adding furniture adjustments.</p>:
          <p role="alert" className="text-[#ab3218]">{plan.error||"Cannot place these partitions in this wing."}</p>}
        <button className={action} disabled={!ready} onClick={()=>apply(next,plan.tags)}>Apply layout</button>
      </div>
    </details>
  </div>
}
