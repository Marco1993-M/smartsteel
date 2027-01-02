import {sizes,position,focalPosition} from "../../lib/manualLounge.mjs"
import {overlaps} from "../../lib/fixtureGeometry.mjs"

const button="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-semibold hover:border-slate-400"
export default function LoungeControls({room,layout,index,select,save}) {
  const pieces=layout.placement.pieces
  const items=pieces.map(({box,transform,...item})=>item)
  const item=items[index]
  function add(name) {
    const [w,h,kind]=sizes[name]
    const next={name,w,h,kind,angle:0}
    // Find a vacant starting point, leaving final positioning to the designer.
    const obstacles=[...pieces.map(p=>p.box),...layout.zones]
    let best=null,score=Infinity
    for(let x=w/2;x<=room.w-w/2+.001;x+=.15) {
      for(let y=h/2;y<=room.h-h/2+.001;y+=.15) {
        const distance=Math.hypot(x-room.w/2,y-room.h/2)
        if(distance>=score) continue
        const p=position(room,next,x,y)
        const box={x:room.x+p.x-w/2,y:room.y+p.y-h/2,w,h}
        if(obstacles.some(b=>overlaps(b,box))) continue
        best=p;score=distance
      }
    }
    select(items.length)
    save([...items,best||position(room,next,room.w/2,room.h/2)])
  }
  function rotate(angle) {
    const snap=item.kind==="focus"&&focalPosition(room,item,angle,
      [...layout.zones,...layout.backing,...pieces.filter((_,i)=>i!==index).map(p=>p.box)])
    save(items.map((p,i)=>i===index?(snap||position(room,p,p.x,p.y,angle)):p))
  }
  return <div className="space-y-2">
    <strong>Living furniture</strong>
    <p>Drag pieces on the plan in 50 mm steps.</p>
    <select className={button+" w-full"} aria-label="Selected piece" value={item?index:""} onChange={e=>select(Number(e.target.value))}>
      <option disabled value="">Select a piece</option>
      {items.map((p,i)=><option key={i} value={i}>{i+1} · {p.name}</option>)}
    </select>
    {item && <div className="flex gap-2">
      {item.kind==="focus"?<select className={button} aria-label="Focal wall" value={item.angle} onChange={e=>rotate(Number(e.target.value))}>
        {["Bottom","Left","Top","Right"].map((side,i)=><option key={side} value={90*i}>{side} wall</option>)}
      </select>:<button className={button} onClick={()=>rotate((item.angle+90)%360)}>Rotate 90°</button>}
      <button className={button} onClick={()=>{save(items.filter((_,i)=>i!==index));select(0)}}>Remove piece</button>
    </div>}
    {layout.warnings.map(w=><p key={w} className="text-[#ab3218]">{w}</p>)}
    <select aria-label="Add furniture" className={button+" w-full"} value="" onChange={e=>add(e.target.value)}>
      <option disabled value="">+ Add furniture</option>
      {Object.keys(sizes).map(name=><option key={name}>{name}</option>)}
    </select>
    <button className="font-semibold text-[#ab3218]" onClick={()=>save(null)}>Reset to automatic</button>
  </div>
}
