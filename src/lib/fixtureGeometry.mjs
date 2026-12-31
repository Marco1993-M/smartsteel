export const overlaps = (a,b) => a.x < b.x+b.w-1e-6 && b.x < a.x+a.w-1e-6 &&
  a.y < b.y+b.h-1e-6 && b.y < a.y+a.h-1e-6

// Local x runs along the wall and local y faces into the room.
export function walls({x,y,w,h}) {
  return [[x,y,w,h],[x+w,y,h,w],[x+w,y+h,w,h],[x,y+h,h,w]].map(([u,v,span,depth],i)=>({
    span,depth,angle:90*i,
    transform:`translate(${u} ${v}) rotate(${90*i})`,
    rect(a,b,c,d) {
      return [
        {x:u+a,y:v+b,w:c,h:d}, {x:u-b-d,y:v+a,w:d,h:c},
        {x:u-a-c,y:v-b-d,w:c,h:d}, {x:u+b,y:v-a-c,w:d,h:c},
      ][i]
    },
  }))
}

export function doorZones(room,doors) {
  return doors.filter(d=>d.sides.some(b=>b?.id===room.id)).map(d=>{
    const side=d.sides[0]?.id===room.id?-1:1
    const reach=d.swing?.id===room.id?d.len:.75
    const offset=side*d.thickness/2+(side<0?-reach:0)
    return d.vertical ? {x:d.x+offset,y:d.y-d.len/2,w:reach,h:d.len} :
      {x:d.x-d.len/2,y:d.y+offset,w:d.len,h:reach}
  })
}

