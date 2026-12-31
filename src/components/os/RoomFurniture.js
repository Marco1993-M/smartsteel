import GarageFurniture from "./GarageFurniture"
import SocialFurniture from "./SocialFurniture"
import KitchenFixtures from "./KitchenFixtures"
import BathroomFixtures from "./BathroomFixtures"
import BedroomFurniture from "./BedroomFurniture"
import { kitchenShapes } from "../../lib/kitchenLayout.mjs"
import { bedWidths } from "../../lib/bedroomFurniture.mjs"
import { bathLabel } from "../../lib/bathroomLayout.mjs"

const ink="#24313a"
const area=n=>n.toFixed(2)+" m²"
const mm=value=>String(Math.round(value*1000))
const action="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:border-slate-400 disabled:opacity-40"

export function FurnitureDrawing({layout,clearances}) {
  const Drawing=layout.garage?GarageFurniture:layout.social?SocialFurniture:layout.kitchen?KitchenFixtures:layout.bathroom?BathroomFixtures:BedroomFurniture
  return <Drawing layout={layout} clearances={clearances}/>
}

export function FurnitureLabel({b,layout,doors=[]}) {
  if (layout?.social && layout.placement) {
    const {label,wall}=layout.placement
    return <g textAnchor="middle" fill={ink} transform={`translate(${label.x} ${label.y}) rotate(${wall.angle%180?-90:0})`}>
      <text fontSize=".24" fontWeight="600" y="-.035">{layout.dining?"Dining":"Living"}</text>
      <text fontSize=".19" y=".2">{area(b.area)}</text>
    </g>
  }
  if (layout?.kitchen && layout.placement) {
    const {island,runs}=layout.placement
    const wall=runs[0].wall
    const centre=island?.box ?? wall.rect(wall.span/2,wall.depth/2+.22,0,0)
    return <g textAnchor="middle" fill={ink} transform={`translate(${centre.x+centre.w/2} ${centre.y+centre.h/2}) rotate(${(island?centre.h>centre.w:wall.angle%180)?-90:0})`}>
      <text fontSize=".26" fontWeight="600" y="-.05">Kitchen</text>
      <text fontSize=".21" y=".22">{area(b.area)}</text>
    </g>
  }
  if (layout?.bathroom && layout.placement) {
    const label=bathLabel(b,layout,doors)
    if (!label) return null
    return <g transform={`translate(${label.x} ${label.y}) rotate(${label.angle})`} textAnchor="middle" fill={ink}>
      <text fontSize={label.size} y={-label.size*.2} fontWeight="600">{layout.guest?"WC":b.type==="bath"?"Shared bath":"En-suite"}</text>
      <text fontSize={label.size*.84} y={label.size*1.05}>{area(b.area)}</text>
    </g>
  }
  const bed=layout?.placement?.box
  if (bed) {
    const angle=layout.placement.wall.angle
    const x=bed.x+bed.w/2+(angle===90?-.29:angle===270?.29:0)
    const y=bed.y+bed.h/2+(angle===0?.29:angle===180?-.29:0)
    const size=Math.min(.246,layout.width*.145)
    return <g transform={`translate(${x} ${y}) rotate(${angle%180?-90:0})`} textAnchor="middle" fill={ink}>
      <text fontSize={size} fontWeight="600" y={-size*.2}>{b.name}</text>
      <text fontSize={size*.88} y={size*1.05}>{area(b.area)}</text>
    </g>
  }
  return null
}

export function FurnitureControls({layout,adjustFurniture,clearances,fixed=false,hasScullery,setAdding,pavilion=false}) {
  if(layout.garage) return <label className="block">Parked cars
    <select className={action+" mt-1 w-full"} value={layout.cars} disabled={fixed}
      onChange={e=>adjustFurniture({cars:e.target.value==="auto"?"auto":Number(e.target.value)})}>
      <option value="auto">Automatic</option>
      <option value="0">None</option>
      <option value="1">1 car</option>
      <option value="2">2 cars</option>
      <option value="3">3 cars</option>
    </select>
    <span className="block mt-2">Each car · 1800 × 4400 mm</span>
  </label>
  return <>
  {layout.social ? <>
    <strong>{layout.dining?"Dining furniture":"Living furniture"}</strong>
    {(layout.dining?[["seats","Dining seats",[4,6,8]]]:[
      ["sofa","Sofa",["Two-seater","Three-seater","Chaise"]],
      ["chairs","Occasional chairs",[0,1,2]],
      ["focus","Focal point",["TV unit","Fireplace","None"]]
    ]).map(([field,name,choices])=><label key={field} className="block">{name}
      <select aria-label={name} className={action+" mt-1 w-full"} disabled={fixed} value={layout[field]}
        onChange={e=>adjustFurniture({[field]:typeof choices[0]==="number"?Number(e.target.value):e.target.value})}>
        {choices.map(value=><option key={value} value={value}>{value}</option>)}
      </select>
    </label>)}
    {layout.dining && <p>Table · {mm(layout.length)} × 850 mm</p>}
    {layout.placement?.spill>0 && <p className="text-slate-500">Chairs extend {mm(layout.placement.spill)} mm beyond the dining zone.</p>}
    {clearances && <p className="text-slate-500">{layout.dining?"700 mm chair allowance along each side.":"900 mm clear strip beyond the coffee table."}</p>}
  </> : layout.kitchen ? <>
    <strong>Smart Kitchen</strong>
    <label className="block">Configuration
      <select aria-label="Kitchen configuration" className={action+" mt-1 w-full"} disabled={fixed} value={layout.shape}
        onChange={e=>adjustFurniture({shape:e.target.value})}>
        {kitchenShapes.map(shape=><option key={shape}>{shape}</option>)}
      </select>
    </label>
    <label className="block">Working aisle · mm
      <select className={action+" mt-1 w-full"} disabled={fixed} value={layout.aisle}
        onChange={e=>adjustFurniture({aisle:Number(e.target.value)})}>
        {[.9,1,1.1,1.2].map(n=><option key={n} value={n}>{mm(n)}</option>)}
      </select>
    </label>
    {layout.islandSpec && <div className="space-y-2">
      <strong>Island · mm</strong>
      <div className="grid grid-cols-2 gap-2">
        {[["islandLength","Length",layout.islandSpec.length,600],["islandDepth","Depth",layout.islandSpec.depth,450]].map(([key,name,value,min])=>
          <label key={key}>{name}<input aria-label={"Island "+name.toLowerCase()} type="number" min={min} step="50"
            className={action+" mt-1 w-full"} key={value} defaultValue={mm(value)}
            onKeyDown={e=>{if(e.key==="Escape") e.target.value=mm(value);if(["Enter","Escape"].includes(e.key)) e.target.blur()}}
            onBlur={e=>{
              const n=Math.round(e.target.valueAsNumber)
              e.target.value=mm(value)
              if(n>=min && n!==Number(mm(value))) adjustFurniture({[key]:n/1000,index:layout.index})
            }}/></label>)}
      </div>
      <label className="block">Stools
        <select aria-label="Island stools" className={action+" mt-1 w-full"} value={layout.islandSpec.seats}
          onChange={e=>adjustFurniture({stools:+e.target.value,index:layout.index})}>
          {Array.from({length:layout.islandSpec.capacity+1},(_,n)=><option key={n}>{n}</option>)}
        </select>
      </label>
      <div className="flex gap-2">
        <button className={action} onClick={()=>adjustFurniture({islandAngle:(layout.islandSpec.angle+90)%360,index:layout.index})}>Rotate 90°</button>
        <button className={action} onClick={()=>adjustFurniture({islandPoint:null,index:layout.index})}>Auto place</button>
      </div>
      <p>Drag the island in Select mode. Allow 600 mm per stool.</p>
    </div>}
    {pavilion && layout.shape==="L-shaped + island" && <label className="block">Island length · mm
      <select className={action+" mt-1 w-full"} disabled={fixed} value={layout.islandLength}
        onChange={e=>adjustFurniture({islandLength:Number(e.target.value)})}>
        {[1.4,1.6,1.8,2,2.4].map(n=><option key={n} value={n}>{mm(n)}</option>)}
      </select>
    </label>}
    <p className="text-slate-500">600 mm cabinets · Fridge, sink and hob</p>
    {pavilion && layout.placement?.island && <p>Island · {mm(Math.max(layout.placement.island.box.w,layout.placement.island.box.h))} × 800 mm</p>}
    {layout.placement?.island?.projection>0 ? <p className="text-slate-500">The island extends {mm(layout.placement.island.projection)} mm into dining. Reserve another {mm(layout.aisle)} mm beyond it for circulation.</p> :
      layout.placement?.island?.spill>0 && <p className="text-slate-500">Allow {mm(layout.placement.island.spill)} mm of clear space in dining for the outer aisle.</p>}
    {setAdding && !hasScullery && <button className={action} disabled={fixed} onClick={()=>setAdding("Scullery")}>+ Add scullery</button>}
  </> : layout.bathroom ? <>
    <strong>Bathroom fittings</strong>
    <label className="block">{layout.guest?"Hand basin":"Vanity"} · mm
      <select className={action+" mt-1 w-full"} disabled={fixed} value={layout.vanity} onChange={e=>adjustFurniture({vanity:Number(e.target.value)})}>
        {(layout.guest?[.35,.4,.45]:[.6,.75,.9,1.2,1.5,1.8]).map(n=><option key={n} value={n}>{mm(n)} × {layout.guest?270:480}{n>=1.2?" · Double":""}</option>)}
      </select>
    </label>
    {!layout.guest && <label className="block">Shower depth · mm
      <select className={action+" mt-1 w-full"} disabled={fixed} value={layout.shower} onChange={e=>adjustFurniture({shower:Number(e.target.value)})}>
        {[.9,1,1.2].map(n=><option key={n} value={n}>{mm(n)}</option>)}
      </select>
    </label>}
  </> : <>
  <strong>Bedroom furniture</strong>
  {!pavilion && [["headWall","Headboard wall"],["bicWall","Cupboard wall"]].map(([key,name])=>
    <label className="block" key={key}>{name}
      <select className={action+" mt-1 w-full"} value={layout[key]??""}
        onChange={e=>adjustFurniture({[key]:e.target.value===""?null:Number(e.target.value)})}>
        <option value="">Automatic</option>
        {["Top","Right","Bottom","Left"].map((side,i)=><option key={side} value={i*90}>{side}</option>)}
      </select>
    </label>)}

  <label className="block">Bed · mm
    <select className={action+" mt-1 w-full"} disabled={fixed} value={layout.bed}
      onChange={e=>adjustFurniture({bed:e.target.value})}>
      {Object.entries(bedWidths).map(([name,width])=><option key={name} value={name}>{name} · {mm(width)} × 2000</option>)}
    </select>
  </label>
  <label className="block">Built-in cupboard · mm
    <select className={action+" mt-1 w-full"} disabled={fixed} value={layout.full?"full":layout.length}
      onChange={e=>adjustFurniture({cupboard:e.target.value==="full"?"full":Number(e.target.value)})}>
      <option value="full">Full wall{layout.full && layout.length?" · "+mm(layout.length)+" × 600":""}</option>
      {[1.2,1.8,2.4,3,3.6].map(n=><option key={n} value={n}>{mm(n)} × 600</option>)}
    </select>
  </label>
  </>}
  {layout.placement && <>
    <div className="flex items-center gap-2">
      <button className={action} disabled={fixed || layout.count<2} onClick={()=>adjustFurniture({index:(layout.index+1)%layout.count})}>Next position</button>
      <span>{layout.index+1} of {layout.count}</span>
    </div>
    {layout.bathroom && clearances && <p className="text-slate-500">600 mm approach space per fitting. Minimum 450 mm each side of the WC centreline. These are concept allowances.</p>}
    {layout.bathroom && layout.placement.fixtures.some(f=>f.shared) && <p className="text-[#ab3218]">Door swing shares approach space with {layout.placement.fixtures.filter(f=>f.shared).map(f=>f.kind==="wc"?"the WC":"the "+f.kind).join(" and ")}.</p>}
    {clearances && !layout.social && !layout.kitchen && !layout.bathroom && <p className="text-slate-500">600 mm beside and beyond the bed · 750 mm in front of the cupboard. {pavilion && "Door swings may share this space."}</p>}
  </>}
  </>
}
