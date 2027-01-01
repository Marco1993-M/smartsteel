import {enclosed,contains} from "./freeform.mjs"

// Ignore internal partitions. Split stepped shells into continuous vertical bays.
function bays(shell) {
  const xs=[...new Set(shell.cells.flatMap(c=>[c.x,c.x+c.w]))].sort((a,b)=>a-b)
  const result=[]
  for(const x of xs.slice(0,-1)) {
    const runs=[]
    for(const c of shell.cells.filter(c=>c.x===x).sort((a,b)=>a.y-b.y)) {
      const last=runs.at(-1)
      if(last && last.y+last.h===c.y) last.h+=c.h
      else runs.push({...c})
    }
    for(const c of runs) {
      const prev=result.find(r=>r.x+r.w===x && r.y===c.y && r.h===c.h)
      if(prev) prev.w+=c.w
      else result.push(c)
    }
  }
  return result.map(r=>({x:r.x-75,y:r.y-75,w:r.w+150,h:r.h+150}))
}

// Match each stored roof to at most one footprint, independently of room order.
function hostKeys(outlines,hosts,rooms) {
  const pairs=[]
  for(const [key,old] of Object.entries(hosts)) for(const base of outlines) {
    const overlap=(k,size)=>Math.max(0,Math.min(base[k]+base[size],old[k]+old[size])-Math.max(base[k],old[k]))
    const area=overlap("x","w")*overlap("y","h")
    if(area) pairs.push({key,base,score:area/(base.w*base.h+old.w*old.h-area)})
  }
  const keys=new Map(),used=new Set()
  for(const {key,base} of pairs.sort((a,b)=>b.score-a.score)) {
    if(used.has(key)||keys.has(base)) continue
    keys.set(base,key)
    used.add(key)
  }
  for(const base of outlines) if(!keys.has(base)) {
    const room=rooms.find(r=>contains(base,{x:(r.x+r.w/2)*1000,y:(r.y+r.h/2)*1000}))
    let key=room?.id??[base.x,base.y].join(",")
    while(used.has(key)||Object.hasOwn(hosts,key)) key+="-new"
    keys.set(base,key)
    used.add(key)
  }
  return keys
}

export function rememberRoofs(spec,plan) {
  if(!spec?.roofs && !spec?.roofBreaks) return spec
  const roofHosts={...spec.roofHosts}
  for(const {parent,whole} of plan.wings) {
    if(spec.roofs?.[parent]||spec.roofBreaks?.[parent]) roofHosts[parent]=whole
    else delete roofHosts[parent]
  }
  return {...spec,roofHosts}
}

// Area between the gable slopes and a horizontal obstruction, in m².
function exposedTriangle(wing,lo,hi,obstruction=0) {
  const {vertical,base,rise}=wing
  const span=(vertical?base.w:base.h)+150
  const centre=(vertical?base.x:base.y)+(span-150)/2
  const height=rise-Math.max(0,obstruction-wing.config.height)
  if(height<=0) return 0
  const half=span/2*height/rise
  const integral=t=>{
    const v=Math.max(0,Math.min(2*half,t-centre+half))
    return height*(v<half?v*v/(2*half):half-(2*half-v)**2/(2*half))
  }
  return (integral(hi)-integral(lo))/1e6
}

export function roofPlan(walls,spec={},rooms=[]) {
  const shells=enclosed(walls.filter(w=>w.type==="external"))
  const outlines=shells.flatMap(bays).sort((a,b)=>a.x-b.x||a.y-b.y)
  const keys=hostKeys(outlines,spec.roofHosts??{},rooms)
  const warnings=new Set()
  const wings=outlines.flatMap(base=>{
    const key=keys.get(base)
    const split=spec.roofBreaks?.[key]
    const axis=split?.axis==="Vertical"?"x":"y",size=axis==="x"?"w":"h"
    const offset=split?.offset
    if(split && !(Number.isFinite(offset)&&offset>=800 && offset<=base[size]-800))
      warnings.add("A saved roof break no longer fits. Resize the wing or set a new split.")
    if(!(Number.isFinite(offset)&&offset>=800 && offset<=base[size]-800)) return [{key,base,parent:key,whole:base}]
    return [{key,base:{...base,[size]:offset},parent:key,whole:base,split},
      {key:key+":second",parent:key,whole:base,split,base:{...base,[axis]:base[axis]+offset,[size]:base[size]-offset}}]
  }).map(({base,key,parent,whole,split},i)=>{
    const config={fall:2,parapet:450,roof:spec.roof??"Gable",pitch:spec.pitch??25,ridge:spec.ridge??"Longest side",
      eave:spec.overhang??300,end:spec.overhang??300,height:spec.height??2700,
      finish:spec.finish,covering:spec.covering??"Standing seam",reverse:false,...spec.roofs?.[key]}
    for(const [field,min,max,fallback] of [["pitch",1,80,25],["height",1000,12000,2700],["parapet",100,2000,450],["fall",.5,10,2],["eave",0,3000,300],["end",0,3000,300]]) {
      if(!Number.isFinite(config[field])||config[field]<min||config[field]>max) {
        config[field]=fallback
        warnings.add("Invalid roof value. Check building defaults and roof settings.")
      }
    }
    if(!["Flat","Parapet","Gable","Hip","Mono-pitch"].includes(config.roof)) {
      config.roof="Gable"
      warnings.add("Unknown roof profile. Check the gable fallback.")
    }
    const {roof,ridge}=config
    const low=roof==="Parapet"
    if(low) {config.pitch=config.fall;config.eave=0;config.end=0}
    const {eave,end}=config
    const hip=roof==="Hip",flat=roof==="Flat"
    const vertical=hip||flat||ridge==="Longest side"?base.h>base.w:ridge==="Vertical"
    const sides={left:vertical||hip||flat?eave:end,right:vertical||hip||flat?eave:end,
      top:!vertical||hip||flat?eave:end,bottom:!vertical||hip||flat?eave:end}
    for(const side of Object.keys(sides)) {
      const value=config[side]
      if(low||value==null) continue
      if(Number.isFinite(value)&&value>=0&&value<=3000) sides[side]=value
      else warnings.add("Invalid overhang. Using the building default.")
    }
    const rect={x:base.x-75-sides.left,y:base.y-75-sides.top,
      w:base.w+150+sides.left+sides.right,h:base.h+150+sides.top+sides.bottom}
    const rad=flat?0:config.pitch*Math.PI/180
    const span=vertical?base.w:base.h
    const rise=Math.tan(rad)*(span+150)/(low||roof==="Mono-pitch"?1:2)
    return {base,sides,rect,key,parent,whole,split,config,vertical,number:String(i+1).padStart(2,"0"),rise,
      factor:1/Math.cos(rad),cells:[],outline:[],area:0}
  })
  // Partition the projected union. The host wing owns its footprint first,
  // then the larger roof takes precedence at intersecting overhangs.
  const cuts=(k,size)=>[...new Set(wings.flatMap(({base,rect})=>[base,rect].flatMap(r=>[r[k],r[k]+r[size]])))].sort((a,b)=>a-b)
  const xs=cuts("x","w"),ys=cuts("y","h")
  const priority=[...wings].sort((a,b)=>b.base.w*b.base.h-a.base.w*a.base.h)
  const totals={ridge:0,barge:0,gutter:0,coping:0,abutment:0,gable:0,shared:0}
  const junctions=[]
  const coverings={}
  // A recessed connector tucks under both eaves. Keep its deck below
  // the visible projection and terminate the coping at the wall faces.
  for(const link of wings.filter(w=>w.config.roof==="Parapet")) {
    const a=link.base
    for(const [k,s,n,t] of [["x","w","y","h"],["y","h","x","w"]]) {
      const ends=[false,true].map(far=>wings.find(w=>{
        const b=w.base
        return w.config.roof==="Gable" &&
          b[n]<=a[n] && b[n]+b[t]>=a[n]+a[t] &&
          (far?a[k]+a[s]===b[k]:a[k]===b[k]+b[s])
      }))
      if(!ends.every(Boolean)) continue
      link.bridge=k
      link.under=[]
      link.ends=ends.map(w=>w.key)
      totals.abutment+=2*a[t]/1000
      totals.coping+=2*(a[s]-150)/1000
      const faces=k==="x"?["right","left"]:["bottom","top"]
      if(ends.some((w,i)=>w.config.height-(w.vertical===(k==="x")?w.sides[faces[i]]*Math.tan(w.config.pitch*Math.PI/180):0)<link.config.height+link.rise+link.config.parapet+53))
        warnings.add("Check link "+link.number+" coping clearance below the gable eaves.")
    }
  }
  // The wall junction and the visible edge of the overhang are distinct.
  // Only project over a parapet when the lowest soffit clears its cap.
  for(const low of wings.filter(w=>w.config.roof==="Parapet"&&!w.bridge)) {
    const a=low.base,top=low.config.height+low.rise+low.config.parapet+53
    for(const high of wings.filter(w=>w.config.roof==="Gable")) {
      const b=high.base
      for(const [n,size,k,span] of [["x","w","y","h"],["y","h","x","w"]]) {
        const far=a[n]+a[size]===b[n]
        if(!far && b[n]+b[size]!==a[n])continue
        const lo=Math.max(a[k],b[k]),hi=Math.min(a[k]+a[span],b[k]+b[span])
        if(hi<=lo)continue
        const along=high.vertical===(n==="x")
        const side=n==="x"?(far?"left":"right"):(far?"top":"bottom")
        const slope=Math.tan(high.config.pitch*Math.PI/180)
        const reach=along?high.sides[side]:Math.max(0,b[k]-a[k],a[k]+a[span]-b[k]-b[span])
        const drop=along?reach:Math.min(reach,Math.max(high.sides[k==="x"?"left":"top"],high.sides[k==="x"?"right":"bottom"]))
        if(high.config.height-drop*slope<=top) {
          warnings.add("Check roof "+high.number+" soffit against roof "+low.number+" coping before extending the overhang.")
          continue
        }
        low.joins??=[]
        low.joins.push({n,far,lo,hi})
        low.ends??=[]
        low.ends.push(high.key)
        low.under??=[]
        totals.abutment+=(hi-lo)/1000
        if(along)warnings.add("Roof "+high.number+" falls toward roof "+low.number+". Review drainage at the shared edge.")
      }
    }
  }
  const grid=ys.slice(1).map((y,j)=>xs.slice(1).map((x,i)=>{
    const p={x:(x+xs[i])/2,y:(y+ys[j])/2}
    const owner=priority.find(w=>contains(w.base,p))||priority.find(w=>contains(w.rect,p))
    if(owner?.ends) {
      const above=priority.find(w=>owner.ends.includes(w.key)&&contains(w.rect,p))
      if(above) {
        owner.under.push({x:xs[i],y:ys[j],w:x-xs[i],h:y-ys[j]})
        return above
      }
    }
    return owner
  }))
  grid.forEach((row,j)=>row.forEach((wing,i)=>{
    if(!wing) return
    const x=xs[i],y=ys[j],r=xs[i+1],b=ys[j+1]
    wing.cells.push({x,y,w:r-x,h:b-y})
    wing.area+=(r-x)*(b-y)*wing.factor/1e6
    // Each interval on the visible outline has exactly one owner. An
    // adjoining roof interrupts that edge, even partway along a long eave.
    function edge(other,side,vertical,line,lo,hi) {
      if(other===wing) return
      const path=vertical?`M${line} ${lo}V${hi}`:`M${lo} ${line}H${hi}`
      const length=(hi-lo)/1000
      const {roof,reverse}=wing.config
      if(other) {
        if(side!=="right" && side!=="bottom") return
        if(wing.ends?.includes(other.key)||other.ends?.includes(wing.key)) {
          const upper=wing.config.roof==="Parapet"?other:wing
          upper.outline.push(path)
          if(upper.vertical===vertical) totals.gutter+=length
          else {
            totals.barge+=length*upper.factor
            totals.gable+=exposedTriangle(upper,lo,hi)
          }
          return
        }
        const first=wing.base,second=other.base
        const seam=vertical?first.x+first.w===line && second.x===line:first.y+first.h===line && second.y===line
        const within=vertical?lo>=Math.max(first.y,second.y)&&hi<=Math.min(first.y+first.h,second.y+second.h):
          lo>=Math.max(first.x,second.x)&&hi<=Math.min(first.x+first.w,second.x+second.w)
        const parapets=roof==="Parapet" && other.config.roof==="Parapet"
        const abutment=seam && within && !parapets && (roof==="Parapet" || other.config.roof==="Parapet" ||
          wing.config.height!==other.config.height)
        junctions.push({path,abutment})
        if(seam && within) {
          for(const [section,neighbour,firstSide] of [[wing,other,true],[other,wing,false]]) {
            const profile=section.config.roof
            if(profile==="Gable" && section.vertical!==vertical && neighbour.config.roof==="Parapet") {
              const top=neighbour.config.height+neighbour.rise+neighbour.config.parapet
              totals.gable+=exposedTriangle(section,lo,hi,top)
            }
            const monoFallsHere=profile==="Mono-pitch" && firstSide===(vertical?section.config.reverse:!section.config.reverse)
            if(profile==="Hip" || (vertical===section.vertical && (profile==="Gable"||monoFallsHere)))
              warnings.add("Roof "+section.number+" falls toward roof "+neighbour.number+". Review drainage at the shared edge.")
          }
        }
        if(abutment) totals.abutment+=length
        else if(seam && within) totals.shared+=length
        return
      }
      wing.outline.push(path)
      const along=vertical===wing.vertical
      if(roof==="Parapet") {if(!wing.bridge) totals.coping+=length}
      else if(roof==="Hip" || (roof==="Gable" && along)) totals.gutter+=length
      else if((roof==="Gable"||roof==="Mono-pitch")&&!along) totals.barge+=length*wing.factor
      else if(roof==="Mono-pitch" && side===(wing.vertical?(reverse?"right":"left"):(reverse?"top":"bottom"))) totals.gutter+=length
      if(roof==="Gable"&&!along) totals.gable+=exposedTriangle(wing,lo,hi)
    }
    edge(row[i-1],"left",true,x,y,b)
    edge(row[i+1],"right",true,r,y,b)
    edge(grid[j-1]?.[i],"top",false,y,x,r)
    edge(grid[j+1]?.[i],"bottom",false,b,x,r)
  }))
  for(const wing of wings) {
    const {config,vertical,rect,base}=wing
    coverings[config.covering]=(coverings[config.covering]||0)+wing.area
    if(!["Gable","Hip"].includes(config.roof)) continue
    const [k,n,w,h]=vertical?["y","x","h","w"]:["x","y","w","h"]
    const centre=base[n]+base[h]/2
    const inset=config.roof==="Hip"?(base[h]+150)/2:0
    const lo=inset?base[k]-75+inset:rect[k]
    const hi=inset?base[k]+base[w]+75-inset:rect[k]+rect[w]
    wing.ridgeStart=lo
    wing.ridgeEnd=hi
    for(const c of wing.cells) if(c[n]<=centre && centre<c[n]+c[h])
      totals.ridge+=Math.max(0,Math.min(hi,c[k]+c[w])-Math.max(lo,c[k]))/1000
  }
  return {wings,totals,coverings,junctions,warnings:[...warnings],area:wings.reduce((n,w)=>n+w.area,0),stepped:shells.length!==outlines.length}
}
