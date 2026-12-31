// Intersect each convex building solid independently. Preserve openings and
// disjoint pieces, even where a cut crosses several walls on the same axis.
export function sliceSolids(data,axis,at) {
  const polygons=[]
  for(const layer of Object.values(data)) {
    let id,vertices
    const emit=()=>{
      if(!vertices || vertices.size<3) return
      const points=[...vertices.values()]
      const x=points.reduce((n,p)=>n+p[0],0)/points.length
      const y=points.reduce((n,p)=>n+p[1],0)/points.length
      points.sort((a,b)=>Math.atan2(a[1]-y,a[0]-x)-Math.atan2(b[1]-y,b[0]-x))
      polygons.push(points)
    }
    for(const face of layer) {
      if(face.solidId!==id) {emit();vertices=new Map();id=face.solidId}
      for(let j=0;j<3;j++) {
        const a=face.points[j],b=face.points[(j+1)%3]
        if((a[axis]<at)===(b[axis]<at)) continue
        const t=(at-a[axis])/(b[axis]-a[axis])
        const point=[2-axis,1].map(k=>a[k]+(b[k]-a[k])*t)
        vertices.set(point.map(v=>v.toFixed(3)).join(),point)
      }
    }
    emit()
  }
  return polygons
}

export const directions={Front:[0,0,1],Rear:[0,0,-1],Left:[-1,0,0],Right:[1,0,0]}
export function sectionRange(wings,face) {
  const axis=directions[face][0]?0:2
  const [k,size]=axis===0?["x","w"]:["y","h"]
  const start=Math.min(...wings.map(w=>w.base[k]))
  const end=Math.max(...wings.map(w=>w.base[k]+w.base[size]))
  return {axis,start,end,sign:directions[face][axis]}
}
