import { overlaps, walls, doorZones } from "./fixtureGeometry.mjs"
// Concept footprints in metres, including a 2 m bed length.
export const bedWidths = { King:1.83, Queen:1.52, Double:1.37, Single:.91 }
export function furnish(room,doors,config={}) {
  const main=room.type==="main"
  const bed=config.bed || (main?"King":"Queen")
  const width=bedWidths[bed]
  const requested=config.cupboard ?? (main?3:1.8)
  const blocked=doorZones(room,doors)
  const free=rect=>!blocked.some(b=>overlaps(rect,b))
  const sides=walls(room)
  const wardrobes=[]
  for (const wall of sides) {
    if(config.bicWall!=null && wall.angle!==config.bicWall) continue
    const length=requested==="full"?wall.span:requested
    const spare=wall.span-length
    if (spare<0 || wall.depth<1.35) continue
    for (const x of new Set([0,spare,spare/2])) {
      const box=wall.rect(x,0,length,.6)
      const access=wall.rect(x,.6,length,.75)
      if (free(box)) wardrobes.push({wall,x,box,access})
    }
  }
  const choices=[]
  for (const wall of sides) {
    if(config.headWall!=null && wall.angle!==config.headWall) continue
    const spare=wall.span-width
    if (spare<1.2 || wall.depth<2.6) continue
    const options=[]
    // Permit a slight shift off centre to clear the entrance and side tables.
    const offsets=[spare/2,.6,spare-.6]
    if(config.wing) for(let d=.05;d<spare/2-.6;d+=.05) offsets.push(spare/2-d,spare/2+d)
    for (const x of new Set(offsets)) {
      const box=wall.rect(x,0,width,2)
      // Try matching compact tables before shifting the main bed off axis.
      const sizes=main && x===spare/2 ? [.43,.38,.33,.28] : [.43]
      const table=sizes.find(t=>free(wall.rect(x-t-.05,0,t,.42)) &&
        free(wall.rect(x+width+.05,0,t,.42)))
      if (!table || !free(box)) continue
      const items=[box,wall.rect(x-table-.05,0,table,.42),wall.rect(x+width+.05,0,table,.42)]
      const access=wall.rect(x-.6,.42,width+1.2,2.18)
      for (const bic of wardrobes) {
        if (items.some(b=>overlaps(b,bic.box)||overlaps(b,bic.access)) || overlaps(access,bic.box)) continue
        const opposite=Math.abs(wall.angle-bic.wall.angle)===180
        const score=(config.preferBic===bic.wall.angle?12:0)+(main && x===spare/2?6:0)+(opposite?2:0)+(free(bic.access)?2:0)+(free(access)?1:0)-Math.abs(x-spare/2)
        options.push({wall,x,box,items,table,access,bic,score})
      }
    }
    if (options.length) choices.push(options.sort((a,b)=>b.score-a.score)[0])
  }
  if(config.wing) choices.sort((a,b)=>Number(b.wall.angle===config.preferHead)-Number(a.wall.angle===config.preferHead))
  const index=(config.index || 0)%Math.max(choices.length,1)
  const full=requested==="full"
  const length=full?choices[index]?.bic.wall.span:requested
  return {full,headWall:config.headWall,bicWall:config.bicWall,bed,width,length,index,count:choices.length,placement:choices[index]}
}
