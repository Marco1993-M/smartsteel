import { enclosed, valid, along } from "./freeform.mjs"
import { library } from "./smartLayout.mjs"

export const functions=["main","suiteBath","bed","bath","halfBaths","study"]
const line=(x,y,u,v,type="external")=>({a:{x,y},b:{x:u,y:v},type})
export function bounds(s) {
  return {l:s.anchor.x-s.w/2-75,r:s.anchor.x+s.w/2+75,
    t:s.anchor.y-s.h/2-75,b:s.anchor.y+s.h/2+75}
}
export function wing(s,walls) {
  if(!s?.rectangular) return false
  const {l,r,t,b}=bounds(s)
  return [[l,t,r,t],[l,b,r,b],[l,t,l,b],[r,t,r,b]].every(coords=>{
    const edge=line(...coords),k=along(edge),n=k==="x"?"y":"x"
    let cursor=edge.a[k]
    const spans=walls.filter(w=>w.type==="external" && along(w)===k && w.a[n]===edge.a[n])
      .map(w=>[Math.min(w.a[k],w.b[k]),Math.max(w.a[k],w.b[k])]).sort((a,b)=>a[0]-b[0])
    for(const [a,z] of spans) if(a<=cursor) cursor=Math.max(cursor,z)
    return cursor>=edge.b[k]
  })
}

// Move an end wing along the common facade. Rebuild only the common
// line, which may have been drawn in multiple overlapping runs.
export function offsetWing(walls,s,ref,offset) {
  const {l,r,t,b}=bounds(s),other=bounds(ref)
  const seam=r===other.l?r:l===other.r?l:null
  const dy=other.b+offset-b
  if(seam===null || !Number.isInteger(dy) || t+dy>=other.b || b+dy<=other.t) return null
  const outer=seam===r?l:r
  const top=Math.min(t,other.t),bottom=Math.max(b,other.b)
  const fixed=[]
  for(const w of walls) {
    const k=along(w),n=k==="x"?"y":"x",lo=Math.min(w.a[k],w.b[k]),hi=Math.max(w.a[k],w.b[k])
    if(k==="x" && [t,b].includes(w.a[n]) && lo===l && hi===r) continue
    if(k==="y" && w.a.x===outer && lo===t && hi===b) continue
    if(k==="y" && w.a.x===seam && lo>=top && hi<=bottom) continue
    if(k==="x" && lo<r && hi>l && w.a.y>=Math.min(t,t+dy) && w.a.y<=Math.max(b,b+dy)) return null
    if(k==="y" && w.a.x>=l && w.a.x<=r && hi>Math.min(t,t+dy) && lo<Math.max(b,b+dy)) return null
    fixed.push(w)
  }
  const next=[...fixed,line(l,t+dy,r,t+dy),line(l,b+dy,r,b+dy),line(outer,t+dy,outer,b+dy),
    line(seam,t+dy,seam,b+dy)]
  if(other.t<t+dy) next.push(line(seam,other.t,seam,t+dy))
  if(other.b>b+dy) next.push(line(seam,b+dy,seam,other.b))
  const before=enclosed(walls),after=enclosed(next)
  if(!valid(next)||before.length!==after.length) return null
  return before.every(a=>after.some(z=>z.w===a.w && z.h===a.h && z.area===a.area &&
    z.anchor.x===a.anchor.x && z.anchor.y===a.anchor.y+(a.anchor.x===s.anchor.x && a.anchor.y===s.anchor.y?dy:0)))?next:null
}

export function arrangeWing(s,kinds,width,left) {
  if(kinds.length<3 || width<800 || !Number.isInteger(width)) return {error:"Choose at least three rooms and a passage of 800 mm or more."}
  const {l,r,t,b}=bounds(s)
  const side=left?l:r,far=left?r:l
  const split=side+(left?1:-1)*(119+width)
  const lengths=[]
  for(const [i,kind] of kinds.entries()) {
    const span=i===0||i===kinds.length-1?s.w:s.w-width-87.5
    const sizes=library[kind][2].map(n=>n*1000).sort((a,b)=>a-b)
    const bath=kind==="bath" || kind==="suiteBath"
    if(span<(bath?2500:sizes[0])) return {error:library[kind][0]+" needs more width. Try a narrower passage."}
    lengths.push(bath?1750:span>=sizes[1]?sizes[0]:sizes[1])
  }
  const spare=s.h-87*(kinds.length-1)-lengths.reduce((a,b)=>a+b,0)
  if(spare<0) return {error:"Short by "+Math.ceil(-spare)+" mm using compact rooms and 1750 mm bathrooms. Remove a room or lengthen the wing."}
  const flexible=kinds.map((k,i)=>["main","bed","study"].includes(k)?i:-1).filter(i=>i>=0)
  if(!flexible.length) flexible.push(0)
  const walls=[],tags=[]
  let y=t
  kinds.forEach((kind,i)=>{
    const end=i===kinds.length-1,full=!i||end
    const extra=flexible.includes(i)?spare/flexible.length:0
    const next=end?b:Math.round(y+lengths[i]+extra+(i?87:118.5))
    tags.push({kind,x:full?(l+r)/2:(split+far)/2,y:(y+next)/2})
    if(!end) walls.push(line(full||i===kinds.length-2?side:split,next,far,next,"partition"))
    y=next
  })
  const from=walls[0].a.y,to=walls.at(-1).a.y
  walls.push(line(split,from,split,to,"partition"))
  tags.push({kind:"passage",x:(side+split)/2,y:(from+to)/2})
  return {walls,tags}
}
