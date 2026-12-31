import { evaluate, fits } from "./layoutEditor.mjs"
export const options = [
  ["Linear barn", "The living space separates the main suite from the guest rooms."],
  ["L-shaped", "The bedroom wing turns away from the living space. A shared passage keeps bedroom traffic out of the kitchen."],
  ["Twin pavilions", "The passage ends at the main bedroom. The link opens into dining, with space for an optional guest WC beside the link."],
]
const required = ["kitchens","dining","living","Scullery","halfBaths","main","suiteBath","bed","bed","bath"]
export function concept(schedule, variant, absorb = true, linen = false, perpendicular = false) {
  const rooms = schedule.filter(r => r.zone !== "Outdoor")
  const expected=variant===2 ? required.filter(t=>!["Scullery","halfBaths"].includes(t) || rooms.some(r=>r.type===t)) : required
  if (rooms.length !== expected.length || expected.some(t => rooms.filter(r => r.type === t).length !== (t === "bed" ? 2 : 1))) return null
  const pair = rooms.filter(r => r.type === "bed")
  const by = Object.fromEntries(rooms.map(r => [r.type,r]))
  const boxes = [], doors = []
  const put = (r,x,y,w,h) => {
    const b = { ...r, x,y,w,h }
    boxes.push(b)
    return b
  }
  const hall = (x,y,w,h) => put({ zone:"Passage", name:"Passage",area:w*h },x,y,w,h)
  const gap = (x,y,len,vertical=false) => doors.push({x,y,len,vertical})
  const row = (list,x,y,h) => list.map(r => {
    const w = r.area/h
    const box = put(r,x,y,w,h)
    x += w
    return box
  })
  const col = (list,x,y,w) => list.map(r => {
    const h = r.area/w
    const box = put(r,x,y,w,h)
    y += h
    return box
  })
  const sum = list => list.reduce((n,r) => n+r.area,0)
  const top = [by.Scullery,by.kitchens,by.halfBaths].filter(Boolean)
  const bottom = [by.dining,by.living]
  const span = Math.sqrt(pair[0].area)
  const passage = 1.05
  const socialArea = sum(top)+sum(bottom)
  if (variant === 2) {
    const depth = span + passage
    const serviceWidth = ((by.Scullery?.area ?? 0) + by.kitchens.area)/depth
    const linkX = serviceWidth + by.dining.area/(2*depth)
    if (perpendicular) {
      // Turn the social ridge towards the link. Keep the wet services together
      // at the far gable and leave a clear route through living and dining.
      const x=linkX-depth/2
      col([by.living,by.dining],x,0,depth)
      row([by.Scullery,by.kitchens].filter(Boolean),x,sum(bottom)/depth,serviceWidth)
    } else {
      col([by.Scullery,by.kitchens].filter(Boolean),0,0,serviceWidth)
      row(bottom,serviceWidth,0,depth)
    }
    const linkDepth = by.halfBaths?.length ?? 1.8
    const link = hall(linkX-.75,-linkDepth,1.5,linkDepth)
    link.type = "link"
    link.name = "Link"
    if (by.halfBaths) put({...by.halfBaths,linkOnly:true},linkX+.75,-linkDepth,by.halfBaths.width,linkDepth)
    // Reserve clear width behind the open leaf without shortening either bedroom.
    const bath = {...by.bath, area:Math.max(by.bath.area, 1.75*span)}
    const guestRooms = [pair[0],bath,pair[1]]
    const run = sum(guestRooms)/span
    const suite = [by.main,by.suiteBath]
    const length = run + sum(suite)/(absorb ? span : depth)
    const left = Math.max(linkX+.75-run, Math.min(linkX-.75,(serviceWidth+sum(bottom)/depth-length)/2))
    const y = -linkDepth-depth
    const [end] = row(guestRooms,left,y,span)
    const reclaimed = linen ? 0.6 : end.w
    if (linen) {
      put({type:"linen",name:"Linen",zone:"Service",area:reclaimed*passage},left,y+span,reclaimed,passage)
    } else {
      end.h = depth
      end.area = end.w*depth
      end.extension = passage
    }
    const corridor = hall(left+reclaimed,y+span,run-reclaimed,passage)
    corridor.linenEnd = linen
    // Reuse the last stretch of corridor or shorten the building to keep the brief areas.
    row(suite.map(r=>({...r,area:absorb ? r.area*depth/span : r.area})),left+run,y,depth)
    const plan = evaluate(boxes)
    if (!fits(boxes) || plan.disconnected.length) return null
    return {...plan,perpendicular,circulation:corridor.area+link.area,reclaimed:reclaimed*passage,pavilionWidth:depth}
  }
  const w = Math.sqrt(socialArea*1.44)
  const t = sum(top)/w, d = sum(bottom)/w, h = t+d
  const [sc,k,wc] = row(top,0,0,t)
  const [dining,living] = row(bottom,0,t,d)
  gap(sc.w,t/2,0.82,true)
  gap(wc.x+wc.w/2,t,0.8)
  gap((k.x+dining.w)/2,t,dining.w-k.x-0.05)
  gap((dining.w+wc.x)/2,t,wc.x-dining.w-0.05)
  gap(dining.w,t+d/2,d-0.14,true)
  const guests = [pair[0],by.bath,pair[1]]
  const suite = [by.suiteBath,by.main]
  if (variant === 0) {
    const gh = sum(guests)/span
    const start = (h-gh)/2
    const wing = col(guests,-span-passage,start,span)
    hall(-passage,start,passage,gh)
    wing.forEach(b => gap(-passage,b.y+b.h/2,0.85,true))
    gap(0,t+d/2,1,true)
    const [bath,main] = col(suite,w,0,sum(suite)/h)
    gap(w+main.w/2,bath.h,0.85)
    gap(w,Math.max(t,main.y)+1,0.85,true)
  } else if (variant === 1) {
    const wing = col([...suite,...guests],w+passage,0,span)
    const start = wing[1].y
    hall(w,start,passage,sum([...guests,by.main])/span)
    wing.slice(1).forEach(b => gap(b.x,b.y+b.h/2,0.85,true))
    gap(w+passage+span/2,start,0.85)
    gap(w,t+d/2,1,true)
  }
  // Reject custom proportions that move an opening beyond its shared wall.
  const epsilon = 1e-6
  for (const {x,y,len,vertical} of doors) {
    if (len <= 0) return null
    const neighbours = boxes.filter(b => {
      const offset = vertical ? x-b.x : y-b.y
      const edge = vertical ? b.w : b.h
      const along = vertical ? y-b.y : x-b.x
      return Math.min(Math.abs(offset),Math.abs(offset-edge)) < epsilon &&
        along >= len/2-epsilon && along+len/2 <= (vertical ? b.h : b.w)+epsilon
    })
    if (neighbours.length !== 2) return null
  }
  const circulation = boxes.filter(b => b.zone === "Passage").reduce((n,b)=>n+b.area,0)
  const minX = Math.min(...boxes.map(b=>b.x)), minY = Math.min(...boxes.map(b=>b.y))
  const width = Math.max(...boxes.map(b=>b.x+b.w))-minX
  const depth = Math.max(...boxes.map(b=>b.y+b.h))-minY
  return {boxes,doors,circulation,minX,minY,width,depth,pavilionWidth:null}
}
