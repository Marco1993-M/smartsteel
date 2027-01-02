import {doorZones,overlaps} from "./fixtureGeometry.mjs"

export const sizes={
  "Three-seater":[2.25,.9,"sofa"],"Two-seater":[1.8,.9,"sofa"],
  "Armchair":[.76,.8,"armchair"],"Coffee table":[1.2,.65,"coffee"],
  "TV unit":[1.6,.36,"focus"],"Fireplace":[1.6,.36,"focus"]
}

// Store centres relative to the finished room so moving the wing moves the group.
export function captureLounge(room,layout) {
  const p=layout.placement
  return (p?.pieces||[]).map(({kind,box,w,h,a})=>({
    kind,w,h,x:box.x+box.w/2-room.x,y:box.y+box.h/2-room.y,angle:p.wall.angle,
    faceRight:kind==="armchair" && a<p.pieces[0].a,
    name:kind==="focus"?layout.focus:kind==="sofa"?(w<2?"Two-seater":"Three-seater"):
      kind==="coffee"?"Coffee table":kind==="chaise"?"Chaise":"Armchair"
  }))
}

export function position(room,item,x,y,angle=item.angle) {
  const w=angle%180?item.h:item.w,h=angle%180?item.w:item.h
  const clamp=(v,size,span)=>Math.max(size/2,Math.min(span-size/2,v))
  x=clamp(x,w,room.w)
  y=clamp(y,h,room.h)
  if(item.kind==="focus") {
    if(angle===0) y=room.h-h/2
    if(angle===90) x=w/2
    if(angle===180) y=h/2
    if(angle===270) x=room.w-w/2
  }
  return {...item,x,y,angle}
}

export function manualLayout(room,items,doors,openings,dining) {
  const blocked=doorZones(room,doors.filter(d=>d.kind!=="Zone"))
  const backing=[...doorZones(room,doors.filter(d=>d.kind==="Zone")),...windowSpans(room,openings)]
  const pieces=items.map(item=>{
    const {x,y,w,h,angle}=position(room,item,item.x,item.y)
    const width=angle%180?h:w,height=angle%180?w:h
    const cx=room.x+x,cy=room.y+y
    const box={x:cx-width/2,y:cy-height/2,w:width,h:height}
    return {...item,x,y,box,transform:`translate(${cx} ${cy}) rotate(${angle}) translate(${-w/2} ${-h/2})`}
  })
  const warnings=new Set()
  for(const [i,p] of pieces.entries()) {
    const hit=b=>overlaps(p.box,b)
    if(p.box.w>room.w || p.box.h>room.h) warnings.add("Piece exceeds room size")
    if(blocked.some(hit)) warnings.add("Keep doorways and swings clear")
    if(p.kind==="focus" && backing.some(hit)) warnings.add("Choose a solid wall for the focal point")
    if(dining.some(hit)) warnings.add("Allow space for dining chairs")
    if(pieces.slice(0,i).some(q=>hit(q.box))) warnings.add("Furniture overlaps")
  }
  return {social:true,manual:true,backing,warnings:[...warnings],zones:[...blocked,...dining],
    placement:{pieces,wall:{angle:0},label:{x:room.x+room.w/2,y:room.y+room.h/2}}}
}

// Windows occupy the glazing span on their own wall, without a door swing.
export function windowSpans(room,openings) {
  return openings.filter(d=>d.opening.kind==="Window"&&d.sides.includes(room)).map(d=>{
    const high=d.sides[0]===room
    return d.vertical?{x:room.x+(high?room.w-.001:0),y:d.y-d.len/2,w:.001,h:d.len}:
      {x:d.x-d.len/2,y:room.y+(high?room.h-.001:0),w:d.len,h:.001}
  })
}

// Find the closest clear centre, including exact fits between two obstacles.
export function focalPosition(room,item,angle,obstacles,preferred) {
  const vertical=angle%180!==0
  const k=vertical?"y":"x",size=vertical?"h":"w",span=room[size],half=item.w/2
  if(span<item.w-1e-6)return null
  const target=preferred??span/2
  const candidates=[target,half,span-half,...obstacles.flatMap(b=>[b[k]-room[k]-half,b[k]-room[k]+b[size]+half])]
  for(const along of candidates.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))){
    if(along<half-1e-6||along>span-half+1e-6)continue
    const p=position(room,item,along,along,angle)
    const w=vertical?item.h:item.w,h=vertical?item.w:item.h
    const box={x:room.x+p.x-w/2,y:room.y+p.y-h/2,w,h}
    if(!obstacles.some(b=>overlaps(box,b)))return p
  }
  return null
}
