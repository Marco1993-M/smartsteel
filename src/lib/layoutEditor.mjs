const eps = 1e-6
export function fits(boxes) {
  return boxes.every((a,i) => [a.x,a.y,a.w,a.h].every(Number.isFinite) &&
    Math.min(a.w,a.h)>=(a.type === "linen" ? 0.6 : 0.8) && Math.max(a.w,a.h)<=50 &&
    boxes.slice(i+1).every(b => a.x+a.w<=b.x+eps || b.x+b.w<=a.x+eps ||
      a.y+a.h<=b.y+eps || b.y+b.h<=a.y+eps))
}

// A connection must lie on an edge shared by two compatible spaces.
function opening(a,b) {
  const vertical = Math.min(Math.abs(a.x+a.w-b.x),Math.abs(b.x+b.w-a.x))<eps
  if (!vertical && Math.min(Math.abs(a.y+a.h-b.y),Math.abs(b.y+b.h-a.y))>=eps) return
  const x = Math.max(a.x,b.x), y = Math.max(a.y,b.y)
  const span = vertical ? Math.min(a.y+a.h,b.y+b.h)-y : Math.min(a.x+a.w,b.x+b.w)-x
  if (span<.8-eps) return
  const pair = (u,v) => (a.type===u && b.type===v)||(a.type===v && b.type===u)
  if ((a.linkOnly || b.linkOnly) && !(pair("link","halfBaths") && vertical)) return
  const social = a.zone==="Social" && b.zone==="Social"
  const hall = a.zone==="Passage" ? b : b.zone==="Passage" ? a : null
  if (hall?.type==="linen") return vertical ? {vertical,x,y:y+span/2,len:span-.12} : null
  if (!vertical && (a.linenEnd || b.linenEnd) && hall?.type==="bed" &&
      Math.abs(x-(a.linenEnd?a:b).x)<eps && span>=1.1) {
    return {vertical,x:x+.55,y,len:.9}
  }
  if (!(social || pair("suiteBath","main") || pair("Scullery","kitchens") ||
      pair("main","living") || pair("main","dining") ||
      ([a,b].some(r=>r.type==="halfBaths") && [a,b].some(r=>["living","dining"].includes(r.type))) ||
      (hall && (["Passage","Social"].includes(hall.zone) || ["bed","bath","study","main","halfBaths"].includes(hall.type))))) return
  return {vertical,x:vertical?x:x+span/2,y:vertical?y+span/2:y,len:social?span-.05:Math.min(.9,span-.04)}
}

export function evaluate(boxes) {
  const doors = [], links = boxes.map(()=>[])
  boxes.forEach((a,i)=>boxes.forEach((b,j)=>{
    if (j<=i) return
    const door = opening(a,b)
    if (!door) return
    links[i].push(j)
    links[j].push(i)
    doors.push(door)
  }))
  const seen = new Set([boxes.findIndex(r=>r.type==="living")])
  for (const i of seen) for (const j of links[i]) seen.add(j)
  const minX = Math.min(...boxes.map(r=>r.x)), minY = Math.min(...boxes.map(r=>r.y))
  return {boxes, doors, minX, minY,
    width:Math.max(...boxes.map(r=>r.x+r.w))-minX,
    depth:Math.max(...boxes.map(r=>r.y+r.h))-minY,
    disconnected:boxes.filter((_,i)=>!seen.has(i))}
}

export function dragBox(boxes,room,dx,dy,resize) {
  function snap(value,axis,size) {
    const edges = boxes.filter(b=>b!==room).flatMap(b=>[b[axis],b[axis]+b[size]])
    const stops = resize ? edges.map(n=>n-room[axis]) : edges.flatMap(n=>[n,n-room[size]])
    const closest = stops.reduce((a,b)=>Math.abs(b-value)<Math.abs(a-value)?b:a)
    return Math.abs(closest-value)<.14 ? closest : Math.round(value*10)/10
  }
  const geometry = resize ? {w:snap(room.w+dx,"x","w"),h:snap(room.h+dy,"y","h")} :
    {x:snap(room.x+dx,"x","w"),y:snap(room.y+dy,"y","h")}
  return {...room,...geometry,area:resize?geometry.w*geometry.h:room.area}
}

export function mirrorSocial(boxes,locked) {
  const link = boxes.find(r=>r.type==="link")
  if (!link) return null
  const dining=boxes.find(b=>b.type==="dining")
  const axis = 2*dining.x+dining.w
  const next = boxes.map(b=>b.y>=0 && Math.abs(axis-2*b.x-b.w)>eps ? {...b,x:axis-b.x-b.w} : b)
  if (next.some((b,i)=>locked.includes(b.id) && Math.abs(b.x-boxes[i].x)>eps)) return null
  return fits(next) && !evaluate(next).disconnected.length ? next : null
}

// Reorder the guest wing and reflect the social zones independently.
export function alternatives(boxes,locked) {
  const guests = boxes.filter(b=>b.type==="bed" || b.type==="bath")
  const link = boxes.find(r=>r.type==="link")
  if (link) {
    // Keep the shared bathroom between the guest rooms. Mirror the whole social wing.
    const mirrored = mirrorSocial(boxes,locked)
    const beds = boxes.filter(b=>b.type==="bed")
    const swapped = exchange(boxes,beds[0],beds[1],locked)
    return [mirrored,swapped].filter(Boolean)
  }
  const horizontal = Math.abs(guests[0].y-guests[1].y)<eps
  const axis = horizontal?"x":"y", size = horizontal?"w":"h"
  const lounge = boxes.filter(b=>["dining","living"].includes(b.type))
  const left = Math.min(...lounge.map(b=>b.x)), right = Math.max(...lounge.map(b=>b.x+b.w))
  const candidates = []
  for (const shift of [1,2,0]) for (const flip of [true,false]) {
    let start = Math.min(...guests.map(b=>b[axis]))
    const positions = new Map()
    for (const g of guests.slice(shift).concat(guests.slice(0,shift))) {
      positions.set(g,start)
      start+=g[size]
    }
    const next = boxes.map(b=>{
      if (!b.id || locked.includes(b.id)) return b
      if (positions.has(b)) return {...b,[axis]:positions.get(b)}
      if (flip && lounge.includes(b)) return {...b,x:left+right-b.x-b.w}
      return b
    })
    if (next.some((b,i)=>Math.hypot(b.x-boxes[i].x,b.y-boxes[i].y)>eps) &&
        fits(next) && !evaluate(next).disconnected.length) candidates.push(next)
  }
  return candidates
}

// Exchange endpoints of a continuous strip. Intermediate rooms slide by
// the difference in lengths, so every room keeps its dimensions.
export function exchange(boxes, a, b, locked=[]) {
  if (!a?.id || !b?.id || a===b || locked.includes(a.id) || locked.includes(b.id)) return null
  // Temporarily restore the full passage for a strip swap, then extend
  // whichever room now occupies the end bay.
  const end = boxes.find(r=>r.extension)
  if (end && (a===end || b===end)) {
    const hall = boxes.find(r=>r.zone==="Passage" && !r.type)
    const other = a===end ? b : a
    if (!["bed","bath"].includes(other.type) || Math.abs(end.x+end.w-hall.x)>eps) return null
    const base = boxes.map(r=>{
      if (r===end) return {...r,extension:0,h:r.h-r.extension,area:r.w*(r.h-r.extension)}
      if (r===hall) return {...r,x:end.x,w:r.w+end.w,area:(r.w+end.w)*r.h}
      return r
    })
    const result=exchange(base,base[boxes.indexOf(a)],base[boxes.indexOf(b)],locked)
    if (!result) return null
    const terminal=result[boxes.indexOf(other)]
    const next=result.map(r=>{
      if (r===terminal) return {...r,extension:hall.h,h:r.h+hall.h,area:r.w*(r.h+hall.h)}
      if (r.zone==="Passage" && !r.type) return {...r,x:r.x+terminal.w,w:r.w-terminal.w,area:(r.w-terminal.w)*r.h}
      return r
    })
    return fits(next) && !evaluate(next).disconnected.length ? next : null
  }
  let next
  if (Math.abs(a.w-b.w)<eps && Math.abs(a.h-b.h)<eps) {
    next=boxes.map(r=>r===a?{...a,x:b.x,y:b.y}:r===b?{...b,x:a.x,y:a.y}:r)
  } else {
    const axis = Math.abs(a.x-b.x)<eps && Math.abs(a.w-b.w)<eps ? "y" :
      Math.abs(a.y-b.y)<eps && Math.abs(a.h-b.h)<eps ? "x" : null
    if (!axis) return null
    const size = axis==="x"?"w":"h"
    const cross = axis==="x"?"y":"x", depth = axis==="x"?"h":"w"
    const [first,last] = a[axis]<b[axis]?[a,b]:[b,a]
    const strip = boxes.filter(r=>r[axis]>=first[axis] && r[axis]<=last[axis] &&
      Math.abs(r[cross]-a[cross])<eps && Math.abs(r[depth]-a[depth])<eps).sort((u,v)=>u[axis]-v[axis])
    if (strip.some((r,i)=>!r.id || locked.includes(r.id) ||
        (i && Math.abs(strip[i-1][axis]+strip[i-1][size]-r[axis])>eps))) return null
    const offset=last[size]-first[size]
    next=boxes.map(r=>!strip.includes(r)?r:{...r,[axis]:r===last?first[axis]:r[axis]+offset+(r===first?last[axis]-first[axis]:0)})
  }
  return fits(next) && !evaluate(next).disconnected.length ? next : null
}

// Grow the sleeping wing along its ridge. Keep the link fixed and try the
// opposite end if extending to the right would move a lock or lose access.
export function editRoom(boxes, edit, locked) {
  const room = boxes.find(b=>b.id===edit.id)
  const delta = edit.w-room.w
  const link = boxes.find(b=>b.type==="link")
  if (!link || !["bed","bath","study","main","suiteBath"].includes(room.type) || Math.abs(delta)<eps)
    return boxes.map(b=>b===room?edit:b)

  const hall = boxes.find(b=>b.zone==="Passage" && !b.type)
  const guest = room.type==="bed" || room.type==="bath" || room.type==="study"
  for (const left of [false,true]) {
    const shift = left ? -delta : 0
    const next = boxes.map(b=>{
      if (b===room) return {...edit,x:room.x+shift}
      if (b===hall) {
        const extension = guest ? delta : 0
        const start = b.x+shift+(room.extension ? delta : 0)
        const end = b.x+b.w+shift+extension
        return {...b,x:start,w:end-start,area:(end-start)*b.h}
      }
      if (b.y>=0 || b===link || b.linkOnly) return b
      const dx = shift+(b.x>=room.x+room.w-eps ? delta : 0)
      return dx ? {...b,x:b.x+dx} : b
    })
    const passage = next[boxes.indexOf(hall)]
    if (passage.x>link.x+eps || passage.x+passage.w<link.x+link.w-eps) continue
    if (next.some((b,i)=>locked.includes(b.id) && boxes[i]!==b)) continue
    if (fits(next) && !evaluate(next).disconnected.length) return next
  }
  return null
}

// The guest WC shares the link's end walls. Move the sleeping wing as a unit.
export function resizeLink(boxes,w,h,locked) {
  const link=boxes.find(b=>b.type==="link")
  const dx=(w-link.w)/2
  const next=boxes.map(b=>{
    if (b===link) return {...b,x:b.x-dx,w,h,y:-h,area:w*h}
    if (b.linkOnly) return {...b,x:b.x+(b.x<link.x?-dx:dx),h,y:-h,area:b.w*h}
    return b.y<0 ? {...b,y:b.y+link.h-h} : b
  })
  const hall=next.find(b=>b.zone==="Passage" && !b.type)
  if (link.x-dx<hall.x-eps || link.x-dx+w>hall.x+hall.w+eps) return null
  if (next.some((b,i)=>locked.includes(b.id) && ["x","y","w","h"].some(k=>Math.abs(b[k]-boxes[i][k])>eps))) return null
  return fits(next) && !evaluate(next).disconnected.length ? next : null
}

// Insert a passage-facing bay before the selected room.
export function addBay(boxes,type,locked,id,before) {
  const hall=boxes.find(b=>b.zone==="Passage" && !b.type)
  const main=boxes.find(b=>b.type==="main")
  const start=before?.x ?? main.x
  const h=hall.y-main.y
  let count=boxes.filter(b=>b.type===type).length
  const prefix={bed:"Bedroom",bath:"Bathroom",study:"Study"}[type]
  while (boxes.some(b=>b.name===prefix+" "+(count+(type==="study"?1:2)))) count++
  const [name,w]={bed:[`Bedroom ${count+2}`,h],bath:[`Bathroom ${count+2}`,1.75],
    study:[count?`Study ${count+1}`:"Study",2.5]}[type]
  const next=boxes.map(b=>{
    if (b===hall) return {...b,w:b.w+w,area:(b.w+w)*b.h}
    return b.y<=main.y+eps && b.x>=start-eps ? {...b,x:b.x+w} : b
  })
  if (next.some((b,i)=>locked.includes(b.id) && b!==boxes[i])) return null
  next.push({id,type,name,zone:"Private",x:start,y:main.y,w,h,area:w*h})
  return fits(next) && !evaluate(next).disconnected.length ? next : null
}

export function addGuestWC(boxes,side,id) {
  const link=boxes.find(b=>b.type==="link")
  if (!link || boxes.some(b=>b.linkOnly)) return null
  const w=1.2,h=link.h
  const x=side==="left"?link.x-w:link.x+link.w
  const next=[...boxes,{id,type:"halfBaths",name:"Guest WC",zone:"Service",
    linkOnly:true,x,y:link.y,w,h,area:w*h}]
  return fits(next) && !evaluate(next).disconnected.length ? next : null
}

// Repack the passage-facing rooms around the fixed link. Prefer keeping
// the suite in place, but try other anchors to respect locked rooms.
export function removeRoom(boxes,room,locked=[]) {
  if (!room || locked.includes(room.id)) return null
  const remaining=boxes.filter(b=>b!==room)
  if (room.linkOnly) return remaining
  const guest=b=>["bed","study","bath"].includes(b.type)
  if (!guest(room)) return null
  const bays=remaining.filter(guest).sort((a,b)=>a.x-b.x)
  if (!bays.length) return null
  const main=boxes.find(b=>b.type==="main")
  const hall=boxes.find(b=>b.zone==="Passage" && !b.type)
  const link=boxes.find(b=>b.type==="link")
  const linen=boxes.find(b=>b.type==="linen")
  const total=bays.reduce((sum,b)=>sum+b.w,0)
  // Give the reclaimed corridor to a bedroom rather than a narrow bathroom.
  const bed=bays.find(b=>b.type==="bed")
  if (!linen && bays[0].type==="bath" && bed) bays.unshift(...bays.splice(bays.indexOf(bed),1))
  const cupboard=!!linen || total-bays[0].w<link.w-eps
  const inset=cupboard ? .6 : bays[0].w
  const low=link.x+link.w-total,high=link.x-inset
  if (low>high+eps) return null
  const offsets=new Map()
  let cursor=0
  for (const b of bays) { offsets.set(b,cursor); cursor+=b.w }
  const anchors=[main.x-total,...bays.map(b=>b.x-offsets.get(b))]
  for (const anchor of anchors) {
    const left=Math.max(low,Math.min(high,anchor))
    const next=remaining.map(b=>{
      if (guest(b)) {
        const extension=!cupboard && b===bays[0]?hall.h:0
        const h=hall.y-main.y+extension
        return {...b,x:left+offsets.get(b),h,extension,area:b.w*h}
      }
      if (b===hall) return {...b,x:left+inset,w:total-inset,area:(total-inset)*b.h,linenEnd:cupboard}
      if (b===linen) return {...b,x:left}
      if (b===main || b.type==="suiteBath") return {...b,x:left+total+(b.x-main.x)}
      return b
    })
    if (next.some((b,i)=>locked.includes(b.id) && ["x","y","w","h"].some(k=>Math.abs(b[k]-remaining[i][k])>eps))) continue
    if (cupboard && !linen) next.push({type:"linen",name:"Linen",zone:"Service",x:left,y:hall.y,w:.6,h:hall.h,area:.6*hall.h})
    if (fits(next) && !evaluate(next).disconnected.length) return next
  }
  return null
}

// Keep the link on the passage and on a room that can receive its opening.
export function slideLink(boxes,delta,locked,offset=0) {
  const link=boxes.find(b=>b.type==="link")
  const hall=boxes.find(b=>b.zone==="Passage" && !b.type)
  if (boxes.some(b=>b.linkOnly && locked.includes(b.id))) return null
  if (boxes.some(b=>b.type==="spine")) return null
  const desired=link.x+Math.round(delta*20)/20
  const hosts=boxes.filter(b=>Math.abs(b.y)<eps && b.zone==="Social")
  const choices=hosts.flatMap(b=>{
    const lo=Math.max(hall.x,b.x,b.x+offset)
    const hi=Math.min(hall.x+hall.w,b.x+b.w,b.x+b.w+offset)-link.w
    return hi<lo-eps?[]:[Math.max(lo,Math.min(hi,desired))]
  }).sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired))
  if (!choices.length) return null
  const next=boxes.map(b=>b===link || b.linkOnly?{...b,x:b.x+choices[0]-link.x}:b)
  return fits(next) && !evaluate(next).disconnected.length?next:null
}

// A second link belongs to the lounge. Rebuild it on each move so it
// cannot survive reattachment or accumulate on successive drags.
export function moveLounge(boxes,edit,perpendicular,offset=0) {
  const next=boxes.filter(b=>!b.automatic).map(b=>b.id===edit.id?edit:b)
  const dining=next.find(b=>b.type==="dining")
  const link=next.find(b=>b.type==="link")
  const left=edit.x<dining.x
  const gap=left?dining.x-edit.x-edit.w:edit.x-dining.x-dining.w
  if (gap>eps) {
    if (gap<.8-eps) return null
    const passage=(type,x,y,w,h)=>next.push({type,x,y,w,h,area:w*h,name:"Link",zone:"Passage",automatic:true})
    let host=dining
    if (perpendicular && edit.y<dining.y) {
      passage("spine",link.x,0,link.w,dining.y)
      host=next.at(-1)
    }
    const top=Math.max(host.y,edit.y),bottom=Math.min(host.y+host.h,edit.y+edit.h)
    const h=Math.min(link.w,bottom-top)
    const x=left?edit.x+edit.w:host.x+host.w
    const w=left?host.x-x:edit.x-x
    if (h<.9 || w<.8 || (perpendicular && w+(left?-offset:offset)<.8)) return null
    passage("bridge",x,(top+bottom-h)/2,w,h)
  }
  return fits(next) && !evaluate(next).disconnected.length?next:null
}

// Grow the service bay away from dining, keeping the kitchen's net area.
export function serviceBay(boxes,perpendicular,side) {
  const kitchen=boxes.find(b=>b.type==="kitchens")
  const dining=boxes.find(b=>b.type==="dining")
  const sc=boxes.find(b=>b.type==="Scullery")
  const span=perpendicular?dining.w:dining.h
  const area=kitchen.w*kitchen.h
  const depth=(area+(side?5:0))/span
  const split=side?5/depth:0
  const start=perpendicular?dining.x:dining.y
  const atLink=perpendicular && kitchen.y<dining.y
  const end=perpendicular?(atLink?0:dining.y+dining.h):kitchen.x<dining.x?dining.x-depth:dining.x+dining.w
  const rect=(a,w)=>perpendicular?{x:a,y:end,w,h:depth}:{x:end,y:a,w:depth,h:w}
  const next=boxes.filter(b=>b!==sc).map(b=>{
    if (b===kitchen) return {...b,...rect(start+(side==="first"?split:0),span-split),area}
    if (atLink && b.y>=dining.y-eps) return {...b,y:b.y+depth-dining.y}
    return b
  })
  if (side) next.push({type:"Scullery",name:"Scullery",zone:"Service",id:"Scullery",area:5,
    ...rect(start+(side==="first"?0:span-split),split)})
  return fits(next) && !evaluate(next).disconnected.length ? next : null
}

// Slide a complete wing along the fixed connector. Snap inside the range
// where the receiving room still covers the entire width of the link.
export function movePavilion(boxes,social,delta,perpendicular,offsetMm,locked) {
  const link=boxes.find(b=>b.type==="link")
  const belongs=b=>social ? b.y>=0 : b.y<0 && b!==link && !b.linkOnly
  if (boxes.some(b=>belongs(b) && (locked.includes(b.id) || b.type==="spine"))) return null
  const projected=social && perpendicular
  const offset=projected?offsetMm/1000:0
  const host=boxes.find(b=>social ? Math.abs(b.y)<eps && b.zone==="Social" &&
    b.x+offset<=link.x+eps && b.x+offset+b.w>=link.x+link.w-eps :
    b.zone==="Passage" && !b.type)
  if (!host) return null
  const margin=projected ? .3 : 0
  const lo=Math.min(0,Math.ceil((link.x+link.w-host.x-host.w-offset+margin-eps)*20))
  const hi=Math.max(0,Math.floor((link.x-host.x-offset-margin+eps)*20))
  const steps=Math.max(lo,Math.min(hi,Math.round(delta*20)))
  const next=projected?boxes:boxes.map(b=>belongs(b)?{...b,x:b.x+steps/20}:b)
  if (!fits(next) || evaluate(next).disconnected.length) return null
  return {next,offsetMm:offsetMm+(projected?steps*50:0),distance:steps*50}
}
