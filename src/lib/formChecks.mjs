import {library} from "./smartLayout.mjs"
import {solid} from "./freeform.mjs"
import {validateDeck} from "./formLevels.mjs"
import {groundOverlaps} from "./formStairs.mjs"

// Targets are transient drawing coordinates in mm. Never persist a review in the design.
export function formChecks({walls,spaces,rooms,tags,fits,links,exterior,roofs,level,report,wings,groundPlan}) {
  const issues=[]
  function add(group,message,target={}) {
    issues.push({group,message,...target})
  }
  if(!walls.length&&!level)add("Layout","Draw an exterior outline to start.",{panel:"draw"})
  walls.forEach((wall,i)=>{
    const open=[wall.a,wall.b].some(p=>!walls.some((other,j)=>i!==j&&
      ["x","y"].every(k=>(p[k]-other.a[k])*(p[k]-other.b[k])<=0)))
    if(open)add("Layout",`Wall ${i+1} · Review free end`,{wall:i,boxes:[solid(wall)]})
  })
  if(walls.length&&!spaces.length&&!issues.length)add("Layout","No enclosed rooms found.",{panel:"draw"})
  const target=i=>({room:i,boxes:spaces[i]?.cells})
  rooms.forEach(({name},i)=>{
    const tag=tags[i],fit=fits[i],space=spaces[i]
    const here=target(i)
    if(!tag?.kind)add("Rooms",name+" · Assign a function",here)
    const sizes=tag?.kind!=="passage"&&library[tag?.kind]?.[2]?.map(n=>n*1000).sort((a,b)=>a-b)
    if(sizes&&[space.w,space.h].sort((a,b)=>a-b).some((n,j)=>n<sizes[j]))
      add("Rooms",name+" · Below compact size guide",here)
    if(!tag?.floor?.type)add("Finishes",name+" · Choose a floor finish",{...here,panel:"finish"})
    if(!fit)return
    const layout=fit.layout
    const notes=new Set(layout.warnings||[])
    if(layout.islandWarning)notes.add(layout.islandWarning)
    if(!layout.placement)notes.add("No furniture layout fits. Adjust the furniture or walls.")
    for(const note of notes)add("Furniture",name+" · "+note,{...here,panel:"furniture"})
  })
  for(const link of links.filter(l=>l.invalid)){
    const i=rooms.indexOf(link.sides[0])
    add("Connections",link.sides.map(s=>s.name).join(" / ")+" · Check opening width",{...target(i),connection:link.key,panel:"doors"})
  }
  for(const id of exterior.unplaced)add("Openings","Garage · Choose a smaller door or another wall",{...target(rooms.findIndex(r=>r.id===id)),panel:"opening"})
  for(const opening of exterior.invalid){
    const edge=exterior.walls.find(w=>w.key===opening.wall)
    add("Openings",opening.kind+" · Check wall and available space",{...target(rooms.indexOf(edge?.b)),opening,panel:"opening"})
  }
  if(!level){
    for(const message of roofs.warnings){
      const number=message.match(/(?:roof|link)\s+(\d+)/i)?.[1]
      const wing=number&&roofs.wings.find(w=>Number(w.number)===Number(number))
      add("Roof",message,{panel:"roof",key:wing?.key,boxes:wing?.cells})
    }
    return issues
  }
  const deck={panel:"level",boxes:level.deck?[level.deck]:[]}
  if(!report){
    add("Level",validateDeck(level,wings)||(level.type==="mezzanine"?"Draw the mezzanine floor.":"Enclose one rectangular upper wing for stair placement."),deck)
    return issues
  }
  const low=report.cells.filter(c=>c.low&&c.solid)
  if(low.length)add("Headroom",`${(report.area-report.usable).toFixed(2)} m² below the ${level.target} mm target`,{...deck,boxes:low})
  if(report.min<=0)add("Headroom","Floor intersects roof. Check level and roof heights.",deck)
  const stair=report.stair
  const steps={panel:"stairs",boxes:stair?.rectangles||deck.boxes}
  if(!stair)add("Staircase","Review access · No staircase placed",steps)
  else {
    for(const message of stair.warnings)add("Staircase",message,steps)
    const hits=groundOverlaps(stair,groundPlan)
    for(const name of new Set(hits.map(h=>h.name))){
      const below=hits.filter(h=>h.name===name).map(h=>h.box)
      add("Staircase","Ground floor overlap · "+name,{...steps,below,boxes:[...steps.boxes,stair.approach]})
    }
  }
  report.rails.forEach(({vertical,line,lo,hi,id},i)=>{
    if(level.noRail?.includes(id))add("Balustrades",`B${i+1} · Review unguarded edge`,{panel:"guards",boxes:[vertical?
      {x:line-50,y:lo,w:100,h:hi-lo}:{x:lo,y:line-50,w:hi-lo,h:100}]})
  })
  if(report.rails.length&&level.guardHeight<1000)add("Balustrades","Review guard height below 1,000 mm.",{...deck,panel:"guards"})
  return issues
}
