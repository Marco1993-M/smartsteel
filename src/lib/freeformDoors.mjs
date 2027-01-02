import {windowSpans,focalPosition} from "./manualLounge.mjs"
import {doorZones} from "./fixtureGeometry.mjs"
import { exposedEdges, garageOpenings } from "./freeformExterior.mjs"
import { resolveOpenings } from "./planOpenings.mjs"
import { diningLayout, livingLayout } from "./socialFurniture.mjs"
import { library } from "./smartLayout.mjs"
import { fitSpace } from "./freeformFurniture.mjs"

function shared(a,b) {
  for(const vertical of [true,false]) {
    const [n,k,w,h]=vertical?["x","y","w","h"]:["y","x","h","w"]
    const sides=a[n]<b[n]?[a,b]:[b,a]
    const [first,last]=sides
    const thickness=last[n]-first[n]-first[w]
    if(![87,150].includes(Math.round(thickness*1000))) continue
    const lo=Math.max(a[k],b[k]),hi=Math.min(a[k]+a[h],b[k]+b[h])
    if(hi-lo<.75-1e-6) continue
    return {sides,vertical,lo,hi,thickness,[n]:last[n]-thickness/2}
  }
}

export function connectRooms(spaces,tags,ids,settings={},walls=[],items=[]) {
  const rooms=spaces.map((s,i)=>({
    id:ids[i],type:tags[i]?.kind,area:s.area,
    name:library[tags[i]?.kind]?.[0] || (tags[i]?.kind==="passage"?"Passage":"Room "+(i+1)),
    x:(s.anchor.x-s.w/2)/1000,y:(s.anchor.y-s.h/2)/1000,w:s.w/1000,h:s.h/1000
  }))
  const links=[]
  rooms.forEach((a,i)=>rooms.slice(i+1).forEach((b,j)=>{
    if(!spaces[i].rectangular || !spaces[i+j+1].rectangular) return
    const edge=shared(a,b)
    if(!edge) return
    const key=[a.id,b.id].sort().join(":")
    const {sides,vertical,lo,hi}=edge
    const passage=sides.find(r=>r.type==="passage")
    const suite=sides.find(r=>r.type==="suiteBath")
    const target=passage?sides.find(r=>r!==passage):suite||b
    const open=passage && (!target.type || ["passage","living","kitchens","dining"].includes(target.type))
    const social=sides.every(r=>["living","kitchens","dining"].includes(r.type))
    const garage=sides.some(r=>r.type==="garage") && sides.some(r=>r.type==="kitchens")
    const full=social && Math.abs(edge.thickness-.087)<1e-6 &&
      sides.every(r=>Math.abs(r[vertical?"h":"w"]-(hi-lo))<1e-6)
    const auto=full?"Zone":garage?"Hinged":open?"Open":(suite?sides.some(r=>r.type==="main"):passage)?"Hinged":"None"
    const config=settings[key]||{}
    const kind=config.kind==="Zone"&&!full?auto:config.kind??auto
    const span=hi-lo
    if(kind==="Zone") {
      links.push({...edge,key,kind,auto,full,len:span,wallThickness:edge.thickness,thickness:0,
        [vertical?"y":"x"]:(hi+lo)/2})
      return
    }
    const width=config.width??Math.min(kind==="Open"?1200:900,Math.round(span*1000)-80)
    const len=width/1000
    // Keep the private entrance near the passage end of the suite.
    const hall=suite && !vertical && rooms.find(r=>r.type==="passage" && shared(r,suite)?.vertical)
    const far=config.far??(garage || (hall?hall.x>suite.x:target.type==="main" || target.type==="bed" || (vertical && target.type==="bath")))
    const side=config.side??(garage?(sides[0].type==="garage"?1:-1):(sides[0]===target?-1:1))
    const position=config.position??(open?.5:far?1:0)
    const inset=Math.min(.15,Math.max(0,(span-len)/2))
    const travel=Math.max(0,span-len-2*inset)
    const along=lo+inset+len/2+position*travel
    const d={...edge,full,key,kind,auto,far,side,position,travel,width,len,[vertical?"y":"x"]:along}
    if(kind!=="None") {
      const dest=sides[side===-1?0:1]
      d.invalid=width<650 || len>span-.04+1e-6 || (kind==="Hinged" && len>dest[vertical?"w":"h"])
      if(kind==="Hinged" && !d.invalid) {
        const hinge=far?-1:1,pivot=along-hinge*len/2
        const face=d[vertical?"x":"y"]+side*d.thickness/2
        d.swing={id:dest.id,side,far,position,matrix:vertical?[0,hinge,side,0,face,pivot]:[hinge,0,0,side,pivot,face]}
      }
    }
    links.push(d)
  }))
  const doors=links.filter(d=>d.kind!=="None"&&!d.invalid)
  // Allocate half of the former partition strip to each adjoining zone.
  const zones=doors.filter(d=>d.kind==="Zone")
  for(const z of zones) {
    const [a,b]=z.sides
    const axis=z.vertical?"x":"y",size=z.vertical?"w":"h"
    const half=z.wallThickness/2
    a[size]+=half
    b[axis]-=half
    b[size]+=half
    a.area+=half*z.len
    b.area+=half*z.len
  }
  const edges=exposedEdges(walls,spaces,rooms)
  const {automatic,unplaced}=garageOpenings(edges,rooms,tags,doors,items)
  const exterior={doors:[...doors],freeform:true,automatic,unplaced}
  resolveOpenings(exterior,[...items,...automatic],edges)
  const allDoors=exterior.doors
  const fits=spaces.map((s,i)=>fitSpace(s,tags[i],rooms[i],allDoors))
  // Keep the table clear of the island and the lounge clear of occupied chairs.
  for(const [i,r] of rooms.entries()) {
    if(r.type!=="dining") continue
    const neighbours=zones.filter(d=>d.sides.includes(r)).map(d=>d.sides.find(b=>b!==r))
    const kitchen=neighbours.find(b=>b.type==="kitchens")
    if(kitchen) fits[i].layout=diningLayout(r,allDoors,fits[rooms.indexOf(kitchen)].layout,tags[i].furniture)
    for(const living of neighbours.filter(b=>b.type==="living")) {
      const j=rooms.indexOf(living)
      fits[j].layout=livingLayout(living,allDoors,fits[i].layout,tags[j].furniture)
    }
  }
  for(const [i,fit] of fits.entries()){
    if(fit?.layout?.focus!=="Fireplace")continue
    const {room,layout}=fit
    const windows=windowSpans(room,exterior.openings)
    if(!windows.length)continue
    const blocked=[...windows,...doorZones(room,allDoors),...fits.flatMap(f=>f?.layout?.dining&&f.layout.placement?[f.layout.placement.access]:[])]
    layout.options=layout.options.filter(({wall,pieces,access})=>{
      const fire=pieces.find(p=>p.kind==="focus")
      const reverse=wall.angle>=180
      const centre=fire.a+fire.w/2
      const point=focalPosition(room,{kind:"focus",w:fire.w,h:fire.h},wall.angle,
        [...blocked,access,...pieces.filter(p=>p!==fire).map(p=>p.box)],reverse?wall.span-centre:centre)
      if(!point)return false
      const along=wall.angle%180?point.y:point.x
      fire.a=(reverse?wall.span-along:along)-fire.w/2
      fire.box=wall.rect(fire.a,fire.b,fire.w,fire.h)
      return true
    })
    layout.count=layout.options.length
    layout.index=(tags[i].furniture?.index||0)%Math.max(1,layout.count)
    layout.placement=layout.options[layout.index]
  }
  return {rooms,links,doors,fits,zones,exterior}
}
