import {solid,contains} from "./freeform.mjs"

// All geometry is built in plan millimetres. Convert to metres only at the renderer.
const paper="#fffdf7", edge="#ece8df", frame="#3c4142", glass="#82979c"
const corners=({x,y,w,h})=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
function clip(poly,distance) {
  const out=[]
  poly.forEach((a,i)=>{
    const b=poly[(i+1)%poly.length],u=distance(...a),v=distance(...b)
    if(u>=0) out.push(a)
    if((u>=0)!==(v>=0)) out.push(a.map((n,k)=>n+(b[k]-n)*u/(u-v)))
  })
  return out
}

// Roof height is the lower envelope of the pitched planes. A clipped cell
// can straddle a ridge or a hip, so split it before making triangles.
export function roofPlanes({base,config,vertical}) {
  const {height,pitch,roof,reverse}=config
  const slope=Math.tan(pitch*Math.PI/180)
  const ends=[(x,y)=>height+(y-base.y+75)*slope,(x,y)=>height+(base.y+base.h+75-y)*slope]
  const sides=[x=>height+(x-base.x+75)*slope,x=>height+(base.x+base.w+75-x)*slope]
  const pair=vertical?sides:ends
  if(roof==="Flat") return [()=>height]
  if(roof==="Hip") return [...ends,...sides]
  if(roof==="Gable") return pair
  return [pair[Number(vertical===reverse)]]
}

export function smartModel({walls,roofs,doors,exterior,spec,interior,slab,thickness:buildUp,covers=[]}) {
  // Keep wall openings local to each floor. Only the completed solids use absolute levels.
  if(roofs.stack){
    const result={body:[],roof:[]}
    for(const storey of roofs.stack){
      const local=smartModel({...storey,interior:storey.ffl?null:interior})
      for(const [layer,triangles] of Object.entries(local)){
        const target=result[layer]??=[]
        const offset=target.length
        for(const t of triangles)target.push({...t,solidId:offset+t.solidId,
          points:t.points.map(([x,z,y])=>[x,z+storey.ffl,y])})
      }
    }
    addFlues(result.roof,roofs)
    return result
  }
  const layers={body:[],roof:[]}
  const wingData=roofs.wings.map(w=>({...w,planes:roofPlanes(w)}))
  const thickness=spec?.slab??100,defaultHeight=spec?.height??2700
  let finish
  function prism(layer,poly,bottom,top,color,covering,roofKey) {
    if(poly.length<3) return
    const row=f=>poly.map(([x,y])=>[x,typeof f==="number"?f:f(x,y),y])
    const lower=row(bottom),upper=row(top)
    const solidId=layers[layer].length
    const tri=(a,b,c)=>layers[layer].push({points:[a,b,c],color,solidId,covering,roofKey,finish:color===paper?finish:undefined})
    for(let i=2;i<poly.length;i++) {
      tri(upper[0],upper[i],upper[i-1])
      tri(lower[0],lower[i-1],lower[i])
    }
    lower.forEach((a,i)=>{
      const j=(i+1)%lower.length
      tri(a,upper[i],upper[j]);tri(a,upper[j],lower[j])
    })
  }
  const block=(layer,r,lo,hi,color)=>prism(layer,corners(r),lo,hi,color)
  for(const r of slab??[])block("body",r,-buildUp,0,"#d8d2c5")
  for(const wing of wingData) {
    finish=wing.config.finish
    const {base,config,planes,vertical}=wing
    const pad={x:base.x-75,y:base.y-75,w:base.w+150,h:base.h+150}
    if(!slab)block("body",pad,-thickness,0,"#d8d2c5")
    if(wing.covered)continue
    const parapet=config.roof==="Parapet"
    const level=(x,y)=>Math.min(...planes.map(f=>f(x,y)))
    for(const cell of wing.cells.concat(wing.under??[])) for(const plane of planes) {
      let shape=corners(cell)
      if(parapet) {
        shape=clip(shape,x=>x-base.x-35)
        shape=clip(shape,x=>base.x+base.w-35-x)
        shape=clip(shape,(_,y)=>y-base.y-35)
        shape=clip(shape,(_,y)=>base.y+base.h-35-y)
      }
      for(const other of planes) if(other!==plane) shape=clip(shape,(x,y)=>other(x,y)-plane(x,y))
      if(shape.length<3) continue
      prism("roof",shape,plane,(x,y)=>plane(x,y)+105,parapet?"#c9c6be":"#f4f1e9",config.covering,wing.key)
      if(config.roof==="Gable"||config.roof==="Hip") {
        const axis=vertical?0:1,centre=vertical?base.x+base.w/2:base.y+base.h/2
        let cap=clip(clip(shape,(...p)=>p[axis]-centre+105),(...p)=>centre+105-p[axis])
        cap=clip(clip(cap,(...p)=>p[1-axis]-wing.ridgeStart),(...p)=>wing.ridgeEnd-p[1-axis])
        prism("roof",cap,(x,y)=>plane(x,y)+105,(x,y)=>plane(x,y)+155,"#d5d2ca",undefined,wing.key)
      }
      if(["Standing seam","IBR"].includes(config.covering,wing.key)) {
        const axis=vertical?1:0,step=config.covering==="IBR"?180:420
        const start=vertical?base.y:base.x,values=shape.map(p=>p[axis])
        for(let k=start+Math.ceil((Math.min(...values)-start)/step)*step;k<Math.max(...values);k+=step) {
          const rib=clip(clip(shape,(...p)=>p[axis]-k),(...p)=>k+19-p[axis])
          prism("roof",rib,(x,y)=>plane(x,y)+104,(x,y)=>plane(x,y)+139,"#e5e1d9")
        }
      }
    }
    // At a continuous façade, terminate both parapet finishes on the same
    // centreline as the wall below. Include the return at the corner.
    const parapetPad={...pad}
    if(parapet) for(const [axis,size,cross,length] of [["x","w","y","h"],["y","h","x","w"]]) {
      for(const other of wingData) {
        const b=other.base
        if(other===wing || other.config.roof!=="Parapet") continue
        if(b[cross]!==base[cross] && b[cross]+b[length]!==base[cross]+base[length]) continue
        if(b[axis]+b[size]===base[axis]) parapetPad[axis]=base[axis]
        if(base[axis]+base[size]===b[axis]) parapetPad[size]=b[axis]-pad[axis]
      }
      parapetPad[size]-=parapetPad[axis]-pad[axis]
    }
    // Infill and parapets remain part of the removable roof assembly.
    for(const alongX of [true,false]) for(const far of [false,true]) {
      const n=alongX?"y":"x",k=alongX?"x":"y",size=alongX?"w":"h"
      const line=base[n]+(far?base[alongX?"h":"w"]:0)
      // Stop gable infill and parapets at upper floor walls.
      let intervals=[[pad[k],pad[k]+pad[size]]]
      for(const c of covers)if(line>=c[n]&&line<=c[n]+c[alongX?"h":"w"]){
        intervals=intervals.flatMap(([a,b])=>[[a,Math.min(c[k],b)],[Math.max(a,c[k]+c[size]),b]].filter(([l,r])=>r>l))
      }
      for(const [loEdge,hiEdge] of intervals){
      const run={...pad,[k]:loEdge,[size]:hiEdge-loEdge,[n]:line-75,[alongX?"h":"w"]:150}
      if(parapet) {

        if(wing.bridge===k) {
          run[k]=base[k]+75
          run[size]=base[size]-150
        }
        const top=config.height+wing.rise+config.parapet
        // Omit the shared upstand and stop its returns at the gable face.
        const lo=run[k],hi=lo+run[size]
        let spans=wing.bridge===n?[]:[[lo,hi]]
        for(const join of wing.joins??[]) {
          if(join.n===n) {
            if(join.far!==far)continue
            spans=spans.flatMap(([a,b])=>[[a,Math.min(b,join.lo-75)],[Math.max(a,join.hi+75),b]])
          } else if(line>=join.lo && line<=join.hi) {
            spans=spans.map(([a,b])=>join.far?[a,Math.min(b,hi-150)]:[Math.max(a,lo+150),b])
          }
        }
        for(const [a,b] of spans) {
          if(b<=a)continue
          const cap={...run,[k]:a,[size]:b-a}
          const skin={...cap}
          for(const [axis,length] of [["x","w"],["y","h"]]) {
            skin[axis]=Math.max(cap[axis],parapetPad[axis])
            skin[length]=Math.min(cap[axis]+cap[length],parapetPad[axis]+parapetPad[length])-skin[axis]
          }
          if(skin.w>0&&skin.h>0)block("roof",skin,config.height-2,top,paper)
          block("roof",{...cap,[n]:line-84,[alongX?"h":"w"]:168},top,top+18,"#858587")
          const start=a===lo&&!wing.bridge?24:0,end=b===hi&&!wing.bridge?24:0
          block("roof",{...cap,[n]:line-99,[alongX?"h":"w"]:198,[k]:a-start,[size]:b-a+start+end},top+18,top+53,edge)
        }
      } else if(config.roof!=="Flat" && config.roof!=="Hip") {
        for(const plane of planes) {
          let shape=corners(run)
          for(const other of planes) if(other!==plane) shape=clip(shape,(x,y)=>other(x,y)-plane(x,y))
          if(shape.some(p=>level(...p)>config.height+.01)) prism("roof",shape,config.height,plane,paper)
        }
      }
      finish=config.finish
      // Close the exposed end of a roof split even if no wall exists below.
      if(wing.split && !walls.some(w=>w.a[n]===line && w.b[n]===line && Math.min(w.a[k],w.b[k])<=base[k] && Math.max(w.a[k],w.b[k])>=base[k]+base[size]) && line===wing.whole[n]+wing.split.offset && (wing.split.axis==="Horizontal")===alongX && far) {
        const next=wingData.find(w=>w.parent===wing.parent && w!==wing)
        if(next && next.config.height!==config.height) {
          finish=(next.config.height>config.height?next:wing).config.finish
          const z=next.config.height
          block("roof",{...run,[k]:base[k],[size]:base[size]},Math.min(z,config.height),Math.max(z,config.height),paper)
        }
      }
    }
    }
  }
  const holes=[...doors,...exterior.openings]
  for(const wall of walls) {
    const vertical=wall.a.x===wall.b.x
    const [k,n,size,depth]=vertical?["y","x","h","w"]:["x","y","w","h"]
    const line=wall.a[n],r=solid(wall)
    const start=r[k],end=start+r[size]
    const strip=(a,b,d=r[depth])=>({...r,[k]:a,[size]:b-a,[n]:line-d/2,[depth]:d})
    const openings=holes.filter(d=>d.vertical===vertical && Math.abs(d[n]*1000-line)<1)
      .map(d=>({d,a:Math.round((d[k]-d.len/2)*1000),b:Math.round((d[k]+d.len/2)*1000)}))
      .filter(o=>o.b>start && o.a<end)
    const breaks=[start,end,...covers.flatMap(c=>[c[k],c[k]+c[size]]),...openings.flatMap(o=>[o.a,o.b]),...wingData.flatMap(w=>[w.base[k],w.base[k]+w.base[size]])]
    const cuts=[...new Set(breaks.filter(v=>v>=start&&v<=end))].sort((a,b)=>a-b)
    for(let i=1;i<cuts.length;i++) {
      const a=cuts[i-1],b=cuts[i],mid=(a+b)/2
      const adjacent=wingData.filter(w=>contains(w.base,{[n]:line,[k]:Math.min(end-75,Math.max(start+75,mid))}))
      finish=wall.type==="external"?adjacent.reduce((best,w)=>!best||w.config.height>best.config.height?w:best,null)?.config.finish:undefined
      const above=covers.find(c=>contains(c,{[n]:line,[k]:mid}))
      const height=above?above.z:adjacent.length?Math.max(...adjacent.map(w=>w.config.height)):defaultHeight
      const hole=openings.find(o=>mid>=o.a&&mid<=o.b)
      const fill=(bottom,top)=>{if(top>bottom) block("body",strip(a,b),bottom,top,paper)}
      if(!hole) {fill(0,height);continue}
      const {d}=hole
      if(d.kind==="Zone") continue
      const o=d.opening
      const sill=o?.sill??0,head=Math.min(height,sill+(o?.height??spec?.door??2100))
      fill(0,Math.min(height,sill))
      if(head<height) block("roof",strip(a,b),head,height,paper)
      if(!o||head<=sill) continue
      // Build recessed aluminium profiles, keeping the face behind the outer reveal.
      const panel=(lo,hi,color,depth=68,l=a,u=b,offset=0)=>{
        if(u<=l||hi<=lo) return
        block("body",{...strip(l,u,depth),[n]:line-depth/2+offset},lo,hi,color)
      }
      const garage=o.kind==="Sectional",door=o.kind==="Hinged"
      const sign=d.sides?.[0]?1:-1
      const reveal=-sign*12
      if(garage) {
        const rows=Math.max(1,Math.round((head-sill)/450))
        panel(sill,head,frame,22,a,b,reveal-sign*18)
        for(let j=0;j<rows;j++) {
          const level=sill+(head-sill)*j/rows
          panel(level+7,level+(head-sill)/rows-7,"#a9a9a4",46,a,b,reveal)
        }
      } else if(door) {
        panel(sill,head,"#ad9379",48,a,b,reveal)
        const pull=hole.b-155
        if(pull>a && pull<b) panel(sill+720,Math.min(sill+1340,head),frame,56,pull,pull+28,sign*38)
      } else {
        panel(sill,head,glass,12,a,b,reveal)
        if(sill>45) panel(sill-35,sill,edge,192,a,b,sign*12)
      }
      panel(sill,sill+48,frame,72,a,b,reveal)
      panel(head-55,head,frame,72,a,b,reveal)
      for(let j=0;j<=o.panels;j++){
        const x=hole.a+(hole.b-hole.a)*j/o.panels
        const half=j===0||j===o.panels?55:24
        const l=Math.max(a,x-half),u=Math.min(b,x+half)
        panel(sill,head,frame,76,l,u,reveal)
        if(!garage && !door) panel(sill+48,head-55,"#606464",9,l,u,reveal+sign*42)
      }
    }
  }
  if(interior?.boxes.length) {
    layers.interior=[]
    finish=undefined
    for(const r of interior.boxes) {
      if(!r.axis)block("interior",r,r.base,r.top,r.color)
      else {
        const offset=(x,y)=>r.slope*(r.axis==="x"?(x-r.x)/r.w:(y-r.y)/r.h)
        prism("interior",corners(r),(x,y)=>r.base+offset(x,y),(x,y)=>r.top+offset(x,y),r.color)
      }
    }
  }
  return layers
}

// Concept geometry only. The visible pipe starts at the finished roof surface.
// Each piece is convex so section cuts and orthographic silhouettes share the mesh.
function addFlues(layer,{wings,flues=[]}) {
  for(const {x,y,ffl} of flues){
    const host=wings.filter(w=>!w.covered&&w.config.height>ffl&&w.cells.some(c=>contains(c,{x,y})))
      .sort((a,b)=>b.ffl-a.ffl)[0]
    if(!host)continue
    const planes=roofPlanes(host)
    const surface=(a,b)=>Math.min(...planes.map(f=>f(a,b)))+105
    const exit=surface(x,y)
    const top=Math.max(exit+1050,host.config.height+host.rise+550)
    const flue={x,y,host:host.key}
    function round(part,r1,r2,lower,upper,color){
      const solidId=layer.length
      const ring=(radius,height)=>Array.from({length:24},(_,i)=>{
        const angle=i*Math.PI/12,a=x+radius*Math.cos(angle),b=y+radius*Math.sin(angle)
        return [a,typeof height==="function"?height(a,b):height,b]
      })
      const bottom=ring(r1,lower),cap=ring(r2,upper)
      const tri=(...points)=>layer.push({points,color,solidId,flue,part})
      for(let i=0;i<24;i++){
        const j=(i+1)%24
        tri(bottom[i],cap[i],cap[j]);tri(bottom[i],cap[j],bottom[j])
        if(i>0&&i<23){tri(cap[0],cap[j],cap[i]);tri(bottom[0],bottom[i],bottom[j])}
      }
    }
    const metal="#414344",trim="#777978"
    round("flashing",205,205,(a,b)=>surface(a,b)-10,(a,b)=>surface(a,b)+18,trim)
    round("collar",162,106,surface,exit+190,metal)
    round("flue",100,100,exit+180,top,metal)
    round("band",110,110,top-100,top-66,trim)
    round("vent",78,78,top,top+85,"#242627")
    round("cowl",165,50,top+85,top+150,metal)
  }
}
