import { assemblies } from "./layoutWalls.mjs"

// Wall centre lines in mm. Square caps close corners and T junctions.
export function solid({a,b,type}) {
  const r=assemblies[type].thickness*500
  return {x:Math.min(a.x,b.x)-r,y:Math.min(a.y,b.y)-r,
    w:Math.abs(a.x-b.x)+2*r,h:Math.abs(a.y-b.y)+2*r}
}
export const contains=(r,p)=>p.x>=r.x && p.x<=r.x+r.w && p.y>=r.y && p.y<=r.y+r.h
export const lengthOf=w=>Math.abs(w.a.x-w.b.x)+Math.abs(w.a.y-w.b.y)
export const along=w=>w.a.x===w.b.x?"y":"x"
export function valid(walls) {
  return walls.every((w,i)=>{
    const k=along(w),n=k==="x"?"y":"x"
    if(w.a[n]!==w.b[n] || lengthOf(w)<150) return false
    return !walls.slice(0,i).some(v=>along(v)===k && Math.abs(v.a[n]-w.a[n])<
      (assemblies[w.type].thickness+assemblies[v.type].thickness)*500 &&
      Math.min(Math.max(w.a[k],w.b[k]),Math.max(v.a[k],v.b[k]))>
      Math.max(Math.min(w.a[k],w.b[k]),Math.min(v.a[k],v.b[k])))
  })
}

// Move a connected straight run and stretch perpendicular returns with it.
export function moveRun(walls,index,delta) {
  const w=walls[index], k=along(w),n=k==="x"?"y":"x"
  const run=new Set([w])
  const touches=p=>p[n]===w.a[n] && [...run].some(v=>
    p[k]>=Math.min(v.a[k],v.b[k]) && p[k]<=Math.max(v.a[k],v.b[k]))
  for(let size=0;size!==run.size;) {
    size=run.size
    for(const v of walls) if(along(v)===k && (touches(v.a)||touches(v.b))) run.add(v)
  }
  // A fast drag must not jump through a parallel partition.
  for(const v of walls) {
    if(run.has(v) || along(v)!==k || (v.a[n]-w.a[n])*(v.a[n]-w.a[n]-delta)>0) continue
    for(const t of run) {
      if(Math.min(Math.max(t.a[k],t.b[k]),Math.max(v.a[k],v.b[k]))>
         Math.max(Math.min(t.a[k],t.b[k]),Math.min(v.a[k],v.b[k]))) return null
    }
  }
  const shift=p=>touches(p)?{...p,[n]:p[n]+delta}:p
  const next=walls.map(v=>({...v,a:shift(v.a),b:shift(v.b)}))
  if(next.some((v,i)=>along(v)!==k && (v.b[n]-v.a[n])*(walls[i].b[n]-walls[i].a[n])<=0)) return null
  // A T junction may slide along its host, but cannot slide off it.
  for(const v of run) for(const p of [v.a,v.b]) {
    if(walls.some(t=>along(t)!==k && t.a[k]===p[k] &&
      (t.a[n]-p[n])*(t.b[n]-p[n])<0 && (t.a[n]-p[n]-delta)*(t.b[n]-p[n]-delta)>=0)) return null
  }
  return valid(next)?next:null
}

// Exact cells between wall faces, independent of the drawing snap interval.
// Flood from outside first. Each remaining connected void is a room.
export function enclosed(walls) {
  if(!walls.length) return []
  const rects=walls.map(solid)
  function cuts(k,size) {
    const values=[...new Set(rects.flatMap(r=>[r[k],r[k]+r[size]]))].sort((a,b)=>a-b)
    return [values[0]-1,...values,values.at(-1)+1]
  }
  const xs=cuts("x","w"),ys=cuts("y","h"),cols=xs.length-1,rows=ys.length-1
  const used=new Uint8Array(rows*cols)
  for(const r of rects) {
    const lo=xs.indexOf(r.x),hi=xs.indexOf(r.x+r.w),end=ys.indexOf(r.y+r.h)
    for(let y=ys.indexOf(r.y);y<end;y++) used.fill(1,y*cols+lo,y*cols+hi)
  }
  const rooms=[]
  for(let i=0;i<used.length;i++) {
    if(used[i]) continue
    const queue=[i],cells=[]
    used[i]=1
    let area=0
    while(queue.length) {
      const j=queue.pop(),x=j%cols,y=Math.floor(j/cols)
      const w=xs[x+1]-xs[x],h=ys[y+1]-ys[y]
      cells.push({x:xs[x],y:ys[y],w,h})
      area+=w*h
      for(const m of [x?j-1:-1,x+1<cols?j+1:-1,j-cols,j+cols])
        if(used[m]===0) {used[m]=1;queue.push(m)}
    }
    if(!i) continue
    const x=Math.min(...cells.map(c=>c.x)),y=Math.min(...cells.map(c=>c.y))
    const w=Math.max(...cells.map(c=>c.x+c.w))-x,h=Math.max(...cells.map(c=>c.y+c.h))-y
    const centre={x:x+w/2,y:y+h/2}
    const big=cells.reduce((a,b)=>a.w*a.h>b.w*b.h?a:b)
    const anchor=cells.some(c=>contains(c,centre))?centre:{x:big.x+big.w/2,y:big.y+big.h/2}
    rooms.push({cells,w,h,anchor,area:area/1e6,rectangular:w*h===area})
  }
  return rooms
}

// Keep the original wall assembly on a common boundary. Only draw the
// uncovered parts of a run, including extensions past an existing corner.
export function extendWalls(walls,wall) {
  const k=along(wall),n=k==="x"?"y":"x"
  if(wall.a[n]!==wall.b[n] || lengthOf(wall)<150) return null
  let spans=[[Math.min(wall.a[k],wall.b[k]),Math.max(wall.a[k],wall.b[k])]]
  for(const v of walls) {
    if(along(v)!==k || v.a[n]!==wall.a[n]) continue
    const lo=Math.min(v.a[k],v.b[k]),hi=Math.max(v.a[k],v.b[k])
    spans=spans.flatMap(([l,r])=>[[l,Math.min(r,lo)],[Math.max(l,hi),r]].filter(([a,b])=>b>a))
  }
  const next=walls.concat(spans.map(([l,r])=>({...wall,a:{...wall.a,[k]:l},b:{...wall.b,[k]:r}})))
  return valid(next)?next:null
}

// Locate partitions by their finished face, including T junctions where the
// boundary continues past the room. Prefer the bottom/right edge.
export function roomEdges(walls,s,axis) {
  if(!s?.rectangular) return []
  const n=axis==="w"?"x":"y",k=n==="x"?"y":"x"
  const edges=[]
  for(const sign of [1,-1]) {
    const centre=s.anchor[n]+sign*(s[axis]/2+assemblies.partition.thickness*500)
    const index=walls.findIndex(w=>w.type==="partition" && along(w)===k &&
      w.a[n]===centre && (w.a[k]-s.anchor[k])*(w.b[k]-s.anchor[k])<=0)
    if(index>=0) edges.push({index,sign,label:n==="x"?(sign>0?"Right":"Left"):(sign>0?"Bottom":"Top")})
  }
  return edges
}

export function resizeRoom(walls,s,axis,edge,value) {
  if(!edge || !Number.isFinite(value) || value<800) return null
  const delta=value-s[axis]
  const next=moveRun(walls,edge.index,edge.sign*delta)
  if(!next) return null
  const after=enclosed(next)
  const n=axis==="w"?"x":"y",k=n==="x"?"y":"x"
  if(after.length!==enclosed(walls).length || !after.some(r=>r.rectangular &&
    r[axis]===value && r.anchor[k]===s.anchor[k] && r.anchor[n]===s.anchor[n]+edge.sign*delta/2)) return null
  return next
}

// Cut at wall junctions so removing an end room never shortens its neighbour.
export function removeRoom(walls,spaces,target) {
  if(!target) return null
  const next=[]
  let removed=false
  for(const wall of walls) {
    const k=along(wall),n=k==="x"?"y":"x",face=wall.a[n]
    const lo=Math.min(wall.a[k],wall.b[k]),hi=Math.max(wall.a[k],wall.b[k])
    const cuts=new Set([lo,hi])
    for(const v of walls) if(along(v)!==k && v.a[k]>lo && v.a[k]<hi &&
      (v.a[n]-face)*(v.b[n]-face)<=0) cuts.add(v.a[k])
    const points=[...cuts].sort((a,b)=>a-b)
    const runs=[]
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i],mid=(a+b)/2
      const sides=[-1,1].map(sign=>{
        const p={[k]:mid,[n]:face+sign*(assemblies[wall.type].thickness*500+0.1)}
        return spaces.find(s=>s.cells.some(c=>contains(c,p)))
      })
      let type=wall.type
      if(sides.includes(target)) {
        if(!sides.some(s=>s && s!==target)) {removed=true;continue}
        type="external"
      }
      const last=runs.at(-1)
      if(last?.type===type && last.b[k]===a) last.b[k]=b
      else runs.push({...wall,type,a:{...wall.a,[k]:a},b:{...wall.b,[k]:b}})
    }
    if(runs.length===1 && runs[0].type===wall.type && runs[0].a[k]===lo && runs[0].b[k]===hi) next.push(wall)
    else next.push(...runs)
  }
  if(!removed || !valid(next)) return null
  const after=enclosed(next)
  const remaining=spaces.filter(s=>s!==target)
  const matches=remaining.map(s=>after.find(r=>r.cells.some(c=>contains(c,s.anchor))))
  return after.length===remaining.length && !matches.includes(undefined) &&
    new Set(matches).size===remaining.length ? next : null
}
