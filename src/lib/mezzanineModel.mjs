import {deckReport} from "./formLevels.mjs"
import {roofPlanes} from "./smartModel.mjs"
import {contains} from "./freeform.mjs"

// Orthogonal solids shared by the mesh, section cuts and elevation overlay.
export function mezzanineModel(levels=[],wings) {
  const boxes=[],warnings=[],datums=[]
  for(const level of levels) {
    if(level.type!=="mezzanine"||!level.deck)continue
    const report=deckReport(level,wings)
    if(!report) {warnings.push(level.name+" · check the floor against the roof bay.");continue}
    const z=level.ffl,deck=level.deck,rail=level.guardHeight??1000
    const wing=wings.find(w=>contains(w.base,deck)&&contains(w.base,{x:deck.x+deck.w,y:deck.y+deck.h}))
    const planes=roofPlanes(wing)
    const warn=new Set()
    datums.push(z)
    function box(r,base,top,color,part) {
      const {x,y,w,h}=r
      if(w<=0||h<=0||top<=base)return
      const ceiling=Math.min(...planes.flatMap(f=>[f(x,y),f(x+w,y),f(x,y+h),f(x+w,y+h)]))
      if(top>ceiling+.01)warn.add(part==="guard"?"Guard intersects roof":"Check roof clearance")
      boxes.push({x,y,w,h,base,top,color,part})
    }
    for(const c of report.cells)if(c.solid)box(c,z-level.thickness,z,"#d8c7b2","deck")
    const stair=report.stair
    if(stair?.valid) {
      const {lines,first,second,rise,rectangles}=stair
      for(let i=0;i<lines.length-1;i++) {
        if(second&&i===first-1)continue
        const pts=[...lines[i],...lines[i+1]]
        const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y)
        const x=Math.min(...xs),y=Math.min(...ys)
        const r={x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}
        const top=(i+1)*rise
        box(r,Math.max(0,top-rise-38),top-36,"#a49382","riser")
        box(r,top-36,top,"#cfad84","tread")
      }
      // Sloping rails connect the actual flight nosings. Leave the
      // intermediate landing open between the two flights.
      for(const [start,end] of second?[[0,first-1],[first,lines.length-1]]:[[0,first-1]]) {
        for(const side of [0,1]) {
          const a=lines[start][side],b=lines[end][side]
          const axis=a.x===b.x?"y":"x",cross=axis==="x"?"y":"x"
          const low=Math.min(a[axis],b[axis]),len=Math.abs(b[axis]-a[axis])
          const slope=(end-start)*rise*Math.sign(b[axis]-a[axis])
          const top=(slope>0?start+1:end+1)*rise+rail
          const r=axis==="y"?{x:a.x-20,y:low,w:40,h:len}:{x:low,y:a.y-20,w:len,h:40}
          boxes.push({...r,base:top-42,top,axis,slope,color:"#464744",part:"guard"})
          for(let i=start;i<=end;i++) {
            const p=lines[i][side],at=p[axis],z=(i+1)*rise
            box({x:(axis==="x"?at:p[cross])-12,y:(axis==="y"?at:p[cross])-12,w:24,h:24},z-32,z+rail-20,"#464744","guard")
          }
        }
      }
      if(second)box(rectangles[1],first*rise-150,first*rise,"#cfad84","landing")
      if(stair.clearance<Math.max(2100,level.target))warn.add("Check stair headroom")
    } else if(stair)warn.add("Stair omitted · check top landing and opening")
    for(const r of report.rails) {
      if(level.noRail?.includes(r.id))continue
      const strip=(a,b,t)=>r.vertical?{x:r.line-t/2,y:a,w:t,h:b-a}:{y:r.line-t/2,x:a,h:t,w:b-a}
      const {lo,hi}=r
      const metal="#464744"
      box(strip(lo,hi,48),z+rail-45,z+rail,metal,"guard")
      if(level.guardType==="Solid")box(strip(lo,hi,90),z,z+rail-45,"#eee9dc","guard")
      else if(level.guardType==="Glass")box(strip(lo,hi,14),z,z+rail-45,"#82979c","guard")
      else {
        const n=Math.max(1,Math.ceil((hi-lo)/110))
        for(let i=0;i<=n;i++){
          const at=lo+(hi-lo)*i/n
          box(strip(at-10,at+10,20),z,z+rail-45,metal,"guard")
        }
      }
    }
    for(const message of warn)warnings.push(level.name+" · "+message)
  }
  return {boxes,warnings,datums}
}
