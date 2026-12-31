// Room faces and wall centre lines are in mm. The opening editor uses
// metres for world coordinates and mm for offsets along a room face.
export function exposedEdges(walls,spaces,rooms) {
  const edges=[]
  rooms.forEach((room,i)=>{
    const s=spaces[i]
    for(const side of ["Left","Right","Top","Bottom"]) {
      const vertical=side==="Left" || side==="Right"
      const sign=side==="Left" || side==="Top"?-1:1
      const [n,k,w,h]=vertical?["x","y","w","h"]:["y","x","h","w"]
      const start=Math.min(...s.cells.map(c=>c[k]))
      const faces=new Map()
      for(const cell of s.cells) {
        const face=cell[n]+(sign>0?cell[w]:0)+sign*75
        for(const wall of walls) {
          if(wall.type!=="external" || wall.a[n]!==face || wall.b[n]!==face) continue
          const a=Math.max(cell[k],Math.min(wall.a[k],wall.b[k]))
          const b=Math.min(cell[k]+cell[h],Math.max(wall.a[k],wall.b[k]))
          if(b<=a) continue
          if(!faces.has(face)) faces.set(face,[])
          faces.get(face).push([a,b])
        }
      }
      for(const [face,ranges] of faces) {
        let spans=[]
        for(const [a,b] of ranges.sort((a,b)=>a[0]-b[0])) {
          const prev=spans.at(-1)
          if(prev && prev[1]>=a) prev[1]=Math.max(prev[1],b)
          else spans.push([a,b])
        }
        spaces.forEach((other,j)=>{
          if(i===j) return
          for(const c of other.cells) {
            if(c[n]+(sign<0?c[w]:0)!==face+sign*75) continue
            spans=spans.flatMap(([a,b])=>[[a,Math.min(b,c[k]-150)],[Math.max(a,c[k]+c[h]+150),b]].filter(([l,r])=>r>l))
          }
        })
        spans=spans.map(([a,b])=>[Math.ceil(a-start),Math.floor(b-start)]).filter(([a,b])=>b-a>=200)
        if(!spans.length) continue
        const suffix=s.rectangular?"":" "+face
        edges.push({key:room.id+"-"+side+suffix,b:room,side:side+suffix,vertical,sign,start:start/1000,face:face/1000,spans})
      }
    }
  })
  return edges
}

export const garagePreset=["Sectional · 5000 × 2100","Sectional",5000,2100,1]

// Prefer the elevation opposite the house door, then the top of the plan.
export function garageOpenings(edges,rooms,tags,doors,items) {
  const [,kind,width,height,panels]=garagePreset
  const automatic=[],unplaced=[]
  rooms.forEach((room,i)=>{
    if(room.type!=="garage" || tags[i].omitGarageDoor) return
    const id="garage-"+room.id
    const options=edges.filter(e=>e.b===room)
    if(items.some(o=>o.id===id || (o.kind===kind && options.some(e=>e.key===o.wall)))) return
    const entry=doors.find(d=>d.sides.includes(room) && d.sides.some(s=>s?.type==="kitchens"))
    const preferred=!entry?"Top":entry.vertical?(entry.sides[0]===room?"Left":"Right"):
      (entry.sides[0]===room?"Top":"Bottom")
    const order=[preferred,"Top","Bottom","Left","Right"]
    options.sort((a,b)=>order.indexOf(a.side.split(" ")[0])-order.indexOf(b.side.split(" ")[0]))
    for(const edge of options) {
      let spans=edge.spans
      for(const o of items) if(o.wall===edge.key)
        spans=spans.flatMap(([a,b])=>[[a,Math.min(b,o.offset)],[Math.max(a,o.offset+o.width),b]])
          .filter(([a,b])=>b-a>=width)
      const span=spans.filter(([a,b])=>b-a>=width).sort((a,b)=>b[1]-b[0]-a[1]+a[0])[0]
      if(!span) continue
      automatic.push({id,wall:edge.key,kind,width,height,panels,sill:0,offset:Math.round((span[0]+span[1]-width)/2)})
      return
    }
    unplaced.push(room.id)
  })
  return {automatic,unplaced}
}
