// Dimensions in metres. Insulation occupies the frame cavity.
const lining = .012
const frame = .089
const stud = .063
const partition = stud + 2*lining
const external = .150
const wet = ["bath","suiteBath","halfBaths"]
const eps = 1e-6
const same = (a,b)=>Math.abs(a-b)<eps
const open = (a,b)=>a.zone==="Social" && b.zone==="Social"
export const assemblies = {
  external: { thickness:external, frame, substrate:.010, batten:.038, lining,
    membrane:"Tyvek House Wrap", cavity:"Insulation", substrateOptions:["Shutterply","OSB"] },
  partition: { thickness:partition, frame:stud, lining }
}
const finish = b=>wet.includes(b.type)?"Fibre cement":"Drywall"

// Offset each successive clear room by the partitions preceding it.
// Parallel runs can have different numbers of partitions.
function separate(source, placed, axis, size, cross, depth) {
  const order=source.map((_,i)=>i).sort((a,b)=>source[a][axis]-source[b][axis])
  for (const i of order) {
    const b=source[i]
    for (const j of order) {
      const a=source[j]
      if (a[axis]+a[size]>b[axis]+eps) continue
      if (Math.min(a[cross]+a[depth],b[cross]+b[depth])-Math.max(a[cross],b[cross])<eps) continue
      const gap=b[axis]-a[axis]-a[size]
      placed[i][axis]=Math.max(placed[i][axis],placed[j][axis]+a[size]+Math.max(gap,open(a,b)?0:partition))
    }
  }
}

// Union of external envelopes. Shared walls and corners contribute only once.
function footprint(rects) {
  const xs=[...new Set(rects.flatMap(r=>[r.x,r.x+r.w]))].sort((a,b)=>a-b)
  let area=0
  for (let i=1;i<xs.length;i++) {
    const x=(xs[i-1]+xs[i])/2
    let end=-Infinity
    for (const b of rects.filter(r=>r.x<x && r.x+r.w>x).sort((a,b)=>a.y-b.y)) {
      area+=Math.max(0,b.y+b.h-Math.max(end,b.y))*(xs[i]-xs[i-1])
      end=Math.max(end,b.y+b.h)
    }
  }
  return area
}

export function withWalls(plan) {
  const source=plan.boxes
  const boxes=source.map(b=>({...b,lining:finish(b)}))
  separate(source,boxes,"x","w","y","h")
  separate(source,boxes,"y","h","x","w")
  const passage=boxes.find(b=>b.zone==="Passage" && !b.type)
  if (plan.pavilionWidth) {
    // Align the full-depth rooms with the passage side of the bedroom wing.
    const sc=boxes.find(b=>b.type==="Scullery")
    const end=boxes.find(b=>b.type==="main")
    const link=boxes.find(b=>b.type==="link")
    const bottom=passage.y+passage.h
    boxes.forEach((b,i)=>{
      const r=source[i]
      if (r.y<0 && same(r.y+r.h,-link.h) && r.zone!=="Passage") b.y=bottom-b.h
      if (r.type==="link" || r.linkOnly) {
        b.y=bottom+partition
        b.x=r.x+partition+(r.linkOnly?(r.x<source[boxes.indexOf(link)].x?-partition:partition):0)
      }
      if (r.y>=0 && plan.perpendicular) {
        b.y=r.y+bottom+2*partition+link.h
        const dining=source.find(d=>d.type==="dining")
        const service=sc && (r.type==="Scullery" || r.type==="kitchens")
        // Translate the finished wing as a unit, leaving the editor grid local.
        b.x=r.x+partition/2+(plan.offsetMm ?? 0)/1000
        if (r.type==="bridge") {
          const lounge=source.find(room=>room.type==="living")
          // Fit the bridge between the stationary spine and the offset lounge.
          const shift=(plan.offsetMm ?? 0)/1000
          const left=r.x>lounge.x
          b.x+=left ? 2*partition : partition-shift
          b.w+=(left ? -shift : shift)-2*partition
        } else if (r.type==="spine") {
          b.x=r.x+partition/2
          b.h-=partition
        } else if (service) {
          if (r.x>dining.x+eps) b.x+=partition
          if (r.type==="Scullery") {
            if (r.y<dining.y) b.h-=partition
            else b.y+=partition
          } else if (same(r.y+r.h,plan.minY+plan.depth)) b.h+=partition
        } else if (same(r.w,plan.pavilionWidth)) b.w+=partition
      } else if (r.y>=0) b.y=r.y+bottom+2*partition+link.h+
        (sc && ["Scullery","kitchens"].includes(r.type) && r.y>eps?partition:0)
    })
    passage.w=end.x-partition-passage.x
    // Mirror the scullery stack with the kitchen, keeping a single service partition.
    const kitchen=boxes.find(b=>b.type==="kitchens")
    if (sc && same(source[boxes.indexOf(sc)].x,source[boxes.indexOf(kitchen)].x))
      kitchen.x=sc.x
    // A full-depth room beside a split bay has one fewer partition.
    // Extend its finished face to the same wall line as the split bay.
    const top = bottom-plan.pavilionWidth-partition
    const foot = bottom+link.h+2*partition+plan.pavilionWidth+partition
    boxes.forEach((b,i)=>{
      const r=source[i]
      if (same(r.y,plan.minY) && same(b.y-top,partition)) {
        b.h += b.y-top
        b.y = top
      }
      if (!plan.perpendicular && same(r.y+r.h,plan.minY+plan.depth) && same(foot-b.y-b.h,partition))
        b.h = foot-b.y
    })
  } else if (passage) {
    const wing=boxes.filter(b=>["bed","bath"].includes(b.type))
    const suite=boxes.find(b=>b.type==="suiteBath")
    const main=boxes.find(b=>b.type==="main")
    if (same(source[boxes.indexOf(suite)].x,source[boxes.indexOf(main)].x)) suite.x=main.x
    const living=boxes.find(b=>b.type==="living")
    const dining=boxes.find(b=>b.type==="dining")
    const wc=boxes.find(b=>b.type==="halfBaths")
    const gap=wc.x+wc.w-Math.max(living.x+living.w,dining.x+dining.w)
    if (same(gap,2*partition)) {
      const last=living.x>dining.x?living:dining
      last.w += gap
    }
    passage.h=Math.max(...wing.map(b=>b.y+b.h))-passage.y
  }
  for (const b of boxes) b.area=b.w*b.h
  const envelopes=boxes.map(b=>({x:b.x-external,y:b.y-external,w:b.w+2*external,h:b.h+2*external}))
  const doors=[]
  for (const door of plan.doors) {
    const axis=door.vertical?"x":"y", size=door.vertical?"w":"h"
    const cross=door.vertical?"y":"x", depth=door.vertical?"h":"w"
    const sides=source.flatMap((b,i)=>door[cross]>=b[cross]-eps && door[cross]<=b[cross]+b[depth]+eps &&
      (same(door[axis],b[axis]) || same(door[axis],b[axis]+b[size]))?[i]:[])
    if(sides.length!==2) continue
    const [i,j]=sides.sort((a,b)=>source[a][axis]-source[b][axis])
    const a=boxes[i],b=boxes[j]
    const lo=Math.max(a[cross],b[cross]), hi=Math.min(a[cross]+a[depth],b[cross]+b[depth])
    const gap=b[axis]-a[axis]-a[size]
    // Open the link end to end, retaining the hinged WC opening on its side.
    const fullSpan=open(a,b) || (!door.vertical && (a.type==="link" || b.type==="link"))
    const len=fullSpan?hi-lo:Math.min(door.len,hi-lo)
    if(len<=0 || gap< -eps) continue
    const center=door[cross]+lo-Math.max(source[i][cross],source[j][cross])
    doors.push({...door,sides:[a,b],lo,hi,len,[axis]:b[axis]-gap/2,[cross]:fullSpan?(lo+hi)/2:Math.max(lo+len/2,Math.min(center,hi-len/2)), thickness:gap})
  }
  const minX=Math.min(...envelopes.map(b=>b.x)),minY=Math.min(...envelopes.map(b=>b.y))
  const width=Math.max(...envelopes.map(b=>b.x+b.w))-minX
  const depth=Math.max(...envelopes.map(b=>b.y+b.h))-minY
  const gross=footprint(envelopes)
  const circulation=boxes.reduce((n,b)=>n+(b.zone==="Passage"?b.w*b.h:0),0)
  const wallArea=gross-boxes.reduce((n,b)=>n+b.w*b.h,0)
  return {...plan,boxes,envelopes,doors,minX,minY,width,depth,gross,wallArea,circulation,
    pavilionWidth:plan.pavilionWidth && plan.pavilionWidth+partition+2*external}
}

// Clip each exterior edge against neighbouring envelopes, including the
// connector. Only the exposed parts of the pavilion are drag handles.
export function pavilionEdges({envelopes,source,doors}) {
  const edges=[]
  envelopes.forEach((r,i)=>{
    const room=source[i]
    if (room.type==="link" || room.linkOnly || room.automatic) return
    for (const vertical of [false,true]) {
      const [axis,size,along,length]=vertical?["x","w","y","h"]:["y","h","x","w"]
      for (const sign of [-1,1]) {
        const edge=r[axis]+(sign>0?r[size]:0)
        const outside=edge+sign*eps
        let spans=[[r[along],r[along]+r[length]]]
        function cut(lo,hi) {
          spans=spans.flatMap(([a,b])=>[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(([s,t])=>t-s>eps))
        }
        envelopes.forEach((other,j)=>{
          const sameFace=j<i && same(other[axis]+(sign>0?other[size]:0),edge)
          if (sameFace || (other[axis]<outside && outside<other[axis]+other[size]))
            cut(other[along],other[along]+other[length])
        })
        for (const d of doors) if (d.entry && d.vertical===vertical && Math.abs(d[axis]-edge)<external)
          cut(d[along]-d.len/2,d[along]+d.len/2)
        for (const [a,b] of spans) {
          const pos=edge-sign*external/2
          edges.push({room,d:vertical?`M${pos} ${a}V${b}`:`M${a} ${pos}H${b}`})
        }
      }
    }
  })
  return edges
}
