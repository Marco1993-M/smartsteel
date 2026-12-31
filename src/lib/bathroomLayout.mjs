import { walls, overlaps, doorZones } from "./fixtureGeometry.mjs"
const wcWidth = 2 * .45 // Minimum clearance either side of the pan centreline, in metres.

// Concept allowances only. Access zones may share floor space with each other.
export function bathroomLayout(room,doors,config={}) {
  const guest=room.type==="halfBaths"
  const vanity=config.vanity ?? (guest ? .4 : room.type==="suiteBath"?1.5:.75)
  const shower=guest?0:config.shower ?? .9
  const blocked=doorZones(room,doors)
  const sides=walls(room)
  function candidates(kind,width,depth) {
    const result=[]
    for (const wall of sides) {
      const spare=wall.span-width
      if (spare< -1e-6 || wall.depth<depth+.6-1e-6) continue
      const starts=new Set([spare/2,0,spare])
      for(let n=1;n<=Math.min(50,Math.floor(spare*10));n++) starts.add(n/10)
      for(const x of starts) {
        const box=wall.rect(x,0,width,depth)
        const access=wall.rect(x,depth,width,.6)
        if (blocked.some(r=>overlaps(r,box))) continue
        const shared=blocked.some(r=>overlaps(r,access))
        result.push({kind,wall,x,width,depth,box,access,shared})
      }
    }
    return result
  }
  const showers=guest?[null]:sides.flatMap(wall=>{
    if(wall.span<.9-1e-6 || wall.span>2.4 || wall.depth<shower+.6) return []
    const box=wall.rect(0,0,wall.span,shower)
    if(blocked.some(r=>overlaps(r,box))) return []
    // Walk-in shower with access at either end of the screen.
    return [0,wall.span-.7].map(entry=>{
      const access=wall.rect(entry,shower,.7,.6)
      return {kind:"shower",wall,x:0,width:wall.span,depth:shower,box,entry,access,
        shared:blocked.some(r=>overlaps(r,access))}
    })
  })
  // In wider rooms a full-width shower would consume the whole end wall.
  if(!guest && !showers.length) for(const wall of sides) {
    if(wall.span<.9 || wall.depth<shower+.6) continue
    for(const x of [0,wall.span-.9]) {
      const box=wall.rect(x,0,.9,shower)
      if(blocked.some(r=>overlaps(r,box))) continue
      const entry=x===0?0:.2
      const access=wall.rect(x+entry,shower,.7,.6)
      showers.push({kind:"shower",wall,x,width:.9,depth:shower,box,entry,access,
        shared:blocked.some(r=>overlaps(r,access))})
    }
  }
  const toilets=candidates("wc",wcWidth,.66)
  const basins=candidates("basin",vanity,guest ? .27 : .48)
  const compatible=(a,b)=>!a || (!overlaps(a.box,b.box) && !overlaps(a.access,b.box) && !overlaps(b.access,a.box))
  const best=new Map()
  for(const s of showers) for(const t of toilets) {
    if (!compatible(s,t)) continue
    for (const v of basins) {
      if (!compatible(t,v) || !compatible(s,v)) continue
      const key=[s?.wall.angle,t.wall.angle,v.wall.angle].join("/")
      const fixtures=[s,t,v].filter(Boolean)
      const score=fixtures.filter(f=>f.shared).length*10+
        (t.wall===v.wall?0:2)+Math.min(v.x,v.wall.span-v.width-v.x)+
        Math.abs(t.x-(t.wall.span-t.width)/2)*.15
      if (!best.has(key) || score<best.get(key).score) best.set(key,{fixtures,score})
    }
  }
  // Work from the entrance towards the shower. In the en-suite keep
  // the door bay clear and put the vanity before the more private WC.
  const suite=room.type==="suiteBath"
  const door=doors.find(d=>d.swing?.id===room.id &&
    (suite ? d.vertical : !d.vertical && d.swing.side===-1))
  if ((suite || room.type==="bath") && door && room.w>=1.26) {
    const right=suite ? door.swing.side===1 : door.swing.far
    const fromTop=suite && door.y<room.y+room.h/2
    const wall=sides[right?1:3]
    const end=sides[fromTop?2:0]
    const s=showers.find(f=>f.wall===end && ((right===fromTop) === (f.entry>0)))
    const bay=suite ? door.len/2+(fromTop ? door.y-room.y : room.y+room.h-door.y) : 0
    const gap=(room.h-bay-shower-vanity-wcWidth)/3
    const place=(kind,start,width,depth)=>{
      const x=right===fromTop?start:room.h-start-width
      const box=wall.rect(x,0,width,depth)
      const access=wall.rect(x,depth,width,.6)
      return {kind,wall,x,width,depth,box,access,shared:blocked.some(b=>overlaps(b,access))}
    }
    const t=place("wc",suite ? bay+2*gap+vanity : gap,wcWidth,.66)
    const v=place("basin",suite ? bay+gap : 2*gap+wcWidth,vanity,.48)
    if (gap>=0 && s && compatible(s,t) && compatible(s,v) && compatible(t,v) &&
        !blocked.some(b=>overlaps(b,t.box)||overlaps(b,v.box))) {
      best.set([end.angle,wall.angle,wall.angle].join("/"),{fixtures:[s,t,v],score:-1})
    }
  }
  const options=[...best.values()].sort((a,b)=>a.score-b.score)
  const index=(config.index||0)%Math.max(1,options.length)
  return {bathroom:true,vanity,shower,guest,index,count:options.length,placement:options[index]}
}

// Locate a label in clear floor space without obscuring the fixtures.
export function bathLabel(room,layout,doors) {
  const occupied=[...doorZones(room,doors),...layout.placement.fixtures.map(f=>f.box)]
  for (const size of [.25,.22,.19,.16,.14]) for(const angle of [-90,0]) {
    const short=size*1.95,long=room.type==="halfBaths"?size*3.6:size*5.8
    const [w,h]=angle?[short,long]:[long,short]
    for (const dx of [.5,.26,.74,.2,.8,.15,.85,.875,.125]) for (const dy of [.5,.4,.6,.3,.7,.25,.75]) {
      const x=room.x+room.w*dx,y=room.y+room.h*dy
      if (x-w/2<room.x || x+w/2>room.x+room.w || y-h/2<room.y || y+h/2>room.y+room.h) continue
      if (!occupied.some(b=>overlaps(b,{x:x-w/2,y:y-h/2,w,h}))) return {x,y,size,angle}
    }
  }
}
