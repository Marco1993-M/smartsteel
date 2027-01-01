import {stairLayout,railRuns} from "./formStairs.mjs"
import {contains, enclosed} from "./freeform.mjs"
import {roofPlan} from "./roofPlan.mjs"
import {roofPlanes} from "./smartModel.mjs"

export function newLevel(type,ffl,id) {
  return {id,type,ffl,name:type==="mezzanine"?"Mezzanine":"First floor",thickness:250,
    target:2100,voids:[],walls:[],tags:[],spec:{height:2700,slab:250,roof:"Gable",ridge:"Longest side",pitch:25,overhang:300,door:2100}}
}
export function withLevel(root,level) {
  return {...root,levels:[...(root.levels??[]).filter(l=>l.id!==level.id),level].sort((a,b)=>a.ffl-b.ffl)}
}
export function rectangle(a,b) {
  return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)}
}
const fits=(a,b)=>a&&contains(a,b)&&contains(a,{x:b.x+b.w,y:b.y+b.h})
const intersects=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h
export function envelope(root) {
  const ids=root.ids??enclosed(root.walls).map((s,i)=>({...s.anchor,id:"room"+i}))
  return roofPlan(root.walls,root.spec,ids.map(r=>({x:r.x/1000,y:r.y/1000,w:0,h:0,id:r.id}))).wings
}
export function validateDeck(level,wings) {
  const a=level.deck
  if(!a)return ""
  if(!wings.some(w=>fits(w.base,a)))return "Keep the mezzanine inside one roof bay."
  if(Math.min(a.w,a.h)<300)return "Draw a larger floor."
  for(const [i,b] of level.voids.entries()) {
    if(!fits(a,b)||Math.min(b.w,b.h)<100)return "Keep each opening inside the floor."
    if(level.voids.slice(0,i).some(c=>intersects(c,b)))return "Openings cannot overlap."
  }
  if(level.voids.reduce((n,r)=>n+r.w*r.h,0)>=a.w*a.h)return "Leave some floor around the opening."
  return ""
}

// Each roof plane is affine. Cut the grid at its target-height contour,
// floor openings and wall ends so the area is independent of zoom.
export function deckReport(level,wings) {
  const a=level.deck
  if(!a||validateDeck(level,wings))return null
  const stair=stairLayout(level,wings)
  if(stair?.valid)level={...level,voids:[...level.voids,...stair.rectangles]}
  const wing=wings.find(w=>fits(w.base,a)),planes=roofPlanes(wing)
  const clearance=(x,y)=>Math.min(...planes.map(f=>f(x,y)))-level.ffl
  const cuts=(k,s)=>{
    const lines=[wing.base,a,...level.voids].flatMap(r=>[r[k],r[k]+r[s]])
    for(const wall of level.walls)lines.push(wall.a[k],wall.b[k])
    for(const f of planes) {
      const slope=((k==="x"?f(1000,0):f(0,1000))-f(0,0))/1000
      if(slope)lines.push((level.ffl+level.target-f(0,0))/slope)
    }
    if(k===(wing.vertical?"x":"y")||wing.config.roof==="Hip")lines.push(wing.base[k]+wing.base[s]/2)
    return [...new Set(lines.filter(v=>v>=wing.base[k]&&v<=wing.base[k]+wing.base[s]))].sort((a,b)=>a-b)
  }
  const xs=cuts("x","w"),ys=cuts("y","h")
  const floor=p=>contains(a,p)&&!level.voids.some(r=>contains(r,p))
  const cells=[],edges=[]
  let area=0,usable=0,min=Infinity,max=-Infinity
  for(const [i,x] of xs.slice(0,-1).entries())for(const [j,y] of ys.slice(0,-1).entries()) {
    const w=xs[i+1]-x,h=ys[j+1]-y,p={x:x+w/2,y:y+h/2}
    const solid=floor(p),low=clearance(p.x,p.y)<level.target
    cells.push({x,y,w,h,solid,low})
    if(!solid)continue
    area+=w*h
    if(!low)usable+=w*h
    for(const u of [x,x+w])for(const v of [y,y+h]) {
      min=Math.min(min,clearance(u,v))
      max=Math.max(max,clearance(u,v))
    }
    for(const [n,k,len] of [["x","y",h],["y","x",w]])for(const sign of [-1,1]) {
      const line=n==="x"?x+(sign>0?w:0):y+(sign>0?h:0)
      if(line===wing.base[n]||line===wing.base[n]+wing.base[n==="x"?"w":"h"]||floor({...p,[n]:line+sign*.001}))continue
      if(level.walls.some(({a,b})=>a[n]===line&&b[n]===line&&(a[k]-p[k])*(b[k]-p[k])<=0))continue
      edges.push({x1:n==="x"?line:x,y1:n==="y"?line:y,x2:n==="x"?line:x+w,y2:n==="y"?line:y+h,len})
    }
  }
  return {cells,edges,stair,rails:railRuns(edges,stair),area:area/1e6,usable:usable/1e6,min,max,exposed:edges.reduce((n,e)=>n+e.len,0)/1000}
}
