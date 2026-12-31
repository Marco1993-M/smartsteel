import {finishKey} from "../../lib/exteriorFinishes.mjs"
import {useId} from "react"

const ink="#242424", paper="#f6f4eb", wall="#ffffff"

// Each prism is convex. Project its silhouette once, dropping triangle edges.
function hull(points) {
  const sorted=points.sort(([a,b],[c,d])=>a-c||b-d)
  function chain(list) {
    const out=[]
    for(const p of list) {
      while(out.length>1) {
        const a=out.at(-2),b=out.at(-1)
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0])) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0,-1)
  }
  return [...chain(sorted),...chain(sorted.reverse())]
}

function projectFaces(data,axis,sign,x,y) {
  const groups=new Map()
  for(const layer of Object.values(data)) {
    let i=0
    while(i<layer.length) {
      const {solidId,color,covering}=layer[i],points=[]
      let depth=-Infinity
      while(i<layer.length&&layer[i].solidId===solidId) {
        for(const p of layer[i++].points) {
          depth=Math.max(depth,p[axis]*sign)
          points.push([x(p[2-axis]),y(p[1])])
        }
      }
      const poly=hull(points)
      if(color==="#e5e1d9"||poly.length<3) continue
      const slope=covering && color==="#f4f1e9" && Math.max(...poly.map(p=>p[1]))-Math.min(...poly.map(p=>p[1]))>Math.abs(y(200)-y(0)) ? covering : ""
      const finish=finishKey(layer[i-1].finish)
      const key=depth+"/"+color+"/"+slope+"/"+finish
      if(!groups.has(key)) groups.set(key,{color,depth,d:"",slope,finish})
      groups.get(key).d+="M"+poly.join("L")+"Z"
    }
  }
  return [...groups.values()].sort((a,b)=>a.depth-b.depth)
}

export default function ElevationDrawing({data,axis,sign,x,y,scale,left,right,zero,width}) {
  const id=useId().replaceAll(":","")
  const hatch=(name)=>"url(#"+id+name+")"
  const groups=projectFaces(data,axis,sign,x,y)
  const styles={
    "#82979c":["#c7c7c7",ink,.8], "#3c4142":["#aaaaaa",ink,.8],
    "#606464":["#dddddd",ink,.55], "#ad9379":["#ffffff",ink,1],
    "#a9a9a4":["#ffffff","#646464",.45], "#ece8df":[wall,ink,1.25],
    "#d8d2c5":["#aaaaaa",ink,.7], "#e5e1d9":["#999999","#999999",.25],
    "#f4f1e9":[wall,ink,1.4], "#d5d2ca":[wall,ink,1]
  }
  const pitch=Math.max(4,scale*180)
  const grade=y(Math.min(0,...data.body.filter(t=>t.color==="#d8d2c5").map(t=>t.points[0][1])))
  return <g data-elevation="" strokeLinejoin="round">
    <defs>
      <pattern id={id+"horizontal"} width="8" height={pitch} patternUnits="userSpaceOnUse" y={zero}>
        <path d="M0 .5H8" stroke="#888888" strokeWidth=".53"/>
      </pattern>
      {["vertical","seam","timber"].map((name,i)=>{
        const w=Math.max(4,scale*[180,420,120][i])
        return <pattern key={name} id={id+name} width={w} height="8" patternUnits="userSpaceOnUse">
          <path d="M1 0V8" stroke="#808080" strokeWidth={i===1?.9:.52}/>
          {i===1 && <path d="M3 0V8" stroke="#888888" strokeWidth=".45"/>}
        </pattern>
      })}
      <pattern id={id+"stone"} width={pitch*7} height={pitch*3} viewBox="0 0 70 30" patternUnits="userSpaceOnUse">
        <path d="M0 .3H70M0 9H35L36 19H70M0 19H36M18 0L17 9M51 0V9H35M6 9V19M23 9L24 19M62 0V19M13 19V30M36 19L35 30M58 19V30" fill="none" stroke="#888888" strokeWidth=".65"/>
      </pattern>
      {["IBR","Standing seam"].map((name,i)=><pattern key={name} id={id+"seams"+i} width={Math.max(4,scale*(i?420:180))} height="8" patternUnits="userSpaceOnUse">
        <path d="M1 0V8" stroke="#888888" strokeWidth=".65"/>
      </pattern>)}
      <pattern id={id+"trees"} width="6" height="4" patternUnits="userSpaceOnUse">
        <path d="M0 1H6" stroke="#cccccc" strokeWidth=".8"/>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={paper}/>
    {[0,1].map(row=>{
      const span=right-left+60
      const pts=Array.from({length:401},(_,i)=>{
        const t=i/400
        const h=2500+1250*Math.sin(17*t+row*3)+770*Math.sin(65*t)+420*Math.cos(132*t+row)+300*Math.sin(422*t)
        return [left-30+t*span,Math.max(48,grade-(h+(row?200:1600))*scale)]
      })
      return <path key={row} d={"M"+(left-30)+" "+grade+"L"+pts.join("L")+"V"+grade+"Z"} fill={row?"#e6e6e6":hatch("trees")}/>
    })}
    {groups.map(({color,d,slope,finish},i)=>{
      // Stroke beneath the combined face so abutting wall cells read as one.
      if(color==="#fffdf7") return <g key={i} data-finish={finish}>
        <path d={d} stroke={ink} strokeWidth="4" fill={wall}/>
        <path d={d} stroke={wall} strokeWidth=".9" fill={wall}/>
        {finish!=="plaster" && <path d={d} fill={hatch(finish)}/>}
      </g>
      const [fill,stroke,weight]=styles[color]??["#aaaaaa",ink,.65]
      if(color==="#f4f1e9") return <g key={i}>
        <path d={d} transform={`translate(0 ${scale*170})`} fill="#262626" opacity=".32"/>
        <path d={d} fill={wall} stroke={ink} strokeWidth="1.6"/>
        {slope && ["Standing seam","IBR"].includes(slope) && <path d={d} fill={hatch(slope==="IBR"?"seams0":"seams1")}/>}
      </g>
      return <path key={i} d={d} fill={fill} stroke={stroke} strokeWidth={weight}/>
    })}
    <path d={`M12 ${grade}H${Math.min(width-10,right+30)}`} stroke={ink} strokeWidth="3.2"/>
  </g>
}
