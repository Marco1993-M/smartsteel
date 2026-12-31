import {walls,overlaps,doorZones} from "./fixtureGeometry.mjs"

export const kitchenShapes=["Straight","L-shaped","U-shaped","Island","L-shaped + island"]
const depth=.6
// Runs are measured along the wall. Omit the corner module from appliance slots.
export function kitchenLayout(room,doors,config={}) {
  const shape=config.shape ?? "L-shaped"
  const aisle=config.aisle ?? .9
  const sides=walls(room)
  const openings=doors.filter(d=>d.sides.includes(room))
  const doorsInWall=openings.filter(d=>d.thickness>.001)
  const blocked=doorZones(room,doorsInWall)
  const link=blocked[doorsInWall.findIndex(d=>d.sides.some(b=>b?.type==="link"))]
  const garage=blocked[doorsInWall.findIndex(d=>d.sides.some(b=>b?.type==="garage"))]
  const entrance=link || garage
  const openSides=openings.filter(d=>d.thickness<.001).map(d=>
    d.vertical?(d.x<room.x+room.w/2?3:1):(d.y<room.y+room.h/2?0:2))
  const options=[]
  const combined=shape==="L-shaped + island"
  const islandLength=config.islandLength ?? 1.6
  const returns=(combined || shape==="L-shaped")?[[true,false],[false,true]]:[[shape==="U-shaped",shape==="U-shaped"]]
  for (const [i,wall] of sides.entries()) for (const [left,right] of returns) {
    if (openSides.includes(i) || wall.depth<depth+aisle || (left&&right&&wall.span<2*depth+aisle)) continue
    const runs=[]
    const slots=[]
    function run(index,start,length,trimStart=0,trimEnd=0) {
      const side=sides[index]
      if(openSides.includes(index) || length<.6-1e-6 || side.depth<depth+aisle) return false
      const box=side.rect(start,0,length,depth)
      if (blocked.some(b=>overlaps(box,b))) return false
      const usable=length-trimStart-trimEnd
      const count=Math.floor((usable+1e-6)/depth)
      const access=side.rect(start+trimStart,depth,usable,aisle)
      if(!count || runs.some(r=>overlaps(r.box,box))) return false
      const modules=Array.from({length:count},(_,j)=>({x:trimStart+(usable-count*depth)/2+j*depth}))
      runs.push({wall:side,start,length,box,access,modules})
      if (index===(i+3)%4) slots.unshift(...modules)
      else slots.push(...modules)
      return true
    }
    // On the link wall, stop each cabinet bank short of the jamb.
    const split=i===0 && entrance && Math.abs(entrance.y-room.y)<1e-6
    if (split) {
      const end=entrance.x-room.x-.04
      const start=end+entrance.w+.08
      const a=(!combined || left) && run(i,0,end,left?depth:0,0)
      const b=(!combined || right) && run(i,start,wall.span-start,0,right?depth:0)
      if ((!a && !b) || (left && !a) || (right && !b)) continue
    } else if(!run(i,0,wall.span,left?depth:0,right?depth:0)) continue
    // Shorten a return only as far as needed to clear a scullery doorway.
    function arm(first) {
      for(let n=Math.floor((wall.depth-depth+1e-6)/depth);n>0;n--) {
        const length=n*depth
        if(run((i+(first?3:1))%4,first?wall.depth-depth-length:depth,length)) return true
      }
      return false
    }
    if ((left&&!arm(true)) || (right&&!arm(false)) || slots.length<4) continue
    let island
    if (combined) {
      // Align the island with the return, leaving a route from the link
      // into dining. Only borrow space through an actual open boundary.
      if (link && !split) continue
      const front=depth+aisle
      const start=left?front:wall.span-front-.8
      if (start<aisle || wall.span-start-.8<aisle-1e-6) continue
      const box=wall.rect(start,front,.8,islandLength)
      const access=wall.rect(start-aisle,depth,.8+2*aisle,islandLength+2*aisle)
      if (blocked.some(b=>overlaps(box,b)) || runs.some(r=>overlaps(access,r.box))) continue
      const spill=Math.max(0,front+islandLength+aisle-wall.depth)
      const projection=Math.max(0,front+islandLength-wall.depth)
      if (spill>0) {
        const extra=wall.rect(start-aisle,wall.depth,.8+2*aisle,spill)
        const dining=openings.filter(d=>d.thickness<.001).flatMap(d=>d.sides).find(b=>b?.type==="dining")
        if (!dining || extra.x<dining.x-1e-6 || extra.y<dining.y-1e-6 ||
          extra.x+extra.w>dining.x+dining.w+1e-6 || extra.y+extra.h>dining.y+dining.h+1e-6) continue
      }
      const route=link && (left?link.x+link.w-Math.max(link.x,box.x+box.w):Math.min(link.x+link.w,box.x)-link.x)
      if (link && route<aisle-1e-6) continue
      island={box,access,spill,projection,route}
    } else if(shape==="Island") {
      const length=Math.min(2.4,wall.span-2*aisle)
      const start=(wall.span-length)/2
      const front=depth+aisle
      // The outer aisle may continue into the adjoining open dining space.
      if(length<1.4 || wall.depth<front+.8 || (wall.depth<front+.8+aisle && !openSides.includes((i+2)%4))) continue
      const box=wall.rect(start,front,length,.8)
      if (blocked.some(b=>overlaps(box,b))) continue
      island={box,spill:Math.max(0,front+.8+aisle-wall.depth),access:wall.rect(start-aisle,depth,length+2*aisle,.8+2*aisle)}
    }
    for(const reverse of [false,true]) {
      const order=reverse?[...slots].reverse():slots
      order[0].kind="fridge"
      // Leave a worktop module beyond the hob on longer runs.
      const hob=order.length-(order.length>=6?2:1)
      order[Math.floor(hob/2)].kind="sink"
      order[hob].kind="hob"
      options.push({island,runs:runs.map(r=>({...r,modules:r.modules.map(m=>({...m}))})),
        score:(split?200:0)+(openSides.includes((i+2)%4)?100:0)+slots.length})
      for(const m of slots) delete m.kind
    }
  }
  options.sort((a,b)=>b.score-a.score)
  const index=(config.index||0)%Math.max(1,options.length)
  return {kitchen:true,shape,aisle,islandLength,index,count:options.length,placement:options[index]}
}
