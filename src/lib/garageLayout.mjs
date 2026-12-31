import { walls, doorZones, overlaps } from "./fixtureGeometry.mjs"

export function garageLayout(room,doors,{cars="auto"}={}) {
  const result={garage:true,cars}
  if(!cars) return {...result,placement:{positions:[]}}
  const entry=doors.find(d=>d.opening?.kind==="Sectional" && d.sides.includes(room))
  const blocked=doorZones(room,doors.filter(d=>d.opening?.kind!=="Sectional"))
  const sides=walls(room)
  const face=entry && (entry.vertical?(entry.sides[0]===room?1:3):(entry.sides[0]===room?2:0))
  for(const wall of entry?[sides[face]]:sides.slice(0,2)) {
    if(wall.depth<4.7) continue
    const offset=entry && (entry.vertical?entry.y-room.y:entry.x-room.x)
    const centre=entry?(face>=2?wall.span-offset:offset):wall.span/2
    const span=entry?.len??wall.span
    for(const count of cars==="auto"?[3,2,1]:[cars]) {
      const width=1.8+(count-1)*2.5
      if(width+.4>span || width+.6>wall.span) continue
      const x=centre-width/2
      if(x<.3 || x+width>wall.span-.3) continue
      const positions=Array.from({length:count},(_,i)=>x+i*2.5)
      for(const y of [(wall.depth-4.4)/2,.15,wall.depth-4.55]) {
        if(positions.some(a=>blocked.some(b=>overlaps(wall.rect(a,y,1.8,4.4),b)))) continue
        return {...result,placement:{wall,positions,y}}
      }
    }
  }
  return result
}
