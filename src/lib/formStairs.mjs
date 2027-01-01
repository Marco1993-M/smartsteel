import {contains,solid} from "./freeform.mjs"
import {roofPlanes} from "./smartModel.mjs"

export function newStair(deck) {
  return {shape:"Straight",x:Math.round(deck.x+deck.w/2),y:Math.round(deck.y+deck.h/2),
    width:900,going:270,landing:900,angle:0,mirror:false,risers:0}
}

const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y
const fits=(a,b)=>contains(a,b)&&contains(a,{x:b.x+b.w,y:b.y+b.h})
// Local coordinates ascend towards -Y. Rotation and reflection use exact
// quarter turns so openings, rail breaks and drawn treads share coordinates.
export function stairLayout(level,wings=[]) {
  const s=level.stair
  if(!s)return null
  const {width:w,going:g,shape,angle,mirror}=s
  const count=s.risers||Math.max(4,Math.ceil(level.ffl/180))
  const rise=level.ffl/count,turn=shape!=="Straight",u=shape==="U-shaped"
  const first=turn?Math.floor(count/2):count,second=count-first
  const a=(first-1)*g,b=Math.max(0,second-1)*g,d=Math.max(w,s.landing)
  const width=u?2*w+100:turn?d+b:w,depth=turn?d+Math.max(a,u?b:0):a
  const cx=Math.round(width/2),cy=Math.round(depth/2)
  function point(x,y) {
    const i=(x-cx)*(mirror?-1:1),j=y-cy
    const [dx,dy]=[[i,j],[-j,i],[-i,-j],[j,-i]][angle/90]
    return {x:s.x+dx,y:s.y+dy}
  }
  function rect(x,y,w,h) {
    const p=point(x,y),q=point(x+w,y+h)
    return {x:Math.min(p.x,q.x),y:Math.min(p.y,q.y),w:Math.abs(q.x-p.x),h:Math.abs(q.y-p.y)}
  }
  const rectangles=[],lines=[],samples=[],path=[]
  function flight(x,y,dx,dy,n,base) {
    const len=(n-1)*g
    const start=point(x,y),end=point(x+dx*len,y+dy*len)
    path.push(start,end)
    for(let i=0;i<n;i++) {
      const px=x+i*g*dx,py=y+i*g*dy
      const endpoints=[-1,1].map(sign=>point(px+dy*w*sign/2,py-dx*w*sign/2))
      lines.push(endpoints)
      for(const p of endpoints)samples.push({...p,z:(base+i+1)*rise})
    }
    rectangles.push(rect(Math.min(x,x+dx*len)-Math.abs(dy)*w/2,Math.min(y,y+dy*len)-Math.abs(dx)*w/2,dy?w:len,dx?w:len))
  }
  const y=turn?d:0
  flight(w/2,y+a,0,-1,first,0)
  if(turn) {
    const landing=rect(0,0,u?width:d,d)
    rectangles.push(landing)
    for(const x of [landing.x,landing.x+landing.w])for(const y of [landing.y,landing.y+landing.h])
      samples.push({x,y,z:first*rise})
    path.push(point(w/2,d-w/2))
    if(u)path.push(point(width-w/2,d-w/2))
    if(u)flight(width-w/2,d,0,1,second,first)
    else flight(d,d-w/2,1,0,second,first)
  }
  const exit=lines.at(-1)
  const arrival=!turn?rect(0,-w,w,w):u?rect(width-w,d+b,w,w):rect(d+b,d-w,w,w)
  const approach=rect(0,y+a,w,w)
  const warnings=[]
  if(w<750||rise>200||g<250||first*rise>3000||second*rise>3000)
    warnings.push("Review width, rise, going or flight height against Part M.")
  const inside=r=>fits(level.deck,r)&&!level.voids.some(v=>overlaps(v,r))
  const wing=wings.find(w=>fits(w.base,level.deck))
  const deck=level.deck
  const cuts=rectangles.map(r=>{
    const x=Math.max(deck.x,r.x),y=Math.max(deck.y,r.y)
    return {x,y,w:Math.min(deck.x+deck.w,r.x+r.w)-x,h:Math.min(deck.y+deck.h,r.y+r.h)-y}
  }).filter(r=>r.w>0&&r.h>0)
  const opening=cuts.reduce((n,r)=>n+r.w*r.h,0)
  const valid=inside(arrival)&&rectangles.every(r=>fits(wing?.base??deck,r))&&
    !level.voids.some(v=>cuts.some(r=>overlaps(r,v)))&&
    opening+level.voids.reduce((n,r)=>n+r.w*r.h,0)<deck.w*deck.h
  if(!valid)warnings.push("Opening inactive. Keep the top landing on the floor and the stair in its roof bay, clear of voids.")
  if(!inside(arrival))warnings.push("Allow a clear top landing on the floor.")
  if(level.walls.some(w=>[arrival,...rectangles].some(r=>overlaps(r,solid(w)))))warnings.push("Check upper walls at the stair and landing.")
  if(approach.w&&overlaps(approach,level.deck)&&level.ffl-level.thickness<2100)
    warnings.push("Review clearance beneath the floor at the foot of the stair.")
  let clearance=null
  if(wing&&valid&&fits(wing.base,arrival)) {
    const planes=roofPlanes(wing)
    for(const x of [arrival.x,arrival.x+arrival.w])for(const y of [arrival.y,arrival.y+arrival.h])
      samples.push({x,y,z:level.ffl})
    clearance=Math.min(...samples.flatMap(({x,y,z})=>planes.map(f=>f(x,y)-z)))
    if(clearance<Math.max(2100,level.target))warnings.push("Low roof clearance on stair or top landing.")
  }
  return {samples,count,rise,first,second,rectangles,path,lines,exit,valid,arrival,approach,clearance,warnings,
    cuts,opening:opening/1e6}
}

// For a single enclosed upper bay, work in absolute roof heights.
export function stairFloor(level,wings) {
  if(level?.type!=="storey"||wings.length!==1)return level
  return {...level,deck:wings[0].base}
}

export function railRuns(edges,stair) {
  const runs=[]
  for(const e of edges) {
    const vertical=e.x1===e.x2
    const [n,k]=vertical?["x","y"]:["y","x"]
    const line=e[n+"1"],a=e[k+"1"],b=e[k+"2"]
    const [p,q]=stair?.valid?stair.exit:[]
    const spans=p&&p[n]===line&&q[n]===line?[[a,Math.min(b,p[k],q[k])],[Math.max(a,p[k],q[k]),b]]:[[a,b]]
    for(const [lo,hi] of spans)if(hi>lo)runs.push({vertical,line,lo,hi})
  }
  const result=[]
  for(const r of runs.sort((a,b)=>Number(a.vertical)-Number(b.vertical)||a.line-b.line||a.lo-b.lo)) {
    const last=result.at(-1)
    if(last&&r.vertical===last.vertical&&r.line===last.line&&Math.abs(r.lo-last.hi)<.001)last.hi=r.hi
    else result.push(r)
  }
  return result.map(r=>({...r,id:[r.vertical?"V":"H",r.line,r.lo,r.hi].join("-")}))
}

// Check the plan projection, including the bottom approach. Furniture
// beneath a high flight may be intentional and needs a separate review.
export function groundConflicts(stair,plan) {
  return [...new Set(groundOverlaps(stair,plan).map(hit=>hit.name))]
}

export function groundOverlaps(stair,plan) {
  const footprint=[...stair.rectangles,stair.approach]
  const conflicts=[]
  function check(name,{x,y,w,h}) {
    const box={x:x*1000,y:y*1000,w:w*1000,h:h*1000}
    if(footprint.some(r=>overlaps(r,box)))conflicts.push({name,box})
  }
  for(const fit of plan.fits) {
    const p=fit?.layout.placement
    if(!p)continue
    if(p.chairs?.w)check("dining furniture",p.chairs)
    if(p.island?.box)check("kitchen island",p.island.box)
    for(const run of p.runs||[])check("kitchen cabinets",run.box)
  }
  for(const d of plan.exterior.doors) {
    const box={x:d.x,y:d.y,w:d.vertical?.15:d.len,h:d.vertical?d.len:.15}
    box[d.vertical?"y":"x"]-=d.len/2
    if(d.kind!=="Zone")check("doorway",box)
  }
  return conflicts
}

// Build a placement map once per drag. Bounds come from the complete
// flight, top landing and the pitch-line samples under every roof plane.
export function stairSnap(level,wings,ground) {
  const {stair:s,deck}=level
  const wing=wings.find(w=>fits(w.base,deck))
  if(!wing)return ()=>null
  const shape=stairLayout(level)
  const upper=[...shape.rectangles,shape.arrival]
  const lower=[...shape.rectangles,shape.approach]
  const limits={}
  for(const [k,size] of [["x","w"],["y","h"]]) {
    const a=shape.arrival
    const lo=Math.min(...upper.map(r=>r[k]))-s[k]
    const hi=Math.max(...upper.map(r=>r[k]+r[size]))-s[k]
    limits[k]={lo:Math.max(wing.base[k]-lo,deck[k]+s[k]-a[k]),
      hi:Math.min(wing.base[k]+wing.base[size]-hi,deck[k]+deck[size]+s[k]-a[k]-a[size])}
  }
  const samples=shape.samples.slice()
  const a=shape.arrival
  for(const x of [a.x,a.x+a.w])for(const y of [a.y,a.y+a.h])samples.push({x,y,z:level.ffl})
  for(const plane of roofPlanes(wing)) {
    const margin=Math.min(...samples.map(p=>plane(p.x,p.y)-p.z))-Math.max(2100,level.target)
    const dx=(plane(1000,0)-plane(0,0))/1000
    const k=dx?"x":"y",slope=dx||(plane(0,1000)-plane(0,0))/1000
    if(!slope) {
      if(margin<0)return ()=>null
    } else if(slope>0)limits[k].lo=Math.max(limits[k].lo,s[k]-margin/slope)
    else limits[k].hi=Math.min(limits[k].hi,s[k]-margin/slope)
  }
  const mm=r=>({x:r.x*1000,y:r.y*1000,w:r.w*1000,h:r.h*1000})
  const rooms=ground.rooms.map(mm)
  const obstacles=[...level.voids,...level.walls.map(solid)]
  const furniture=ground.fits.flatMap(f=>{
    const p=f?.layout.placement
    return [p?.chairs,p?.island?.box,...(p?.runs??[]).map(r=>r.box)].filter(r=>r?.w).map(mm)
  })
  // Each obstacle rules out a rectangle of possible stair centres.
  const exclusions=(parts,boxes)=>parts.flatMap(r=>boxes.map(b=>({
    x:s.x+b.x-r.x-r.w,y:s.y+b.y-r.y-r.h,w:b.w+r.w,h:b.h+r.h
  })))
  const blocked=exclusions(upper,obstacles)
  const soft=exclusions(lower,furniture)
  const covered=r=>rooms.reduce((n,b)=>n+
    Math.max(0,Math.min(r.x+r.w,b.x+b.w)-Math.max(r.x,b.x))*
    Math.max(0,Math.min(r.y+r.h,b.y+b.h)-Math.max(r.y,b.y)),0)>=r.w*r.h-.01
  const step=Math.max(50,Math.ceil(Math.sqrt(deck.w*deck.h/40000)/50)*50)
  function axis(k,size) {
    const {lo,hi}=limits[k]
    const values=new Set([Math.ceil(lo),Math.floor(hi),Math.round(deck[k]+deck[size]/2)])
    for(let v=Math.ceil(lo/step)*step;v<=hi;v+=step)values.add(v)
    for(const r of [...blocked,...soft]) {
      values.add(Math.floor(r[k]))
      values.add(Math.ceil(r[k]+r[size]))
    }
    for(const r of lower)for(const room of rooms.filter(b=>overlaps(b,wing.base))) {
      values.add(Math.ceil(room[k]+s[k]-r[k]))
      values.add(Math.floor(room[k]+room[size]+s[k]-r[k]-r[size]))
    }
    return [...values].filter(v=>v>=lo&&v<=hi)
  }
  const xs=axis("x","w"),ys=axis("y","h")
  const [p,q]=shape.exit
  const n=p.x===q.x?"x":"y",size=n==="x"?"w":"h"
  const flush=s[n]+deck[n]+(shape.arrival[n]===p[n]?0:deck[size])-p[n]
  const clear=[],review=[]
  for(const x of xs)for(const y of ys) {
    if(blocked.some(r=>x>r.x&&x<r.x+r.w&&y>r.y&&y<r.y+r.h))continue
    const shift=r=>({...r,x:r.x+x-s.x,y:r.y+y-s.y})
    const approach=shift(shape.approach)
    if(!lower.every(r=>covered(shift(r))))continue
    if(overlaps(approach,deck)&&level.ffl-level.thickness<2100)continue
    const conflicts=groundConflicts({rectangles:shape.rectangles.map(shift),approach},ground)
    if(conflicts.includes("doorway"))continue
    ;(conflicts.length?review:clear).push({x,y})
  }
  const choices=clear.length?clear:review
  return (target,edgeOnly=false)=>{
    let best=null,distance=Infinity
    for(const p of edgeOnly?[...clear,...review]:choices) {
      if(edgeOnly&&p[n]!==flush)continue
      const d=(p.x-target.x)**2+(p.y-target.y)**2-(p[n]===flush?180**2:0)
      if(d<distance){distance=d;best=p}
    }
    return best?{...s,...best}:null
  }
}
