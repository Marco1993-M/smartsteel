import {along,contains,enclosed,extendWalls,valid} from "./freeform.mjs"
import {connectRooms} from "./freeformDoors.mjs"
import {rememberRoofs} from "./roofPlan.mjs"

const axes=[["x","w","y","h"],["y","h","x","w"]]
const line=(x,y,u,v)=>({a:{x,y},b:{x:u,y:v},type:"external"})
export function perimeter({x,y,w,h}) {
  return [line(x,y,x+w,y),line(x,y+h,x+w,y+h),line(x,y,x,y+h),line(x+w,y,x+w,y+h)]
}
const overlap=(a,b)=>axes.every(([k,s])=>a[k]<b[k]+b[s]&&b[k]<a[k]+a[s])
const inside=(s,p)=>s.cells.some(c=>contains(c,p))
function check(ok,message="This change would disrupt another room or wall.") {
  if(!ok) throw Error(message)
}
function rebuild(plan,walls,records,spec,openings=plan.openings,connections=plan.connections) {
  check(valid(walls))
  const spaces=enclosed(walls)
  check(spaces.length===records.length)
  const ordered=spaces.map(s=>records.find(r=>inside(s,r)))
  check(ordered.every(Boolean)&&new Set(ordered).size===records.length)
  const ids=ordered.map(({id},i)=>({id,...spaces[i].anchor}))
  const tags=ordered.map(({tag},i)=>tag&&{...tag,...spaces[i].anchor})
  const result=connectRooms(spaces,tags,ids.map(t=>t.id),connections,walls,openings)
  check(!result.links.some(d=>d.invalid),"A door no longer fits. Adjust its width or position first.")
  check((openings||[]).every(o=>result.exterior.openings.some(d=>d.opening.id===o.id)),"Move the affected exterior opening first.")
  return {walls,ids,tags:tags.filter(Boolean),spec,openings,connections}
}
function records(plan) {
  const spaces=enclosed(plan.walls)
  return plan.ids.map((p,i)=>({...p,tag:plan.tags.find(t=>inside(spaces[i],t))}))
}
export function hosts(roofs) {
  return [...new Map(roofs.wings.map(w=>[w.parent,w.whole])).entries()]
}
export function linkOptions(roofs,key,width) {
  const all=hosts(roofs),a=new Map(all).get(key)
  if(!a)return []
  return all.flatMap(([id,b],i)=>axes.flatMap(([k,s,n,t])=>{
    const start=Math.max(a[n],b[n]),end=Math.min(a[n]+a[t],b[n]+b[t])
    const lo=Math.min(a[k]+a[s],b[k]+b[s]),gap=Math.max(a[k],b[k])-lo
    if(gap<950||end-start<width+150)return []
    const box={[k]:lo,[s]:gap,[n]:Math.round((start+end-width-150)/2),[t]:width+150}
    if(all.some(([,r])=>overlap(box,r)))return []
    return [{id,box,k,n,t,start,end,gap,label:"Wing "+String(i+1).padStart(2,"0")+" · "+gap+" mm gap"}]
  }))
}
export function addLink(plan,roofs,key,id,width,offset=0) {
  const option=linkOptions(roofs,key,width).find(o=>o.id===id)
  check(option&&width>=900,"Choose a facing wing and a clear width of at least 900 mm.")
  const {box,k,n,t,start,end}=option
  box[n]+=offset
  check(box[n]>=start&&box[n]+box[t]<=end,"Reduce the offset to keep both ends on the walls.")
  check(!hosts(roofs).some(([,r])=>overlap(box,r)))
  const walls=plan.walls.concat(perimeter(box).filter(w=>along(w)===k))
  const uid=crypto.randomUUID()
  const spec=rememberRoofs(plan.spec,roofs)
  const eaves=roofs.wings.filter(w=>[key,id].includes(w.parent)&&w.config.roof==="Gable"&&w.vertical===(k==="x"))
  const limit=Math.min(...eaves.map(w=>w.config.height-Math.max(...Object.values(w.sides))*Math.tan(w.config.pitch*Math.PI/180)))
  const height=Math.max(2200,Math.min(spec?.height??2700,Math.floor((limit-350-(width+300)*Math.tan(Math.PI/90))/50)*50))
  const next={...spec,roofHosts:{...spec?.roofHosts,[uid]:box},roofs:{...spec?.roofs,[uid]:{roof:"Parapet",height,parapet:200,ridge:k==="x"?"Horizontal":"Vertical",fall:2}}}
  const result=rebuild(plan,walls,[...records(plan),{id:uid,x:box.x+box.w/2,y:box.y+box.h/2,tag:{kind:"passage",link:true}}],next)
  const spaces=enclosed(walls)
  const {doors}=connectRooms(spaces,spaces.map(s=>result.tags.find(t=>inside(s,t))),result.ids.map(t=>t.id),result.connections,walls,result.openings)
  check(doors.filter(d=>d.sides.some(r=>r.id===uid)).length===2,"Align the link with one clear room on each side.")
  return result
}

export function rotateWing(plan,roofs,key,links) {
  const all=hosts(roofs),base=new Map(all).get(key)
  check(base&&!roofs.stepped,"Select a rectangular wing.")
  const {x,y,w,h}=base
  const dest={x:Math.round(x+(w-h)/2),y:Math.round(y+(h-w)/2),w:h,h:w}
  const others=all.filter(([id])=>id!==key).map(([,r])=>r)
  // Keep an attached wing flush with its neighbour while turning.
  for(const b of others)for(const [k,s,n,t] of axes) {
    if(base[n]>=b[n]+b[t]||b[n]>=base[n]+base[t])continue
    if(base[k]===b[k]+b[s])dest[k]=base[k]
    if(base[k]+base[s]===b[k])dest[k]=b[k]-dest[s]
  }
  if(others.some(r=>overlap(r,dest)) && !others.some(r=>overlap(r,{x:x-1,y:y-1,w:w+2,h:h+2}))) {
    const free=[x,x+w-h].flatMap(x=>[y,y+h-w].map(y=>({...dest,x,y}))).find(box=>!others.some(r=>overlap(r,box)))
    if(free)Object.assign(dest,free)
  }
  check(!others.some(r=>overlap(r,dest)),"The rotated wing overlaps another wing.")
  const turn=p=>({x:dest.x+y+h-p.y,y:dest.y+p.x-x})
  const rotate=w=>({...w,a:turn(w.a),b:turn(w.b)})
  const walls=[],moving=[]
  for(const wall of plan.walls) {
    const [k,s,n,t]=axes.find(([k])=>along(wall)===k)
    const a=Math.min(wall.a[k],wall.b[k]),b=Math.max(wall.a[k],wall.b[k]),v=wall.a[n]
    if(v<base[n]||v>base[n]+base[t]||b<=base[k]||a>=base[k]+base[s]){walls.push(wall);continue}
    if(wall.type!=="external"){
      check(a>=base[k]&&b<=base[k]+base[s])
      moving.push(rotate(wall))
      continue
    }
    check(v===base[n]||v===base[n]+base[t])
    const cuts=[...new Set([a,b,base[k],base[k]+base[s],...others.flatMap(r=>[r[k],r[k]+r[s]])])].filter(z=>z>=a&&z<=b).sort((a,b)=>a-b)
    cuts.slice(1).forEach((end,i)=>{
      const p={[k]:(cuts[i]+end)/2,[n]:v}
      if(!contains(base,p)||others.some(r=>contains(r,p)))walls.push({...wall,a:{...p,[k]:cuts[i]},b:{...p,[k]:end}})
    })
  }
  let next=walls
  for(const w of [...perimeter(dest),...moving]){next=extendWalls(next,w);check(next)}
  const spaces=enclosed(plan.walls),changed=new Map()
  const rows=records(plan).map((r,i)=>{
    if(!contains(base,r))return r
    const room=spaces[i]
    changed.set(r.id,room)
    const tag=structuredClone(r.tag),f=tag?.furniture
    if(f) {
      for(const k of ["headWall","bicWall","islandAngle"])if(f[k]!=null)f[k]=(f[k]+90)%360
      const local=p=>({x:room.h/1000-p.y,y:p.x})
      if(f.islandPoint)f.islandPoint=local(f.islandPoint)
      if(f.shape?.includes("island")||f.shape==="Island")f.islandAngle??=90
      if(f.pieces)f.pieces=f.pieces.map(p=>({...p,...local(p),angle:(p.angle+90)%360}))
    }
    return {...r,...turn(r),tag}
  })
  const openings=plan.openings?.map(o=>{
    const sides=["Top","Right","Bottom","Left"]
    for(const [id,r] of changed)for(const [i,side] of sides.entries())if(o.wall===id+"-"+side)
      return {...o,wall:id+"-"+sides[(i+1)%4],...(i%2?{offset:Math.round(r.h-o.offset-o.width),far:!o.far}:{})}
    return o
  })
  const connections={...plan.connections}
  for(const d of links)if(d.sides.every(r=>changed.has(r.id))&&connections[d.key])
    connections[d.key]={...connections[d.key],far:d.vertical?!d.far:d.far,side:d.vertical?d.side:-d.side,position:d.vertical?1-(d.position??.5):d.position}
  const spec=structuredClone(rememberRoofs(plan.spec,roofs)??{})
  spec.roofHosts={...spec.roofHosts,[key]:dest}
  spec.roofs={...spec.roofs}
  for(const w of roofs.wings.filter(w=>w.parent===key)){
    const id=w.split?.axis==="Horizontal"?(w.key===key?key+":second":key):w.key
    const old=plan.spec?.roofs?.[w.key]??{}
    spec.roofs[id]={...old,ridge:w.vertical?"Horizontal":"Vertical",reverse:w.vertical?!w.config.reverse:w.config.reverse,
      top:old.left,right:old.top,bottom:old.right,left:old.bottom}
  }
  const split=spec.roofBreaks?.[key]
  if(split)spec.roofBreaks[key]=split.axis==="Horizontal"?{axis:"Vertical",offset:h-split.offset}:{axis:"Horizontal",offset:split.offset}
  const result=rebuild(plan,next,rows,spec,openings,connections)
  const after=enclosed(next)
  const rooms=connectRooms(after,after.map(s=>result.tags.find(t=>inside(s,t))),result.ids.map(t=>t.id),connections,next,openings)
  check(links.every(d=>d.kind==="None"||rooms.doors.some(e=>e.key===d.key)),"Rotation would disconnect a doorway. Adjust the link first.")
  return result
}

export function swapRooms(plan,a,b) {
  const rows=records(plan)
  check(rows[a]&&rows[b]&&a!==b,"Drop on another room.")
  check(!rows[a].tag?.link&&!rows[b].tag?.link,"Keep the link clear.")
  const tag=rows[a].tag
  rows[a].tag=rows[b].tag
  rows[b].tag=tag
  return rebuild(plan,plan.walls,rows,plan.spec)
}
