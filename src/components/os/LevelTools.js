import {useId} from "react"
import {Property} from "./SmartTakeoff"
import {library} from "../../lib/smartLayout.mjs"
import {contains,enclosed,solid} from "../../lib/freeform.mjs"
import {validateDeck} from "../../lib/formLevels.mjs"

const action="rounded-md border border-slate-200 bg-white px-2 py-1.5 font-semibold hover:bg-slate-50 aria-pressed:bg-orange-50 aria-pressed:text-orange-800"
export function LevelPanel({expanded=true,level,report,update,tool,underlay,toggle,remove,wings}) {
  const {deck,voids}=level
  const issue=validateDeck(level,wings)
  const field=(label,key,min,max)=> <Property {...{label,min,max}} value={level[key]} onChange={v=>update({[key]:Math.round(v)})}/>
  return <details open={expanded} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
    <summary className="cursor-pointer font-semibold text-slate-900">Level properties</summary>
    <div className="mt-2 grid gap-2">
      {report&&<div className="rounded-lg bg-white p-2">
        <strong className="font-serif text-xl text-slate-900">{report.area.toFixed(2)} m² floor</strong>
        <div className="my-2 flex h-1.5 overflow-hidden rounded bg-orange-200"><span style={{width:100*report.usable/report.area+"%"}} className="bg-teal-600"/></div>
        <div>{report.usable.toFixed(2)} m² at target</div>
        <div>{(report.area-report.usable).toFixed(2)} m² below target</div>
      </div>}
      <label>Name<input key={level.name} defaultValue={level.name} onBlur={e=>{const name=e.target.value.trim()||level.name;e.target.value=name;if(name!==level.name)update({name})}} className="w-full rounded border border-slate-200 bg-white p-2"/></label>
      <div className="grid grid-cols-2 gap-2">
        {field("FFL (mm)","ffl",500,50000)}
        {field("Build-up (mm)","thickness",10,level.ffl-1)}
      </div>
      <Property label="Wall height (mm)" value={level.spec.height} min={1000} max={12000} onChange={height=>update({spec:{...level.spec,height}})}/>
      <p>Underside +{level.ffl-level.thickness} mm</p>
      <label><input type="checkbox" checked={underlay} onChange={e=>toggle(e.target.checked)}/> Ground floor underlay</label>
      {level.type==="mezzanine" && <>
        {tool&&<p>Drag between opposite corners. Snaps to wall centres and the 100 mm grid. Esc cancels.</p>}
        {issue&&<p role="alert" className="text-orange-800">{issue}</p>}
        {deck&&<>
          <div className="grid grid-cols-2 gap-2">{Object.entries({x:"X",y:"Y",w:"Width",h:"Depth"}).map(([key,label])=>
            <Property key={key} label={label+" (mm)"} value={deck[key]} min={key==="x"||key==="y"?-100000:300} max={100000} onChange={v=>update({deck:{...deck,[key]:Math.round(v)}})}/>)}</div>
          {voids.map((v,i)=><button className={action} key={i} onClick={()=>update({voids:voids.filter(r=>r!==v)})}>Remove void · {v.w} × {v.h}</button>)}
          {field("Headroom target (mm)","target",100,10000)}
          {report&&<>

            <p>{Math.round(report.min)} – {Math.round(report.max)} mm to roof plane. Orange shading falls below target. Exposed perimeter including stair access · {report.exposed.toFixed(2)} m.</p>
            {report.min<=0&&<p role="alert" className="text-red-700">Floor intersects the roof. Check FFL and roof height.</p>}
            <p>Concept dimensions to wall centres. Excludes roof build-up and ceiling finishes.</p>
          </>}
        </>}
      </>}
      <button className="justify-self-start text-red-700" onClick={remove}>Remove level</button>
    </div>
  </details>
}

export function Underlay({ground,level,report,underlay,scale,preview}) {
  const spaces=underlay?enclosed(ground.walls):[]
  return <g pointerEvents="none">
    {underlay&&<g opacity=".32">{ground.walls.map((w,i)=><rect key={i} {...box(solid(w))} fill="#465566"/>)}</g>}
    {report?.cells.map((r,i)=><rect key={i} {...box(r)} fill={!r.solid?"#edeae2":r.low?"#ffba88":"#b9dcd4"} opacity={r.solid?.66:.35}/>)}
    {report&&<rect {...box(level.deck)} stroke="#334d4b" strokeWidth={28*scale} fill="none"/>}
    {spaces.map((s,i)=>{
      const t=ground.tags.find(tag=>s.cells.some(c=>contains(c,tag)))
      if(!t?.kind)return null
      const name=(library[t.kind]?.[0]??t.kind).toUpperCase()
      const rotate=s.h>s.w&&s.w<3000
      const size=Math.min(190*scale,(rotate?s.h:s.w)/(name.length*.78))
      const open=report?.cells.some(r=>!r.solid&&contains(r,s.anchor))&&!contains(level.deck,s.anchor)
      const offset=report?.stair?.rectangles.some(r=>contains(r,s.anchor)) ? -s.w*.29 : 0
      return <g key={i} transform={`translate(${s.anchor.x+offset} ${s.anchor.y}) rotate(${rotate?-90:0})`} textAnchor="middle" fontSize={size} fill="#475569">
        <text>{name}</text><text y={size*1.35} fontSize={size*.8} letterSpacing={size*.09}>{open?"OPEN TO BELOW":"BELOW"}</text>
      </g>
    })}
    {report&&level.voids.map((r,i)=><path key={i} d={`M${r.x} ${r.y}l${r.w} ${r.h}m0 ${-r.h}l${-r.w} ${r.h}`} fill="none" stroke="#9a785c" strokeWidth={12*scale}/> )}
    {preview&&<g><rect {...box(preview)} fill="#ff592e" fillOpacity=".12" stroke="#ce4418" strokeWidth={30*scale}/>
      <text x={preview.x+preview.w/2} y={preview.y-100*scale} fontSize={240*scale} textAnchor="middle">{preview.w} × {preview.h}</text></g>}
  </g>
}
function box({x,y,w,h}) {return {x,y,width:w,height:h}}


export function LevelProof({ground,level,report,scale,floors}) {
  const hatch=useId()
  if(!report||level.type!=="mezzanine")return null
  const deck=level.deck
  const surface=report.cells.filter(c=>c.solid).map(({x,y,w,h})=>`M${x} ${y}h${w}v${h}h${-w}Z`).join("")
  const labels=enclosed(ground.walls).filter(s=>report.cells.some(c=>!c.solid&&contains(c,s.anchor))&&!contains(deck,s.anchor))
  return <g pointerEvents="none">
    <defs><pattern id={hatch} width="1200" height="400" patternUnits="userSpaceOnUse">
      <path d="M0 0H1200M0 200H1200M300 0V200M900 200V400" stroke="#c6c4bd" strokeWidth="10"/>
    </pattern></defs>
    <g opacity=".21">{ground.walls.map((w,i)=><rect key={i} {...box(solid(w))} fill="#514f49"/>)}</g>
    <path d={surface} fill="#f6f4eb"/>
    {floors&&<path d={surface} fill={`url(#${hatch})`}/>}
    <rect {...box(deck)} stroke="#353430" strokeWidth="56" fill="none"/>
    {report.edges.map(({x1,y1,x2,y2},i)=><line key={i} {...{x1,y1,x2,y2}} stroke="#353430" strokeWidth="24"/>)}
    {level.voids.map(({x,y,w,h},i)=><path key={i} d={`M${x} ${y}l${w} ${h}m0 ${-h}l${-w} ${h}`} stroke="#999790" strokeWidth="12" strokeDasharray="90 50"/>)}
    {labels.map(({anchor,w},i)=>{
      const side=report.stair?.rectangles.some(r=>contains(r,anchor))
      return <text key={i} x={anchor.x-(side?w*.27:0)} y={anchor.y} fontSize={Math.min(scale*145,w/(side?26:14))} textAnchor="middle" letterSpacing=".1em" fill="#77756e">OPEN TO BELOW</text>
    })}
    {!level.walls.length&&<g transform={`translate(${deck.x+deck.w/2} ${deck.y+deck.h*.38})`} fontSize={Math.min(185*scale,deck.w/(level.name.length+3),deck.h/6)} textAnchor="middle" stroke="#f6f4eb" strokeWidth="55" paintOrder="stroke">
      <text fill="#cf4020" fontWeight="600" letterSpacing=".08em">{level.name.toUpperCase()}</text>
      <text y="1.45em" fill="#514f49" fontSize=".85em">{report.area.toFixed(2)} m²</text>
    </g>}
  </g>
}
