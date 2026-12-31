import { walls, overlaps, doorZones } from "./fixtureGeometry.mjs"

const inside=(a,b)=>a.x>=b.x-1e-6 && a.y>=b.y-1e-6 &&
  a.x+a.w<=b.x+b.w+1e-6 && a.y+a.h<=b.y+b.h+1e-6
const centre=b=>({x:b.x+b.w/2,y:b.y+b.h/2})
function result(config,options,info) {
  options.sort((a,b)=>a.score-b.score)
  const index=(config.index||0)%Math.max(1,options.length)
  return {options,social:true,...info,count:options.length,index,placement:options[index]}
}

// A table can straddle open-plan boundaries. Only extend across a full
// shared edge and keep the kitchen working aisle free of occupied chairs.
export function diningLayout(room,doors,kitchen,config={}) {
  const seats=config.seats??6
  const length=seats*.3
  const vertical=room.h>room.w
  const floor={...room}
  const obstacles=[]
  for(const door of doors) {
    if(!door.sides.includes(room)||door.thickness>.001) continue
    const other=door.sides.find(b=>b!==room)
    if (!other || door.vertical!==vertical || door.len<Math.max(room.w,room.h)-.01) continue
    const axis=vertical?"x":"y",size=vertical?"w":"h"
    const extra=Math.min(1.4,other[size])
    if(other[axis]<room[axis]) floor[axis]-=extra
    floor[size]+=extra
    obstacles.push(...doorZones(other,doors.filter(d=>d.thickness>.001)))
  }
  obstacles.push(...doorZones(room,doors.filter(d=>d.thickness>.001)))
  const work=kitchen?.placement
  if(work) obstacles.push(...work.runs.map(r=>r.box),...(work.island?[work.island.access]:[]))
  const wall=walls(room)[vertical?1:0]
  const options=[]
  // Try the exact end clearance when the centred table falls just short.
  const extra=Math.max(0,.9-(wall.span-length)/2)
  for(const shift of new Set([0,-.35,.35,-.55,.55,-.9,.9,-extra,extra])) {
    const x=(wall.span-length)/2+shift
    if(Math.min(x,wall.span-x-length)<.6-1e-6 || Math.max(x,wall.span-x-length)<.9-1e-6) continue
    for(let step=0;step<=24;step++) {
      const dy=Math.ceil(step/2)*.1*(step%2?1:-1)
      const y=(wall.depth-.85)/2+dy
      const box=wall.rect(x,y,length,.85)
      const chairs=wall.rect(x,y-.45,length,1.75)
      const access=wall.rect(x,y-.7,length,2.25)
      if(!inside(access,floor) || obstacles.some(b=>overlaps(b,chairs))) continue
      const spill=Math.max(0,-y+.45,y+1.3-wall.depth)
      options.push({wall,x,y,length,box,access,chairs,spill,label:centre(box),
        score:Math.abs(dy)+Math.abs(shift)*.4})
      break
    }
  }
  return result(config,options,{dining:true,seats,length})
}

export function livingLayout(room,doors,dining,config={},route=null) {
  const sofa=config.sofa??"Three-seater"
  const focus=config.focus??"TV unit"
  const chairs=config.chairs??1
  const length=sofa==="Two-seater"?1.8:2.25
  const openings=doors.filter(d=>d.sides.includes(room))
  const blocked=doorZones(room,openings.filter(d=>d.thickness>.001))
  if(dining?.placement) blocked.push(dining.placement.access)
  const options=[]
  for(const wall of walls(room)) {
    if(wall.depth<3.1 || wall.span<length+.2) continue
    for(const dx of [0,-.55,.55,-.9,.9,-.98,.98]) for(const flip of [false,true]) {
      if(!chairs && sofa!=="Chaise" && flip) continue
      const x=(wall.span-length)/2+dx
      const pieces=[]
      const add=(kind,a,b,w,h)=>pieces.push({kind,a,b,w,h,box:wall.rect(a,b,w,h)})
      add("sofa",x,.08,length,.9)
      const chaise=sofa==="Chaise"
      if(chaise) add("chaise",flip?x+length-.78:x,.98,.78,.68)
      const coffee=x+length/2-.6+(chaise?(flip?-.4:.4):0)
      const start=chairs ? Math.max(1.01,Math.min(wall.span-2.21,coffee)) : coffee
      add("coffee",start,1.43,1.2,.65)
      const label=centre(pieces.at(-1).box)
      if(focus!=="None") {
        add("focus",x+length/2-.8,wall.depth-.36,1.6,.36)
        // A screen or fireplace needs a solid backing wall.
        if(doorZones(room,openings).some(b=>overlaps(pieces.at(-1).box,b))) continue
      }
      if(chairs===2 || (chairs===1 && !flip)) add("armchair",Math.max(.05,x-.74),1.37,.76,.8)
      if(chairs===2 || (chairs===1 && flip)) add("armchair",Math.min(wall.span-.81,x+length-.02),1.37,.76,.8)
      if(pieces.some(({box},i)=>!inside(box,room) || blocked.some(b=>overlaps(b,box)) ||
        pieces.slice(0,i).some(p=>overlaps(p.box,box)))) continue
      const access=wall.rect(x,2.18,length,.9)
      if(!inside(access,room)||pieces.some(p=>overlaps(access,p.box))||blocked.some(b=>overlaps(access,b))) continue
      const path=route?.(pieces)
      options.push({wall,pieces,label,access,path,score:Math.abs(dx)+(route&&!path?100:0)})
    }
  }
  return result(config,options,{sofa,focus,chairs,checked:!!route})
}

// For an open kitchen–dining–lounge sequence, test a continuous strip from
// the link to the exterior door. Work in finished plan coordinates.
export function socialRoute(plan,kitchen,dining) {
  const find=type=>plan.boxes.find(b=>b.type===type)
  const k=find("kitchens"),d=find("dining"),l=find("living")
  const link=plan.doors.find(o=>o.sides.includes(k)&&o.sides.some(b=>b?.type==="link"))
  const entry=plan.doors.find(o=>o.entry && o.vertical && o.swing)
  const open=(a,b)=>plan.doors.some(o=>o.sides.includes(a)&&o.sides.includes(b)&&o.thickness<.001)
  if(!link || link.vertical || !entry || !open(k,d) || !open(d,l) ||
    !(k.y<d.y && d.y<l.y) || !kitchen?.placement || !dining?.placement) return null
  const half=.45
  const {runs,island}=kitchen.placement
  const fixed=[...runs.map(r=>r.box),dining.placement.access]
  if(island) fixed.push(island.box)
  const left=Math.max(k.x,d.x,l.x)+half
  const right=Math.min(k.x+k.w,d.x+d.w,l.x+l.w)-half
  const edge=entry.swing.matrix[4], side=entry.swing.side
  const threshold=edge+side*half
  // With the door fully open, its leaf still divides the landing.
  const hinge=entry.swing.matrix[5]
  fixed.push({x:Math.min(edge,edge+side*entry.len),y:hinge,w:entry.len,h:0})
  const strip=(a,b)=>({x:Math.min(a.x,b.x)-half,y:Math.min(a.y,b.y)-half,
    w:Math.abs(b.x-a.x)+2*half,h:Math.abs(b.y-a.y)+2*half})
  const lanes=[link.x,link.x+link.len/2-half,link.x-link.len/2+half]
  const turns=[Math.max(l.y,dining.placement.access.y+dining.placement.access.h)+half,
    entry.y,entry.y+entry.len]
  return pieces=>{
    const obstacles=[...fixed,...pieces.map(p=>p.box)]
    for(const x of lanes) for(const y of turns) {
      if(x<left || x>right || link.len<2*half-1e-6 || entry.len<2*half-1e-6 ||
        y<l.y+half || y>l.y+l.h-half) continue
      const points=[{x,y:k.y+half},{x,y},{x:threshold,y},{x:threshold,y:entry.y}]
      if(points.slice(1).some((b,i)=>obstacles.some(o=>overlaps(strip(points[i],b),o)))) continue
      return [{x,y:k.y},...points.slice(1),{x:edge,y:entry.y}]
    }
    return null
  }
}

// Rank dining and lounge positions together. Keep less favourable choices
// available for manual review and show the route for the actual selection.
export function furnishSocial(plan,furniture,settings) {
  const find=type=>plan.boxes.find(b=>b.type===type)
  const dining=find("dining"),living=find("living")
  const kitchen=furniture[find("kitchens").id]
  const table=diningLayout(dining,plan.doors,kitchen,settings[dining.id]?.furniture)
  const lounge=placement=>livingLayout(living,plan.doors,{placement},settings[living.id]?.furniture,
    socialRoute(plan,kitchen,{placement}))
  const pairs=table.options.map(placement=>{
    const arrangement=lounge(placement)
    return {placement,arrangement,score:!arrangement.count?2:arrangement.checked&&!arrangement.options.some(o=>o.path)?1:0}
  }).sort((a,b)=>a.score-b.score)
  const choice=pairs[table.index]
  furniture[dining.id]={...table,placement:choice?.placement}
  furniture[living.id]=choice?.arrangement ?? lounge(null)
}
