// Coordinates in metres. Opening sizes and offsets in whole millimetres.
export function exteriorWalls({boxes}) {
  const walls=[]
  for(const b of boxes) {
    if(!b.id && b.type!=="link") continue
    for(const side of ["Left","Right","Top","Bottom"]) {
      const vertical=side==="Left" || side==="Right"
      const sign=side==="Left" || side==="Top"?-1:1
      const [n,a,w,h]=vertical?["x","y","w","h"]:["y","x","h","w"]
      const face=b[n]+(sign>0?b[w]:0)
      let spans=[[0,b[h]]]
      for(const other of boxes) {
        if(other===b) continue
        const gap=sign>0?other[n]-face:face-other[n]-other[w]
        if(gap>=.3 || gap+other[w]<=0) continue
        const start=other[a]-b[a], end=start+other[h]
        spans=spans.flatMap(([l,r])=>[[l,Math.min(start,r)],[Math.max(l,end),r]].filter(([u,v])=>v-u>=.2))
      }
      if(spans.length) walls.push({key:(b.id||b.type)+"-"+side,b,side,vertical,sign,
        face:face+sign*.075,start:b[a],spans:spans.map(s=>s.map(v=>Math.round(v*1000)))})
    }
  }
  return walls
}

export function placeOpening(walls,item,others) {
  const {wall,offset,width,height,sill,panels,kind}=item
  const edge=walls.find(e=>e.key===wall)
  if(!edge || ![offset,width,height,sill,panels].every(Number.isInteger) ||
    width<=0 || height<=0 || sill<0 || panels<1 || panels>12 ||
    !edge.spans.some(([l,r])=>offset>=l && offset+width<=r)) return null
  const {vertical,face,start,sign,b}=edge
  const along=start+(offset+width/2)/1000
  const len=width/1000
  if(kind==="Hinged" && len>(vertical?b.w:b.h)) return null
  if(others.some(d=>d.vertical===vertical && Math.abs((vertical?d.x:d.y)-face)<.001 &&
    Math.abs((vertical?d.y:d.x)-along)<(d.len+len)/2-1e-6)) return null
  return {vertical,x:vertical?face:along,y:vertical?along:face,len,thickness:.15,
    sides:sign>0?[b,null]:[null,b],opening:item,entry:b.type==="living" && kind!=="Window"}
}

export function resolveOpenings(plan,items,edges=exteriorWalls(plan)) {
  plan.walls=edges
  plan.openings=[]
  plan.invalid=[]
  for(const item of items) {
    const d=placeOpening(plan.walls,item,[...plan.doors,...plan.openings])
    if(!d) { plan.invalid.push(item); continue }
    plan.openings.push(d)
    if(item.kind==="Window") continue
    if(item.kind==="Hinged") {
      const side=d.sides[0]?-1:1, hinge=item.far?-1:1
      const face=(d.vertical?d.x:d.y)+side*.075
      const pivot=(d.vertical?d.y:d.x)-hinge*d.len/2
      d.swing={id:d.sides.find(Boolean).id,side,far:item.far,
        matrix:d.vertical?[0,hinge,side,0,face,pivot]:[hinge,0,0,side,pivot,face]}
    }
    plan.doors.push(d)
  }
}

// Limit travel to the connected free interval, even on a fast pointer jump.
export function openingTravel(plan,d) {
  const axis=d.vertical?"y":"x", normal=d.vertical?"x":"y"
  const o=d.opening
  let min,max
  if(o) {
    const wall=plan.walls.find(w=>w.key===o.wall)
    const [left,right]=wall.spans.find(([a,b])=>a<=o.offset && b>=o.offset+o.width)
    min=(left-o.offset)/1000
    max=(right-o.width-o.offset)/1000
  } else {
    const travel=Math.max(0,d.hi-d.lo-d.len-.3)
    min=-travel*d.swing.position
    max=min+travel
  }
  const range=max-min
  for(const other of [...plan.doors,...plan.openings]) {
    if(other===d || other.vertical!==d.vertical || Math.abs(other[normal]-d[normal])>=.001) continue
    const delta=other[axis]-d[axis]
    const gap=(other.len+d.len)/2
    if(delta<0) min=Math.max(min,delta+gap)
    else max=Math.min(max,delta-gap)
  }
  return distance=>{
    const mm=Math.max(Math.ceil(min*1000-.001),Math.min(Math.floor(max*1000+.001),Math.round(distance*1000)))
    if(!mm || !range) return null
    return o ? {opening:{...o,offset:o.offset+mm}} :
      {id:d.swing.id,position:Math.min(1,Math.max(0,d.swing.position+mm/1000/range))}
  }
}
