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

function projectFaces(data,axis,sign,x,y,wings) {
  const groups=new Map()
  for(const layer of Object.values(data)) {
    let i=0
    while(i<layer.length) {
      const {solidId,color,covering,roofKey,flue}=layer[i],points=[]
      const wing=roofKey==null?null:wings.find(w=>w.key===roofKey)
      const side=wing?.config.roof==="Gable" && (axis===0)===wing.vertical
      const start=side?(axis===0?wing.base.y:wing.base.x):0
      const end=side?start+(axis===0?wing.base.h:wing.base.w):0
      let depth=-Infinity
      while(i<layer.length&&layer[i].solidId===solidId) {
        for(const p of layer[i++].points) {
          depth=Math.max(depth,p[axis]*sign)
          // At a shared end the roof plan clips at the centreline.
          // Cover the outer half of the 150 mm gable in side projection.
          let u=p[2-axis]
          if(side && u===start) u-=75
          if(side && u===end) u+=75
          points.push([x(u),y(p[1])])
        }
      }
      const poly=hull(points)
      if(color==="#e5e1d9"||poly.length<3) continue
      // Roof cells are a takeoff subdivision. Paint the complete gable
      // silhouette in front of its infill, including at shared walls.
      const gable=wing?.config.roof==="Gable"
      if(gable) {
        const {base,rect}=wing
        const [k,size]=axis===2?["y","h"]:["x","w"]
        const front=r=>sign*r[k]+(sign>0?r[size]:0)
        depth=Math.max(front(base)+75,front(rect))+(color==="#d5d2ca"?2:1)
      }
      // The near roof slope is projected as a single face. Draw its flue
      // just in front of that face, leaving far-side pipes behind the ridge.
      if(flue){
        const host=wings.find(w=>w.key===flue.host)
        const k=axis===0?"x":"y",size=axis===0?"w":"h"
        if(host&&host.config.roof==="Gable"&&(axis===0)===host.vertical&&
          sign*(flue[k]-host.base[k]-host.base[size]/2)>=0)
          depth=sign*host.rect[k]+(sign>0?host.rect[size]:0)+3
      }
      const slope=gable ? (side?covering:"") : covering && color==="#f4f1e9" && Math.max(...poly.map(p=>p[1]))-Math.min(...poly.map(p=>p[1]))>Math.abs(y(200)-y(0)) ? covering : ""
      const finish=finishKey(layer[i-1].finish)
      const key=JSON.stringify([depth,color,slope,finish,roofKey])
      if(!groups.has(key)) groups.set(key,{color,flue,depth,d:"",shadow:"",slope,finish,wing})
      const group=groups.get(key)
      // A side-on ridge is one strip, even where roof cells meet.
      if(side && color==="#d5d2ca") {
        const u=poly.map(p=>p[0]),v=poly.map(p=>p[1])
        group.strips??=[]
        group.strips.push({left:Math.min(...u),right:Math.max(...u),top:Math.min(...v),bottom:Math.max(...v)})
      } else group.d+="M"+poly.join("L")+"Z"
      if(color==="#f4f1e9") {
        // Sweep the full roof edge down so the shadow starts at the soffit.
        const drop=Math.abs(y(170)-y(0))
        group.shadow+="M"+hull([...poly,...poly.map(([u,v])=>[u,v+drop])]).join("L")+"Z"
      }
    }
  }
  for(const group of groups.values()) {
    if(!group.strips) continue
    const runs=[]
    for(const strip of group.strips.sort((a,b)=>a.left-b.left)) {
      const last=runs.at(-1)
      if(last && strip.left<=last.right+1e-6) {
        last.right=Math.max(last.right,strip.right)
        last.top=Math.min(last.top,strip.top)
        last.bottom=Math.max(last.bottom,strip.bottom)
      } else runs.push(strip)
    }
    group.d=runs.map(({left,right,top,bottom})=>`M${left} ${top}H${right}V${bottom}H${left}Z`).join("")
  }
  return [...groups.values()].sort((a,b)=>a.depth-b.depth)
}

export default function ElevationDrawing({data,axis,sign,x,y,scale,left,right,zero,width,wings}) {
  const id=useId().replaceAll(":","")
  const hatch=(name)=>"url(#"+id+name+")"
  const groups=projectFaces(data,axis,sign,x,y,wings)
  const walls=groups.filter(g=>g.color==="#fffdf7")
  const near=Math.max(...walls.map(g=>g.depth))
  const far=Math.min(...walls.map(g=>g.depth))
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
    {groups.map(({color,d,slope,finish,depth,wing,shadow,flue},i)=>{
      const distance=Math.max(0,Math.min(1,(near-depth)/Math.max(1000,Math.min(7000,near-far))))
      const pen=1-.48*distance
      const grey=Math.round(36+119*distance)
      const line=`rgb(${grey},${grey},${grey})`
      // Stroke beneath the combined face so abutting wall cells read as one.
      if(color==="#fffdf7") return <g key={i} data-finish={finish}>
        <path d={d} stroke={line} strokeWidth={.9+3.6*pen} fill={wall}/>
        <path d={d} stroke={wall} strokeWidth=".9" fill={wall}/>
        {finish!=="plaster" && <path d={d} opacity={pen} fill={hatch(finish)}/>}
      </g>
      if(flue)return <path key={i} data-flue="" d={d} stroke={line} strokeWidth={1.1*pen} fill={color==="#777978"?"#aaa":color==="#242627"?"#444":"#686868"}/>
      const [fill,stroke,weight]=styles[color]??["#aaaaaa",ink,.65]
      if(color==="#f4f1e9") {
        const base=wing?.base
        const start=axis===2?base?.x:base?.y
        const end=start+(axis===2?base?.w:base?.h)
        const clip=id+"shadow"+i
        return <g key={i}>
          {base && <>
            <clipPath id={clip}><path d={walls.filter(g=>g.depth<=depth).map(g=>g.d).join("")}/></clipPath>
            <clipPath id={clip+"Width"}><rect x={Math.min(x(start-75),x(end+75))} width={(end-start+150)*scale} height="100%"/></clipPath>
            <g clipPath={hatch("shadow"+i+"Width")}>
              <path d={shadow} clipPath={hatch("shadow"+i)} fill="#222" opacity={.32*pen}/>
            </g>
          </>}
          <path d={d} fill={wall} stroke={line} strokeWidth={3.6*pen}/>
          <path d={d} fill={wall} stroke={wall} strokeWidth=".55"/>
          {["Standing seam","IBR"].includes(slope) && <path d={d} opacity={pen} fill={hatch(slope==="IBR"?"seams0":"seams1")}/>}
        </g>
      }
      return <path key={i} d={d} fill={fill} stroke={stroke===ink?line:stroke} strokeWidth={weight*pen}/>
    })}
    <path d={`M12 ${grade}H${Math.min(width-10,right+30)}`} stroke={ink} strokeWidth="3.2"/>
  </g>
}
