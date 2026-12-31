// Concept openings use the finished shared wall interval from layoutWalls.
const hinged = new Set(["main","bed","study","bath","suiteBath","halfBaths","Scullery"])

export function pavilionDoors(plan, settings={}) {
  if (!plan.pavilionWidth) return plan.doors
  const result=plan.doors.map(d=>({...d}))
  const living=!settings.hideEntry && plan.boxes.find(b=>b.type==="living")
  const outside=plan.minY+plan.depth
  // Only cut the entrance where the lounge still shares the outer facade.
  if (living && plan.perpendicular) {
    result.push({vertical:true,x:living.x+living.w+.075,y:living.y+living.h/2,thickness:.15,
      sides:[living,null],lo:living.y,hi:living.y+living.h,entry:true,far:true,len:.9})
  } else if (living && Math.abs(living.y+living.h+.15-outside)<1e-6) {
    const right=living.x+living.w/2>plan.minX+plan.width/2
    result.push({vertical:false,x:living.x+living.w/2,y:outside-.075,thickness:.15,
      sides:[living,null],lo:living.x,hi:living.x+living.w,entry:true,far:right,len:.9})
  }
  for (const d of result) {
    const target=d.entry ? living : d.sides.find(b=>hinged.has(b.type) && b.type!=="main") ||
      d.sides.find(b=>b.type==="main")
    if (!target || !target.id) continue
    const normal=d.vertical?"x":"y", along=d.vertical?"y":"x"
    const reach=d.vertical?target.w:target.h
    const span=d.hi-d.lo
    const len=Math.min(.9,span-.08,reach-.045)
    if (len<.75) { d.tight=true; continue }
    const config=settings[target.id] || {}
    const side=target===d.sides[0]?-1:1
    const serviceDoor=target.type==="Scullery" && !d.vertical && target.x<plan.boxes.find(b=>b.type==="dining")?.x
    const far=config.far ?? d.far ?? (serviceDoor || target.type==="main" || target.type==="bed")
    const inset=Math.min(.15,(span-len)/2)
    // Offset the shared bathroom opening to leave the WC behind the hinge.
    const behindLeaf=target.type==="bath" && !d.vertical && span-len-inset>=.66
    const position=config.position ?? (d.entry && d.vertical ? 0 : behindLeaf ? (far ? 0 : 1) : (far ? 1 : 0))
    const start=d.lo+inset+position*(span-len-2*inset)
    d[along]=start+len/2
    d.len=len
    const hinge=far ? -1 : 1
    const pivot=d[along]-hinge*len/2
    const face=d[normal]+side*d.thickness/2
    // Local +x follows the closed leaf, +y points into the destination.
    d.swing={id:target.id,far,position,side,
      matrix:d.vertical ? [0,hinge,side,0,face,pivot] : [hinge,0,0,side,pivot,face]}
  }
  return result
}
