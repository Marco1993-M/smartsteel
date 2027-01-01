import {Property} from "./SmartTakeoff"
import {newStair} from "../../lib/formStairs.mjs"
const btn="rounded-md border border-slate-200 bg-white px-2 py-1.5 font-semibold hover:bg-slate-50"
const label="text-xs font-semibold text-slate-900"
const xy=p=>p.x+","+p.y
const lengths=runs=>(runs.reduce((n,r)=>n+r.hi-r.lo,0)/1000).toFixed(2)
export function StairPanel({guardsOpen=false,level,report,update,stair,conflicts,snapStairs,toggleSnap,findFit,snapMessage}) {
  const s=level.stair
  const patch=changes=>update({stair:{...s,...changes,landing:Math.max(changes.width??s.width,changes.landing??s.landing)}})
  const number=(key,label,min,max)=><Property {...{label,min,max}} value={s[key]} onChange={v=>patch({[key]:Math.round(v)})}/>
  const rails=report?.rails??[],disabled=level.noRail??[]
  const active=rails.filter(r=>!disabled.includes(r.id))
  return <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
    <strong className={label}>Staircase · from ground</strong>
    {!s?<button className={btn} onClick={()=>update({stair:newStair(level.deck)})}>+ Add staircase</button>:<>
      <div className="flex items-center justify-between">
        <label><input type="checkbox" checked={snapStairs} onChange={e=>toggleSnap(e.target.checked)}/> Snap to fit</label>
        <button className={btn} onClick={()=>findFit(false)}>Find fit</button>
      </div>
      {level.type==="mezzanine"&&<button className={btn} onClick={()=>findFit(true)}>Align top step to floor edge</button>}
      {snapMessage&&<p role="status" className="text-orange-800">{snapMessage}</p>}
      <Property label="Stair layout" options={["Straight","L-shaped","U-shaped"]} value={s.shape} onChange={shape=>patch({shape})}/>
      <div className="flex gap-1"><button className={btn} onClick={()=>patch({angle:(s.angle+90)%360})}>Rotate 90°</button>
      {s.shape!=="Straight"&&<button className={btn} onClick={()=>patch({mirror:!s.mirror})}>Mirror</button>}</div>
      <div className="grid grid-cols-2 gap-2">{number("width","Width · mm",500,2500)}{number("going","Going · mm",150,500)}
        {s.shape!=="Straight"&&number("landing","Landing · mm",s.width,3000)}
        <label>Risers<select className={btn+" mt-1 w-full"} value={s.risers} onChange={e=>patch({risers:Number(e.target.value)})}>
          <option value={0}>Auto</option>{Array.from({length:37},(_,i)=><option key={i} value={i+4}>{i+4}</option>)}
        </select></label>
      </div>
      <details><summary className="cursor-pointer">Position · mm</summary><div className="grid grid-cols-2 gap-2">
        {number("x","Centre X",-100000,100000)}{number("y","Centre Y",-100000,100000)}
        </div><button className={btn} onClick={()=>{const {x,y}=newStair(level.deck);patch({x,y})}}>Centre on floor</button></details>
      <p>Drag in Select. Hold Option or Alt for free placement.</p>
      <p className={label}>{stair.count} risers × {stair.rise.toFixed(1)} mm{stair.second?" · "+stair.first+" + "+stair.second:""}</p>
      {stair.valid&&<p>{stair.opening?stair.opening.toFixed(2)+" m² opening":"Edge access · no floor cut"} · {stair.clearance==null?"Headroom unverified":Math.floor(stair.clearance)+" mm min. to roof plane"}</p>}
      {conflicts.length>0&&<p role="alert" className="text-orange-800">Check ground floor overlap · {conflicts.join(", ")}</p>}
      {stair.warnings.map(w=><p key={w} role="alert" className="text-orange-800">{w}</p>)}
      <button className="justify-self-start text-red-700" onClick={()=>update({stair:null})}>Remove staircase</button>
    </>}
    <details open={guardsOpen} className="border-t border-slate-200 pt-2">
      <summary className={label+" cursor-pointer"}>Balustrades · {lengths(active)} m</summary>
      <Property label="Guard height (mm)" value={level.guardHeight??1000} min={500} max={2000} onChange={guardHeight=>update({guardHeight})}/>
      <Property label="Infill" value={level.guardType??"Vertical bars"} options={["Vertical bars","Glass","Solid"]} onChange={guardType=>update({guardType})}/>
      {rails.map((r,i)=><label key={r.id} className="mt-1 block">
        <input type="checkbox" checked={!disabled.includes(r.id)} onChange={e=>update({noRail:e.target.checked?disabled.filter(id=>id!==r.id):[...disabled,r.id]})}/> B{i+1} · {r.hi-r.lo} mm
      </label>)}
    </details>
    {active.length<rails.length&&<p role="alert" className="text-orange-800">Check unguarded edges shown dashed.</p>}
    {level.guardHeight<1000&&<p role="alert" className="text-orange-800">Review guard height below 1,000 mm.</p>}
    <p>Concept checks only · Review landings, structure, handrails and finished clearances separately.</p>
  </div>
}

export function StairDrawing({stair,level,report,lower=false,presentation=false,enabled=false,scale}) {
  const end=stair?.path.at(-1),prev=stair?.path.at(-2)
  const angle=end?Math.atan2(end.y-prev.y,end.x-prev.x)*180/Math.PI:0
  const ink=presentation?"#343433":stair?.valid?"#253440":"#b34221"
  return <g pointerEvents="none" strokeLinejoin="round">
    {stair&&<g data-stair="" pointerEvents={enabled?"all":"none"} className={enabled?"cursor-grab":""}>
      {stair.rectangles.map(({x,y,w,h},i)=><rect key={i} x={x} y={y} width={w} height={h} fill="#fffefa" fillOpacity=".93" stroke={ink} strokeWidth="24"/>)}
      <path d={stair.lines.map(([p,q])=>"M"+xy(p)+"L"+xy(q)).join("")} stroke={ink} strokeWidth="15"/>
      <path d={"M"+stair.path.map(xy).join("L")} stroke="#d34520" strokeWidth="32" fill="none"/>
      <path transform={`translate(${xy(end)}) rotate(${angle})`} d="M0 0L-260 -115V115Z" fill="#d34520"/>
      <text x={stair.path[0].x} y={stair.path[0].y+60} textAnchor="middle" fontSize="205" fontWeight="bold" fill="#bf391b" stroke="#fffefa" strokeWidth="55" paintOrder="stroke">UP</text>
    </g>}
    {!lower&&report?.rails.map(({vertical,line,lo,hi,id},i)=>{
      const off=level.noRail?.includes(id)
      if(presentation&&off)return null
      return <g key={id} transform={vertical?`translate(${line} 0) rotate(90)`:`translate(0 ${line})`}>
        <path d={`M${lo} 0H${hi}`} stroke={off?"#cc451e":"#233741"} strokeWidth={off?32:85} strokeDasharray={off?"120 60":undefined}/>
        {!off&&level.guardType!=="Solid"&&<path d={`M${lo} 0H${hi}`} stroke="white" strokeWidth="38" strokeDasharray={level.guardType==="Glass"?undefined:"95 25"}/>}
        {!presentation&&hi-lo>450&&<text x={(lo+hi)/2} y={-75} textAnchor="middle" fontSize={Math.min(185*scale,180)} fill="#af371c" stroke="white" strokeWidth="45" paintOrder="stroke">B{i+1}</text>}
      </g>
    })}
  </g>
}
