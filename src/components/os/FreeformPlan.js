import {buildingSchedule} from "../../lib/buildingSchedule.mjs"
import BuildingAreas from "./BuildingAreas"
import {StairDrawing,StairPanel} from "./StairTools"
import {stairLayout,stairFloor,groundConflicts,stairSnap} from "../../lib/formStairs.mjs"
import {LevelPanel,Underlay,LevelProof} from "./LevelTools"
import {newLevel,withLevel,rectangle,envelope,validateDeck,deckReport} from "../../lib/formLevels.mjs"
import WingActions from "./WingActions"
import {perimeter,swapRooms} from "../../lib/formMoves.mjs"
import {standardWall} from "../../lib/smartSpec.mjs"
import {reopenReviews} from "../../lib/specReadiness.mjs"
import SmartSpec from "./SmartSpec"
import dynamic from "next/dynamic"
import Elevations from "./Elevations"
import {RoofDrawing,RoofPanel} from "./RoofPlan"
import {roofPlan,rememberRoofs} from "../../lib/roofPlan.mjs"
import LoungeControls from "./LoungeControls"
import {captureLounge,manualLayout,position,focalPosition} from "../../lib/manualLounge.mjs"
import PresentationWalls from "./PresentationWalls"
import {planStyle,penSet,pens,planWidthMM} from "../../lib/drawingStandard.mjs"
import {FloorLayer,FloorControls} from "./FloorFinishes"
import {SmartChecks,Section,CheckOverlay} from "./SmartChecks"
import {Lock,Unlock,ListChecks} from "lucide-react"
import SmartTakeoff,{BuildingProperties} from "./SmartTakeoff"
import { buildingDefaults } from "../../lib/smartTakeoff.mjs"
import FreeformDimensions from "./FreeformDimensions"
import { OpeningEditor, OpeningLayer } from "./PlanOpenings"
import WingTools from "./WingTools"
import { wing } from "../../lib/wingLayout.mjs"
import { FurnitureControls, FurnitureDrawing } from "./RoomFurniture"
import { DoorLayer, ConnectionEditor } from "./FreeformDoors"
import { connectRooms } from "../../lib/freeformDoors.mjs"
import { matchRooms } from "../../lib/freeformFurniture.mjs"
import { useMemo, useRef, useState } from "react"
import {conceptPaper} from "../../lib/pequenoConcept"
import { fittedView, usePlanView } from "./usePlanView"
import { Layers, Ruler, DoorOpen, Hand, Maximize2, Minimize2, Plus, Minus, BedDouble, Scan, MousePointer2, Pencil, SplitSquareHorizontal, Undo2, Redo2, Trash2 } from "lucide-react"
import { library as roomLibrary } from "../../lib/smartLayout.mjs"
import { removeRoom, along, contains, enclosed, lengthOf, moveRun, solid, extendWalls, roomEdges, resizeRoom } from "../../lib/freeform.mjs"

const SmartModel=dynamic(()=>import("./SmartModel"),{ssr:false,loading:()=><p className="py-12 text-center text-sm">Preparing Smart 3D…</p>})

function PlanTag({room,space,scale}) {
  const name=room.name.toUpperCase()
  const rotated=space.h>space.w && space.w<2600
  const span=rotated?space.h:space.w
  const size=Math.min(215*scale,span*.87/(name.length*.78))
  return <g fontFamily="Arial, sans-serif" fontSize={size} stroke={conceptPaper} strokeWidth={size*.2}>
    <text y={-size*.22} fontWeight="600" letterSpacing={size*.09} fill="#d44825">{name}</text>
    <text y={size*1.12} fontFamily="monospace" fontSize={size*.88} fill="#55554e">{room.area.toFixed(2)} m²</text>
  </g>
}

const library={passage:["Passage","Circulation"],...roomLibrary}
const ink="#24313a",orange="#ff5b36"
const tools=[["external","Exterior",Pencil],["partition","Partition",SplitSquareHorizontal],["select","Select",MousePointer2]]
const directions={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
const button="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-semibold hover:bg-white aria-pressed:bg-white aria-pressed:text-[#ab3218] aria-pressed:shadow-sm disabled:opacity-30"
const field="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm"
const area=n=>Number(n.toFixed(2))+" m²"
function point(e) {
  const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse())
  return {x,y}
}
function snap(p,walls) {
  const result={}
  for(const k of ["x","y"]) {
    const coords=walls.flatMap(w=>[w.a[k],w.b[k]])
    const near=coords.sort((a,b)=>Math.abs(a-p[k])-Math.abs(b-p[k]))[0]
    result[k]=Math.abs(near-p[k])<180?near:Math.round(p[k]/100)*100
  }
  return result
}
function direction(a,b) {
  const dx=b.x-a.x,dy=b.y-a.y
  return Math.abs(dx)>=Math.abs(dy)?[Math.sign(dx)||1,0]:[0,Math.sign(dy)]
}
function Wall({wall,active,scale}) {
  const {x,y,w,h}=solid(wall),v=along(wall)==="y"
  return <g data-free-wall={wall.type}>
    <rect x={x} y={y} width={w} height={h} fill={active?orange:ink}/>
    {active && <text transform={`translate(${x+w/2} ${y+h/2}) rotate(${v?-90:0})`} textAnchor="middle"
      y={-100-110*scale} fontSize={305*scale} fill={active?"#ab3218":ink} stroke="white" strokeWidth={75*scale} paintOrder="stroke">{lengthOf(wall)}</text>}
  </g>
}
function RoomSize({walls,space,finished,apply}) {
  const [edges,setEdges]=useState({})
  return <div className="space-y-2">
    {["w","h"].map(axis=>{
      const dimension=Math.round(finished[axis]*2000)/2
      const choices=roomEdges(walls,space,axis)
      const edge=choices.find(e=>e.sign===edges[axis])||choices[0]
      const name=axis==="w"?"Clear width":"Clear depth"
      return <div key={axis}>
        <label className="block">{name} · mm
          <input className={field} key={dimension} type="number" step=".5" disabled={!edge}
            defaultValue={dimension} onKeyDown={e=>{
              if(e.key==="Escape") e.target.value=dimension
              if(e.key==="Enter" || e.key==="Escape") e.target.blur()
            }} onBlur={e=>{
              const n=e.target.valueAsNumber
              e.target.value=dimension
              if(n!==dimension) apply(resizeRoom(walls,space,axis,edge,n-dimension+space[axis]))
            }}/>
        </label>
        {choices.length>1?<select aria-label={name+" moving partition"} className={field} value={edge.sign}
          onChange={e=>setEdges({...edges,[axis]:Number(e.target.value)})}>
          {choices.map(c=><option key={c.sign} value={c.sign}>Move {c.label.toLowerCase()} partition</option>)}
        </select>:edge && <p>Moves the {edge.label.toLowerCase()} partition</p>}
      </div>
    })}
  </div>
}

export default function FreeformPlan({initial,onSave,print=false,printLevel="",printBuilding,specMode=false,designName,catalog,saveCatalog}) {
  const [history,setHistory]=useState(()=>[initial || {walls:[],tags:[],spec:buildingDefaults}])
  const [index,setIndex]=useState(0)
  const [mode,modeTo]=useState(initial?.walls.length?"select":"external")
  const [start,setStart]=useState(null)
  const [cursor,hover]=useState(null)
  const [dir,aim]=useState([1,0])
  const [length,type]=useState("")
  const [selected,select]=useState(null)
  const [room,pick]=useState(null)
  const [error,tell]=useState("")
  const [ghost,show]=useState(null)
  const [drop,setDrop]=useState(null)
  const drag=useRef(null)
  const root=history[index]
  const [active,activate]=useState(print?printLevel:initial?.previewLevel??"")
  const [review,setReview]=useState(false)
  const [focusIssue,setIssue]=useState(null)
  const [panel,setPanel]=useState("")
  const [locked,lock]=useState(false)
  const [tool,setTool]=useState("")
  const [underlay,toggle]=useState(true)
  const [preview,drawPreview]=useState(null)
  const level=!specMode&&root.levels?.find(l=>l.id===active)
  const saved=level||root,walls=ghost||saved.walls
  const guides=level?[...root.walls,...walls]:walls
  const wings=useMemo(()=>{
    if(!level)return []
    if(level.type!=="storey")return envelope(root)
    return envelope(level).map(w=>({...w,config:{...w.config,height:w.config.height+level.ffl}}))
  },[root,level])
  const [snapStairs,setSnapStairs]=useState(true)
  const [snapMessage,snapStatus]=useState("")
  const [dragStair,moveStair]=useState(null)
  const currentLevel=useMemo(()=>stairFloor(dragStair&&level?{...level,stair:dragStair}:level,wings),[dragStair,level,wings])
  const report=useMemo(()=>currentLevel?.deck?deckReport(currentLevel,wings):null,[currentLevel,wings])
  const groundPlan=useMemo(()=>{
    if(!level)return null
    const lower=enclosed(root.walls)
    return connectRooms(lower,lower.map(s=>root.tags.find(t=>s.cells.some(c=>contains(c,t)))),
      lower.map((_,i)=>root.ids?.[i]?.id??"room"+i),root.connections,root.walls,root.openings)
  },[root,level])
  const camera=usePlanView(guides)
  const {view,hand,expanded}=camera
  const [model,setModel]=useState(print?0:initial?.previewElevations?3:initial?.previewModel?4:0)
  const [roof,setRoof]=useState(!print && !!initial?.previewRoof)
  const [roofKey,selectRoof]=useState("")
  const [presentation,present]=useState(print)
  const scale=presentation?fittedView(guides).scale:view.scale
  const paperMM=24000*scale/planWidthMM
  const [floors,toggleFloors]=useState(initial?.display?.floors??true)
  const [furniture,toggleFurniture]=useState(initial?.display?.furniture??true)
  const [clearances,toggleClearances]=useState(!print && !!initial?.display?.clearances)
  const spaces=useMemo(()=>enclosed(walls),[walls])
  const tags=useMemo(()=>ghost?matchRooms(enclosed(saved.walls),saved.tags,spaces):
    spaces.map(s=>saved.tags.find(t=>s.cells.some(c=>contains(c,t)))),[spaces,saved,ghost])
  const [dimensions,setDimensions]=useState(initial?.display?.dimensions??true)
  function persist(plan,changes={}) {
    const edited={...plan,display:{dimensions,furniture,floors,clearances,...changes}}
    onSave?.(level?withLevel(root,edited):edited)
  }
  const [editing,setEditing]=useState(false)
  const [draft,edit]=useState(null)
  const [movingOpening,slide]=useState(null)

  const [connection,choose]=useState("")
  const [piece,setPiece]=useState(0)
  const [previewPieces,previewLounge]=useState(null)
  const [movingIsland,moveIsland]=useState(null)
  const [movingDoor,previewDoor]=useState(null)
  const identities=useMemo(()=>saved.ids??enclosed(saved.walls).map((s,i)=>({...s.anchor,id:"room"+i})),[saved])
  const ids=useMemo(()=>ghost?matchRooms(enclosed(saved.walls),identities,spaces).map((t,i)=>t?.id??"temp"+i):
    identities.map(t=>t.id),[identities,saved,spaces,ghost])
  const {fits,rooms,links,doors,zones,exterior}=useMemo(()=>{
    const settings={...saved.connections}
    if(movingDoor) settings[movingDoor.key]={...settings[movingDoor.key],position:movingDoor.position}
    const current=movingIsland?tags.map((t,i)=>i===movingIsland.i?
      {...t,furniture:{...t.furniture,islandPoint:movingIsland.point}}:t):tags
    const stored=saved.openings||[]
    const openings=movingOpening?[...stored.filter(o=>o.id!==movingOpening.opening.id),movingOpening.opening]:stored
    const plan=connectRooms(spaces,current,ids,settings,walls,openings)
    plan.fits.forEach((fit,i)=>{
      const items=previewPieces?.i===i?previewPieces.items:current[i]?.furniture?.pieces
      if(!fit || fit.room.type!=="living" || !items) return
      const dining=plan.fits.filter(f=>f?.layout.dining && f.layout.placement).map(f=>f.layout.placement.access)
      fit.layout=manualLayout(fit.room,items,plan.exterior.doors,plan.exterior.openings,dining)
    })
    return plan
  },[spaces,tags,ids,saved,movingDoor,movingIsland,walls,movingOpening,previewPieces])
  const items=[...(saved.openings||[]),...exterior.automatic]
  function saveOpenings(next) {
    const labels=saved.tags.map(t=>{
      const id="garage-"+ids[tags.indexOf(t)]
      return t.kind==="garage" && items.some(o=>o.id===id) && !next.some(o=>o.id===id)
        ? {...t,omitGarageDoor:true}:t
    })
    commit(walls,labels,saved.connections,next.filter(o=>!exterior.automatic.includes(o)))
    edit(null)
  }
  function adjustDoor(d,patch) {
    const settings={...saved.connections}
    if(patch) settings[d.key]={...settings[d.key],...patch}
    else delete settings[d.key]
    commit(walls,saved.tags,settings)
  }
  const roofs=useMemo(()=>roofPlan(walls,saved.spec,rooms),[walls,saved.spec,rooms])
  const building=useMemo(()=>print||specMode?null:buildingSchedule(root),[root,print,specMode])
  const {structure,interior,issues=[]}=building??{}
  const scheduled=(printBuilding??building)?.rows.find(r=>r.id===(level?.id||""))
  const netRoom=i=>!ghost&&level&&scheduled?.roomAreas[i]!=null?scheduled.roomAreas[i]:rooms[i].area
  const activeRoof=roofs.wings.find(w=>w.key===roofKey)??roofs.wings[0]
  function splitRoof(split) {
    const spec=saved.spec??buildingDefaults
    const roofBreaks={...spec.roofBreaks}
    const overrides={...spec.roofs}
    const key=activeRoof.parent
    if(split) {
      roofBreaks[key]=split
      if(!activeRoof.split) overrides[key+":second"]={...overrides[key]}
    } else {
      delete roofBreaks[key]
      delete overrides[key+":second"]
      selectRoof(key)
    }
    commit(saved.walls,saved.tags,saved.connections,saved.openings,{...spec,roofBreaks,roofs:overrides})
  }
  function changeRoof(patch,key=activeRoof.key) {
    const spec=saved.spec??buildingDefaults
    const overrides={...spec.roofs}
    if(patch) {
      const values={...overrides[key],...patch}
      overrides[key]=Object.fromEntries(Object.entries(values).filter(([,v])=>v!=null))
    }
    else if(overrides[key]) {
      const {finish,assembly,cladding}=overrides[key]
      overrides[key]=Object.fromEntries(Object.entries({finish,assembly,cladding}).filter(([,v])=>v!=null))
      if(!Object.keys(overrides[key]).length) delete overrides[key]
    }
    else delete overrides[key]
    commit(saved.walls,saved.tags,saved.connections,saved.openings,{...spec,roofs:overrides})
  }
  const layout=fits[room]?.layout
  function adjustFurniture(patch) {
    const tag=tags[room]
    commit(walls,saved.tags.map(t=>t===tag?{...t,furniture:{...t.furniture,index:0,...patch}}:t))
  }
  const chosen=spaces[room],kind=tags[room]?.kind
  const group=new Set(rooms[room]?[rooms[room]]:[])
  for(const r of group) for(const d of doors) {
    if(["Zone","Open"].includes(d.kind) && d.sides.includes(r)) d.sides.forEach(side=>group.add(side))
  }
  function setFloor(floor,all) {
    const labels=spaces.flatMap((space,i)=>{
      const tag=tags[i]
      if(i!==room && !(all && group.has(rooms[i]))) return tag?[tag]:[]
      return tag || floor?[{...space.anchor,...tag,floor}]:[]
    })
    commit(walls,labels)
  }
  const wall=walls[selected]
  const distance=length?Number(length):start&&cursor?Math.abs(dir[0]?cursor.x-start.x:cursor.y-start.y):0
  const target=start && {x:start.x+dir[0]*distance,y:start.y+dir[1]*distance}
  function stop() {
    setIssue(null);setPanel("");setReview(false)
    snapStatus("");moveStair(null);setTool("");drawPreview(null);setDrop(null);edit(null);setEditing(false);choose("");setStart(null);type("");tell("");pick(null);select(null);show(null);drag.current=null
  }
  function commit(next,labels=saved.tags,connections=saved.connections,openings=saved.openings,spec=saved.spec) {
    if(specMode && !spec?.wallAssembly) spec={...buildingDefaults,...spec,wallAssembly:standardWall}
    const after=enclosed(next)
    const old=matchRooms(enclosed(saved.walls),identities,after)
    const ids=after.map((s,i)=>old[i]||{...s.anchor,id:crypto.randomUUID()})
    if(spec?.roofs || spec?.roofBreaks) {
      const prior=next===walls?roofs:roofPlan(saved.walls,saved.spec,identities.map(t=>({id:t.id,x:t.x/1000,y:t.y/1000,w:0,h:0})))
      spec=rememberRoofs(spec,prior)
      if(next!==saved.walls) spec=rememberRoofs(spec,roofPlan(next,spec))
    }
    record({walls:next,tags:labels,ids,connections,openings,spec})
  }
  const plan={...saved,ids:identities}
  const hostWing=chosen&&(roofs.wings.find(w=>contains(w.base,chosen.anchor))??roofs.wings.find(w=>contains(w.whole,chosen.anchor)))
  const host=hostWing?.parent
  function applyMove(build) {
    try {
      const result=build()
      stop()
      record(result)
    } catch(error) {tell(error.message)}
  }
  function record(result) {
    const edited={...saved,...result,display:{dimensions,furniture,floors,clearances}}
    push(level?withLevel(root,edited):edited)
  }
  function push(result) {
    result=reopenReviews(root,result)
    setIssue(null)
    const entries=[...history.slice(0,index+1),result].slice(-80)
    onSave?.(result)
    setHistory(entries);setIndex(entries.length-1);tell("")
  }
  function switchLevel(id) {
    stop();modeTo("select");setModel(0);setRoof(false);camera.setHand(false);activate(id)
    if(presentation)camera.fitTo(id?[...root.walls,...(root.levels.find(l=>l.id===id)?.walls??[])]:root.walls)
  }
  function addLevel(type) {
    const levels=root.levels??[]
    const highest=Math.max(0,...levels.map(l=>l.ffl))
    const ffl=type==="mezzanine"&&!levels.some(l=>l.ffl===2700)?2700:highest+3000
    const item=newLevel(type,ffl,crypto.randomUUID())
    if(type==="storey"&&levels.some(l=>l.type==="storey"))item.name="Upper floor "+(levels.filter(l=>l.type==="storey").length+1)
    if(levels.some(l=>l.name===item.name))item.name+=" "+(levels.length+1)
    present(false);push(withLevel(root,item));switchLevel(item.id);camera.fit()
    if(type==="mezzanine")setTool("Floor")
  }
  function updateLevel(patch) {
    const next={...level,...patch}
    if(patch.thickness)next.spec={...next.spec,slab:patch.thickness}
    if(next.ffl<=next.thickness||root.levels.some(l=>l.id!==next.id&&l.ffl===next.ffl))return tell("Choose a distinct FFL above the floor thickness.")
    const issue=validateDeck(next,wings)
    if(issue&&(patch.deck||patch.voids))return tell(issue)
    record(next)
    if(patch.deck||patch.voids)setTool("")
  }
  function change(next) {
    commit(next,matchRooms(enclosed(saved.walls),saved.tags,enclosed(next)).filter(Boolean))
  }
  function draw(b) {
    const next=extendWalls(walls,{a:start,b,type:mode})
    if(!Number.isInteger(b.x)||!Number.isInteger(b.y)||!next) return tell("Use whole millimetres, at least 150 mm, and snap to the existing wall.")
    if(next.length===walls.length) {
      setStart(b);hover(b);type("");tell("Following the existing wall.")
      return
    }
    const closed=spaces.length<enclosed(next).length
    change(next);type("");setStart(closed?null:b);hover(b)
    if(closed) {modeTo("select");pick(null)}
  }
  function down(e) {
    if(!e.isPrimary || camera.begin(e) || e.button!==0) return
    e.currentTarget.focus({preventScroll:true})
    if(editing) return
    setIssue(null);setReview(false);setPanel("")
    const p=point(e),q=snap(p,guides)
    if(level?.stair&&mode==="select"&&!tool&&e.target.closest("[data-stair]")) {
      snapStatus("");pick(null);select(null);setPanel("stairs")
      if(locked)return
      drag.current={id:e.pointerId,stair:level.stair,origin:p,find:snapStairs?stairSnap(currentLevel,wings,groundPlan):null}
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if(level&&tool) {
      drag.current={id:e.pointerId,deck:q}
      e.currentTarget.setPointerCapture(e.pointerId)
      tell("");return
    }
    tell("")
    if(mode!=="select") {
      if(!start) {setStart(q);hover(q);return}
      const [x,y]=direction(start,q)
      draw(length?target:{x:x?q.x:start.x,y:y?q.y:start.y})
      return
    }
    choose("")
    if(e.target.closest("[data-room-move]")) {
      drag.current={source:room,id:e.pointerId}
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if(furniture) for(const [i,fit] of fits.entries()) {
      if(!fit?.layout.manual) continue
      const pieces=fit.layout.placement.pieces
      const j=pieces.findLastIndex(item=>contains(item.box,{x:p.x/1000,y:p.y/1000}))
      if(j<0) continue
      select(null);pick(i);setPiece(j)
      setPanel("furniture")
      if(locked)return
      drag.current={id:e.pointerId,lounge:i,j,items:pieces.map(({box,transform,...item})=>item),origin:p}
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    const kitchen=furniture?fits.findIndex(f=>{
      const island=f?.layout.placement?.island
      if(!island?.length) return false
      const {box,angle,seats}=island
      const extra=seats?.43:0
      return contains({x:box.x-(angle===90?extra:0),y:box.y-(angle===180?extra:0),
        w:box.w+(angle%180?extra:0),h:box.h+(angle%180?0:extra)},{x:p.x/1000,y:p.y/1000})
    }):-1
    if(kitchen>=0) {
      const island=fits[kitchen].layout.placement.island
      select(null);pick(kitchen)
      setPanel("furniture")
      if(locked)return
      drag.current={kitchen,id:e.pointerId,x:island.cx-rooms[kitchen].x-p.x/1000,y:island.cy-rooms[kitchen].y-p.y/1000}
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    const i=walls.findIndex(w=>{
      const r=solid(w),m=145*scale
      return contains({x:r.x-m,y:r.y-m,w:r.w+2*m,h:r.h+2*m},p)
    })
    select(i<0?null:i)
    const hit=i<0?spaces.findIndex(s=>s.cells.some(c=>contains(c,p))):null
    if(hit===-1) camera.begin(e,true)
    pick(hit<0?null:hit)
    if(i<0||locked) return
    const n=along(walls[i])==="x"?"y":"x"
    drag.current={i,n,origin:p[n],id:e.pointerId}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e) {
    if(camera.move(e) || hand) return
    const p=point(e),d=drag.current
    if(d && d.id===e.pointerId) {
      if(d.stair) {
        const shift=k=>Math.round((d.stair[k]+p[k]-d.origin[k])/50)*50
        const target={...d.stair,x:shift("x"),y:shift("y")}
        d.next=d.find&&!e.altKey?d.find(target):target
        snapStatus(d.next?"":"No fit found. Rotate the stair or adjust the floor or roof.")
        moveStair(d.next);return
      }
      if(d.deck) {
        d.shape=rectangle(d.deck,snap(p,guides))
        drawPreview(d.shape);return
      }
      if(d.source!=null) {
        d.to=spaces.findIndex(s=>s.cells.some(c=>contains(c,p)))
        setDrop(d.to)
        return
      }
      if(d.lounge!=null) {
        const snap=value=>Math.round(value*20)/20
        d.next=d.items.map((item,j)=>j===d.j?position(rooms[d.lounge],item,
          snap(item.x+(p.x-d.origin.x)/1000),snap(item.y+(p.y-d.origin.y)/1000)):item)
        previewLounge({i:d.lounge,items:d.next})
        return
      }
      if(d.kitchen!=null) {
        d.point={x:Math.round((d.x+p.x/1000)*20)/20,y:Math.round((d.y+p.y/1000)*20)/20}
        moveIsland({i:d.kitchen,point:d.point})
        return
      }
      const delta=Math.round((p[d.n]-d.origin)/100)*100
      d.next=delta?moveRun(saved.walls,d.i,delta):null
      show(d.next);tell(delta&&!d.next?"Move would break a junction or overlap another wall.":"")
    } else if(mode!=="select") {
      const q=snap(p,guides)
      hover(q)
      if(start && !length) aim(direction(start,q))
    }
  }
  function end(e) {
    camera.end(e)
    const d=drag.current
    if(!d || d.id!==e.pointerId) return
    drag.current=null;show(null)
    if(d.stair) {
      moveStair(null)
      if(e.type==="pointerup"&&d.next)updateLevel({stair:d.next})
      return
    }
    if(d.deck) {
      drawPreview(null)
      if(e.type==="pointerup"&&d.shape)updateLevel(tool==="Floor"?{deck:d.shape}:{voids:[...level.voids,d.shape]})
      return
    }
    if(d.source!=null) {
      setDrop(null)
      if(e.type==="pointerup" && d.to!=null && d.to!==d.source)
        applyMove(()=>swapRooms(plan,d.source,d.to))
      return
    }
    if(d.lounge!=null) {
      previewLounge(null)
      if(e.type==="pointerup" && d.next) commit(walls,saved.tags.map(t=>t===tags[d.lounge]?
        {...t,furniture:{...t.furniture,pieces:d.next}}:t))
      return
    }
    if(d.kitchen!=null) {
      moveIsland(null)
      const i=d.kitchen,island=fits[i].layout.placement.island
      if(e.type==="pointerup" && d.point && island) {
        if(island.collision) return tell("Keep the island clear of cabinets and doorways.")
        const islandPoint={x:island.cx-rooms[i].x,y:island.cy-rooms[i].y}
        commit(walls,saved.tags.map(t=>t===tags[i]?{...t,furniture:{...t.furniture,islandPoint}}:t))
      }
      return
    }
    if(e.type==="pointerup" && d.next) change(d.next)
  }
  function remove() {
    if(wall) {change(walls.filter((_,i)=>i!==selected));stop();return}
    if(!chosen || editing || presentation) return
    const next=removeRoom(walls,spaces,chosen)
    if(!next) return tell("This room cannot be removed without affecting another space. Select a shared wall to merge rooms instead.")
    if(!window.confirm("Remove "+rooms[room].name+" and its exterior walls? Shared walls will stay. You can undo this.")) return
    const id=ids[room]
    const connections=Object.fromEntries(Object.entries(saved.connections||{}).filter(([key])=>!key.split(":").includes(id)))
    const openings=(saved.openings||[]).filter(o=>!o.wall.startsWith(id+"-"))
    const labels=matchRooms(spaces,saved.tags.filter(t=>t!==tags[room]),enclosed(next)).filter(Boolean)
    commit(next,labels,connections,openings)
    stop()
  }
  function key(e) {
    if(e.key==="Escape") {previewLounge(null);stop();return}
    if(mode==="select" && ["Backspace","Delete"].includes(e.key)) {
      e.preventDefault()
      if(layout?.manual && furniture && !editing) {
        const config=tags[room].furniture
        if(config.pieces[piece]) {
          adjustFurniture({pieces:config.pieces.filter((_,j)=>j!==piece),index:config.index})
          setPiece(0)
        }
      } else remove()
      return
    }
    if(!start&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&e.target.tagName.toLowerCase()==="svg"){
      const k=e.key.toLowerCase()
      if(["v","h","f","c","l","o"].includes(k)){
        e.preventDefault()
        if(k==="f")return camera.fit()
        if(k==="l")return lock(!locked)
        if(k==="c")return setReview(!review)
        stop();modeTo("select");camera.setHand(k==="h");setEditing(k==="o")
        return
      }
    }
    if(!start) return
    if(directions[e.key]) {e.preventDefault();aim(directions[e.key])}
    else if(e.key==="Enter") {e.preventDefault();draw(target)}
    else if(e.target.tagName!=="INPUT" && /^\d$/.test(e.key)) type((length+e.key).slice(0,6))
    else if(e.target.tagName!=="INPUT" && e.key==="Backspace") {e.preventDefault();type(length.slice(0,-1))}
  }
  const options=Object.entries(library).filter(([,v])=>v[1]!=="Outdoor")
  const sizes=kind && kind!=="passage" && library[kind][2].map(n=>n*1000).sort((a,b)=>a-b)
  const dims=chosen && [chosen.w,chosen.h].sort((a,b)=>a-b)
  const warning=sizes && (dims[0]<sizes[0] || dims[1]<sizes[1])
  const effectiveTags=useMemo(()=>tags.map(t=>t?.floor || !saved.spec?.floor?t:{...t,floor:saved.spec.floor}),[tags,saved.spec])
  if(specMode) return <SmartSpec {...{designName,walls,spaces,rooms,doors,exterior,tags,effectiveTags,roofs,changeRoof,catalog,saveCatalog}}
    spec={{...buildingDefaults,...saved.spec}}
    update={spec=>commit(saved.walls,saved.tags,saved.connections,saved.openings,spec)}
    fits={fits} changeRoom={(i,patch)=>{
      const next=saved.tags.filter(t=>t!==tags[i])
      if(tags[i]||patch.floor||patch.roomSpec) next.push({...spaces[i].anchor,...tags[i],...patch})
      commit(saved.walls,next)
    }}/>
  const idle=!editing&&mode==="select"&&!chosen&&!wall
  function inspect(issue) {
    stop();modeTo("select");camera.setHand(false)
    if(issue.levelId!=null)activate(issue.levelId)
    setPanel(issue.panel||"");setIssue(issue.message?issue:null)
    setRoof(issue.panel==="roof")
    if(issue.panel==="roof")selectRoof(issue.key||"")
    else if(issue.panel==="opening"){setEditing(true);edit(issue.opening||null)}
    else if(issue.panel==="draw")modeTo("external")
    else if(issue.room>=0){pick(issue.room);choose(issue.connection||"")}
    else if(issue.wall!=null)select(issue.wall)
    if(issue.panel==="furniture")toggleFurniture(true)
    if(issue.boxes?.length)camera.fitTo([...issue.boxes,...(issue.below||[])].flatMap(perimeter))
    else camera.fitTo([...root.walls,...(root.levels?.find(l=>l.id===issue.levelId)?.walls??[])])
    camera.svg.current?.focus({preventScroll:true})
    requestAnimationFrame(()=>camera.svg.current?.scrollIntoView({block:"nearest"}))
  }
  const drawing=<svg ref={camera.svg} style={{...(presentation?penSet(paperMM):{}),height:expanded?"calc(100dvh - 130px)":undefined,backgroundColor:presentation||roof?conceptPaper:undefined}} tabIndex={0} role="application" aria-label={print?"Plan proof":roof?"Roof plan drawing":"Smart Form drawing"} viewBox={`${view.x} ${view.y} ${24000*view.scale} ${16000*view.scale}`}
          className={`${presentation?"pequeno-proof":""} block w-full ${presentation?"":"min-w-[610px]"} touch-none select-none outline-offset-[-2px] focus:outline-slate-200 ${hand||presentation?"cursor-grab active:cursor-grabbing":mode==="select"?"cursor-pointer":"cursor-crosshair"}`}
          onPointerDown={roof?e=>camera.begin(e,e.target===e.currentTarget):presentation?e=>camera.begin(e,true):down} onPointerMove={roof||presentation?camera.move:move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={roof||presentation?undefined:key}>
          {model?null:roof?<><style>{planStyle}</style>
            <g className="pequeno-proof" style={penSet(paperMM)}><FreeformDimensions walls={walls} scale={scale} presentation/></g>
            <RoofDrawing plan={roofs} active={activeRoof} select={key=>{setIssue(null);selectRoof(key)}} scale={scale} hand={hand}/>
          </>:<>
          {presentation && <><style>{planStyle}</style>{!print && <rect x={view.x} y={view.y} width={24000*view.scale} height={16000*view.scale} fill={conceptPaper}/>}</>}
          {!presentation && <><defs><pattern id="metreDots" width="1000" height="1000" patternUnits="userSpaceOnUse"><circle cx="500" cy="500" r={21*scale} fill="#c3cdd6"/></pattern></defs>
          <rect x={view.x-24000*scale} y={view.y-16000*scale} width={72000*scale} height={48000*scale} fill="url(#metreDots)"/></>}
          {level&&presentation&&<LevelProof ground={root} level={currentLevel} {...{report,scale,floors}}/>}
          {level&&!presentation&&<Underlay ground={root} level={currentLevel} {...{underlay,scale,report,preview}}/>}
          {dimensions && <FreeformDimensions deck={presentation&&!!level?.deck} walls={presentation&&level?.deck?perimeter(level.deck):walls} scale={scale} presentation={presentation}/>}
          {!presentation && spaces.map((s,i)=><g key={i}>{s.cells.map((r,j)=><rect key={j} x={r.x} y={r.y} width={r.w} height={r.h} fill={room===i?"#ffede5":"#e5edf1"} opacity={level?.type==="mezzanine"?.4:1}/>)}</g>)}
          {!presentation && walls.map((w,i)=><Wall key={i} wall={w} active={!presentation && selected===i} scale={scale}/>)}
          <FloorLayer {...{spaces,rooms,presentation,doors}} tags={floors?effectiveTags:[]} pen={paperMM*pens.hatch}/>
          {spaces.map((s,i)=><g key={i} data-space={i}>
            {furniture && fits[i]?.layout.placement && <g transform="scale(1000)">
              <FurnitureDrawing layout={fits[i].layout} clearances={!presentation && clearances && (!chosen || room===i)}/>
            </g>}
          </g>)}
          {presentation?<PresentationWalls walls={walls} doors={doors} openings={exterior.openings}/>:<>
          <DoorLayer doors={doors} enabled={!locked && !tool && !presentation && !editing && !hand && mode==="select"} active={connection}
            preview={previewDoor} commit={adjustDoor} select={d=>{
              setReview(false);setIssue(null);setPanel("doors");select(null);choose(d.key);pick(rooms.indexOf(d.sides[d.side===-1?0:1]))
            }}/>
          <g transform="scale(1000)">
            <OpeningLayer plan={exterior}
              onSelect={!hand&&!tool&&mode==="select"?opening=>{stop();setEditing(true);edit(opening)}:null} edit={editing&&!hand?item=>{setReview(false);setIssue(null);edit(item)}:null} draft={draft} locked={[]}
              dragging={{enabled:!locked && !tool && !presentation && !hand && mode==="select",change:movingOpening,preview:slide,
                commit:({opening})=>saveOpenings([...items.filter(o=>o.id!==opening.id),opening])}}/>
          </g>
          </>}
          {!locked && !presentation && furniture && !editing && !hand && mode==="select" && fits.map((fit,i)=>{
            const island=fit?.layout.placement?.island
            if(!island?.length) return null
            return <rect key={i} transform={`translate(${island.cx*1000} ${island.cy*1000}) rotate(${island.angle})`}
              x={-island.length*500} y={-island.depth*500} width={island.length*1000}
              height={island.depth*1000+(island.seats?430:0)} fill="transparent" className="cursor-grab active:cursor-grabbing">
              <title>Drag island</title>
            </rect>
          })}
          {!presentation && furniture && mode==="select" && !editing && !hand && fits.map((fit,i)=>
            fit?.layout.manual && fit.layout.placement.pieces.map(({box},j)=>
              <rect key={i+"-"+j} data-piece={j} x={box.x*1000} y={box.y*1000} width={box.w*1000} height={box.h*1000}
                fill="transparent" stroke={i===room && j===piece?orange:"none"} strokeWidth={32*scale} className={locked?"cursor-pointer":"cursor-grab"}/>))}
          {level&&report&&<StairDrawing level={currentLevel} stair={report.stair} report={report} scale={scale} presentation={presentation} enabled={!presentation&&!editing&&!hand&&mode==="select"&&!tool}/>}
          {!level&&root.levels?.filter(l=>l.stair).map(l=>{
            const floor=stairFloor(l,l.type==="storey"?envelope(l):[])
            return floor.deck&&<StairDrawing key={l.id} level={l} stair={stairLayout(floor,l.type==="mezzanine"?roofs.wings:[])} lower presentation={presentation} scale={scale}/>
          })}
          {level&&tool&&<rect x={view.x} y={view.y} width={24000*scale} height={16000*scale} fill="transparent" className="cursor-crosshair"/>}
          {spaces.map((s,i)=><g key={i} pointerEvents="none" data-room-tag={i}
            transform={`translate(${s.anchor.x} ${s.anchor.y}) rotate(${s.h>s.w && s.w<2600?-90:0})`}
            fill={ink} stroke="white" strokeWidth={78*scale} strokeLinejoin="round" textAnchor="middle" paintOrder="stroke">
            {presentation?<PlanTag room={{...rooms[i],area:netRoom(i)}} space={s} scale={scale}/>:<>
            <text y={-45*scale} fontSize={320*scale} fontWeight="600">{rooms[i].name}</text>
            <text y={330*scale} fontSize={280*scale}>{area(netRoom(i))}</text></>}
          </g>)}
          {spaces[drop]?.cells.map((c,i)=><rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} fill={orange} opacity=".16" pointerEvents="none"/>)}
          {!locked && chosen && kind && !tags[room]?.link && !presentation && !hand && !editing && mode==="select" &&
            <g data-room-move="" className="cursor-grab" transform={`translate(${chosen.anchor.x} ${chosen.anchor.y}) scale(${scale})`}>
              <title>Drag to another room to swap functions, finishes and furniture</title>
              <rect x="-700" y="-1120" width="1400" height="540" rx="135" fill={orange}/>
              <text x="0" y="-770" fontSize="235" textAnchor="middle" fill="white">↔ Move</text>
            </g>}
          {!hand && start && distance>0 && <Wall wall={{type:mode,a:start,b:target}} active scale={scale}/>}
          {!presentation && !hand && mode!=="select" && (target||cursor) && <circle cx={(target||cursor).x} cy={(target||cursor).y} r={115*scale} fill={orange}/>}
          </>}
          {!presentation&&!model&&<CheckOverlay boxes={focusIssue?.boxes} below={focusIssue?.below} scale={scale}/>}
        </svg>
  if(print) return drawing
  return <div className={expanded?"fixed inset-0 z-[999] overflow-auto bg-white px-5 pb-4":""}>
    <div className="sticky top-0 z-20 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Drawing level" className="max-w-56 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-semibold" value={level?.id??""}
        onChange={e=>switchLevel(e.target.value)}>
        <option value="">Ground floor · ±0</option>
        {root.levels?.map(l=><option key={l.id} value={l.id}>{l.name} · +{l.ffl}</option>)}
      </select>
      <select aria-label="Add level" value="" className="rounded-lg bg-slate-50 p-2 text-xs font-semibold" onChange={e=>addLevel(e.target.value)}>
        <option value="" disabled>+ Level</option><option value="mezzanine">Mezzanine</option><option value="storey">Upper floor</option>
      </select>
      </div>
      <div role="group" aria-label="Drawing view" className="flex flex-wrap rounded-lg bg-slate-100 p-0.5">
        {[["Edit",0],["Presentation",2],["Roof Plan",1],["Elevations",3],["Smart 3D",4]].map(([label,i])=>level?.type==="mezzanine"&&i===1?null:<button key={label} type="button" className={button}
          aria-pressed={(model||(roof?1:presentation?2:0))===i} onClick={()=>{
            if((model||(roof?1:presentation?2:0))===i) return
            stop();camera.setHand(false);setRoof(i===1);present(i===2);setModel(i>=3?i:0)
            if(i) camera.fit()
          }}>{label}</button>)}
      </div>
      {!model&&!presentation&&<button className={button+" ml-auto border border-slate-200"} aria-pressed={review} aria-label={"Smart Checks · "+issues.length} onClick={()=>setReview(!review)}><ListChecks size={16}/>Smart Checks <span className={issues.length?"rounded-full bg-orange-100 px-2 text-orange-900":"rounded-full bg-slate-100 px-2"}>{issues.length}</span></button>}
      {!model && <>
      <div role="group" aria-label="Plan tools" className="flex w-full flex-wrap items-center gap-1 rounded-lg bg-slate-50 p-1">
      {!presentation && !roof && <>
      <div className="flex flex-wrap items-center gap-1">
      {level?.type==="mezzanine"&&["Floor","Void"].map(t=><button key={t} className={button} disabled={t==="Void"&&!level.deck} aria-pressed={!hand&&tool===t}
        onClick={()=>{stop();modeTo("select");camera.setHand(false);setTool(tool===t&&!hand?"":t)}}>{t==="Floor"&&level.deck?"Redraw":"Draw"} {t.toLowerCase()}</button>)}
      {tools.map(([id,name,Icon])=><button key={id} title={name} aria-label={name} className={button} aria-pressed={!tool && !editing && !hand && mode===id} onClick={()=>{stop();camera.setHand(false);modeTo(id)}}><Icon size={16}/><span className="inline">{name}</span></button>)}
      {!level&&<button className={button} onClick={()=>{stop();camera.setHand(false);modeTo("external");tell("Start on an existing wall or in open space. Draw back to a wall to close the wing.")}}><Plus size={15}/>New wing</button>}
      <button className={button} aria-pressed={editing} onClick={()=>{stop();modeTo("select");camera.setHand(false);setEditing(!editing)}}><DoorOpen size={16}/>Openings</button>
      <button className={button+" hover:text-red-700"} title={chosen?"Remove room":"Remove wall"} aria-label={chosen?"Remove room":"Remove wall"} disabled={editing || (!wall && !chosen)} onClick={remove}><Trash2 size={16}/></button>
      </div></>}
      {!roof && <details className="relative group" onKeyDown={e=>{if(e.key==="Escape") e.currentTarget.open=false}}
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open=false}}>
        <summary className={button+" cursor-pointer list-none group-open:bg-white [&::-webkit-details-marker]:hidden"}><Layers size={16}/>Layers</summary>
        <div className={`absolute top-full ${presentation?"left-0":"right-0"} z-10 mt-2 grid w-44 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-2 shadow-lg [&>button]:justify-start`}>
      <button className={button} aria-pressed={dimensions} onClick={()=>{setDimensions(!dimensions);persist(saved,{dimensions:!dimensions})}}><Ruler size={16}/>Dimensions</button>
      <button className={button} aria-pressed={furniture} onClick={()=>{toggleFurniture(!furniture);persist(saved,{furniture:!furniture})}}><BedDouble size={16}/>Furniture</button>
      <button className={button} aria-pressed={floors} onClick={()=>{toggleFloors(!floors);persist(saved,{floors:!floors})}}>Finishes</button>
      {!presentation && <button className={button} aria-pressed={clearances && furniture} onClick={()=>{persist(saved,{clearances:!clearances || !furniture,furniture:true});toggleClearances(!clearances || !furniture);toggleFurniture(true)}}><Scan size={16}/>Clearances</button>}
        </div>
      </details>}
      {!presentation&&!roof&&<button className={button} title="Lock canvas dragging (L)" aria-label="Lock dragging" aria-pressed={locked} onClick={()=>lock(!locked)}>{locked?<Lock size={15}/>:<Unlock size={15}/>}{locked&&"Drag locked"}</button>}
      <div className="ml-auto flex items-center border-l border-slate-200 pl-1">
        {!presentation && <button className={button} aria-label="Pan" aria-pressed={hand} onClick={()=>camera.setHand(!hand)}><Hand size={16}/></button>}
        <button className={button} aria-label="Zoom out" onClick={()=>camera.zoom(1.25)}><Minus size={16}/></button>
        <button className={button} onClick={camera.fit}>Fit</button>
        <button className={button} aria-label="Zoom in" onClick={()=>camera.zoom(.8)}><Plus size={16}/></button>
        <button className={button} aria-label={expanded?"Exit full screen":"Full screen"} onClick={()=>camera.expand(!expanded)}>{expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
        {!presentation && [-1,1].map(step=><button key={step} aria-label={step<0?"Undo Smart Form":"Redo Smart Form"} className={button}
          disabled={!history[index+step]} onClick={()=>{const next=history[index+step]
            switchLevel(next.levels?.some(l=>l.id===active)?active:next.levels?.find(l=>!root.levels?.some(r=>r.id===l.id))?.id??"")
            onSave?.(next);setIndex(index+step)}}>{step<0?<Undo2 size={16}/>:<Redo2 size={16}/>}</button>)}
      </div>
      </div></>}
    </div>
    {model===3 && <Elevations {...structure} {...{expanded,interior}} inspect={level?.type==="mezzanine"} expand={camera.expand}/>}
    {model===4 && <SmartModel {...structure} {...{expanded,interior}} inspect={level?.type==="mezzanine"} expand={camera.expand}/>}
    {!!model&&interior.warnings.map(w=><p key={w} className="text-xs text-orange-800">{w}</p>)}
    <div hidden={!!model}>
    {level&&presentation&&<div className="mt-3 text-xs font-semibold text-slate-600">{level.name} · FFL +{level.ffl} mm{scheduled&&" · "+scheduled.net.toFixed(2)+" m² net"}{!walls.length&&!report&&" · Draw a floor in Edit to preview this level."}</div>}
    {!model&&!presentation&&!roof&&<BuildingAreas building={building} active={level?.id||""} select={switchLevel}/>}
    {!level && !model && !presentation && !roof && <SmartTakeoff scoped {...{walls,spaces,rooms,doors,exterior}} tags={effectiveTags} spec={saved.spec}/>}
    <div className={presentation?"mt-4":"mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_270px]"}>
      <div className="min-w-0 overflow-auto rounded-xl border border-slate-200 [&>svg]:scroll-mt-52">
        {drawing}
      </div>
      {!presentation&&<aside className={(review?"order-first lg:order-none ":"")+"min-w-0 space-y-3 text-xs leading-5 text-slate-600"}>
      {review?<SmartChecks issues={issues} active={level?.id||""} name={root.levels?.length?"Whole building":"Ground floor"} inspect={inspect} close={()=>setReview(false)}/>:<>
      {focusIssue&&<div className="rounded-lg bg-orange-50 p-3 text-orange-900"><strong>{focusIssue.group}</strong><p>{focusIssue.message}</p>{focusIssue.below&&<p>Grey · obstacle below<br/>Orange · stair and approach</p>}
        <button className="mt-1 font-semibold underline" onClick={()=>setReview(true)}>Back to checks</button></div>}
      {roof?<RoofPanel plan={roofs} active={activeRoof} select={key=>{setIssue(null);selectRoof(key)}} update={changeRoof} splitRoof={splitRoof}/>:<div hidden={presentation} className="space-y-4 text-xs leading-5 text-slate-600">
        {idle&&level?.type==="storey"&&!report&&<p>Enclose a single rectangular upper wing to enable stairs from ground level.</p>}
        {idle&&!tool&&level&&report&&<Section title="Staircase & balustrades" key={level.id+panel} expanded={panel==="stairs"||panel==="guards"}><StairPanel guardsOpen={panel==="guards"} snapStairs={snapStairs} toggleSnap={v=>{setSnapStairs(v);snapStatus("")}} snapMessage={snapMessage} findFit={edgeOnly=>{
          const next=stairSnap(currentLevel,wings,groundPlan)(currentLevel.stair,edgeOnly)
          if(!next)return snapStatus(edgeOnly?"No clear approach at this edge. Rotate the stair or move the deck edge.":"No fit found. Rotate the stair or adjust the floor or roof.")
          stop();modeTo("select");camera.setHand(false);updateLevel({stair:next})
          snapStatus("Nearest position found. Check the warnings below.")
        }} level={currentLevel} report={report} stair={report.stair} conflicts={report.stair?groundConflicts(report.stair,groundPlan):[]} update={patch=>{stop();modeTo("select");camera.setHand(false);updateLevel(patch)}}/></Section>}
        {idle&&level&&<LevelPanel expanded={panel!=="stairs"&&panel!=="guards"} key={level.id+"-"+index} {...{level,report,tool,underlay,toggle,wings}} update={updateLevel}
          remove={()=>{if(window.confirm("Remove "+level.name+" and its drawing?")){push({...root,levels:root.levels.filter(l=>l!==level)});switchLevel("")}}}/>}
        {idle&&(!level||spaces.length>0)&&<div><h4 className="font-serif text-3xl text-slate-950">{area(scheduled?.net??0)}</h4>Net floor area · {spaces.length} spaces</div>}
        {idle&&!level&&<Section title="Building properties"><BuildingProperties compact spec={{...buildingDefaults,...saved.spec}} update={spec=>commit(walls,saved.tags,saved.connections,saved.openings,spec)}/></Section>}
        {idle&&dimensions&&<p>mm · Wall centres and overall outside dimensions</p>}
        {chosen&&!editing&&mode==="select"&&<h4 className="font-serif text-2xl text-slate-950">{rooms[room].name}</h4>}
        {editing?<OpeningEditor plan={exterior} items={items} draft={movingOpening?.opening||draft} edit={edit}
          commit={saveOpenings}/>:mode!=="select"?<>
          <p>Click to start, then click each corner. For exact lengths, point or use an arrow key, type millimetres and press Enter. Esc ends the run.</p>
          <label className="block">Wall length · centre line (mm)
            <input aria-label="Wall length" className={field} disabled={!start} inputMode="numeric" placeholder={String(distance||"")} value={length} onChange={e=>type(e.target.value.replace(/\D/g,"").slice(0,6))} onKeyDown={key}/>
          </label>
          <div className="flex gap-1">{Object.keys(directions).map((k,i)=><button key={k} disabled={!start} className={button} aria-label={k} aria-pressed={dir===directions[k]} onClick={()=>aim(directions[k])}>{"→←↑↓"[i]}</button>)}</div>
          <button disabled={!start} className={button} onClick={()=>draw(target)}>Add wall</button>
          <button className={button} onClick={stop}>Finish run</button>
        </>:chosen?<>
          <label>Room function<select className={field} value={kind||""} onChange={e=>{
            const next=saved.tags.filter(t=>t!==tags[room])
            const roomSpec=tags[room]?.roomSpec
            if(e.target.value || tags[room]?.floor || roomSpec) next.push({...chosen.anchor,kind:e.target.value||undefined,
              floor:tags[room]?.floor,roomSpec:roomSpec&&{...roomSpec,fixturesChecked:undefined}})
            commit(walls,next,saved.connections,(saved.openings||[]).filter(o=>o.id!=="garage-"+ids[room]))
          }}><option value="">Unassigned</option>{options.map(([id,v])=><option key={id} value={id}>{v[0]}</option>)}</select></label>
          <p>{chosen.rectangular?Math.round(rooms[room].w*1000)+" × "+Math.round(rooms[room].h*1000)+" mm clear":"Irregular room · Check clear widths"} · {area(netRoom(room))}</p>
          <button className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#ab3218] hover:underline" onClick={remove}><Trash2 size={14}/>Remove room</button>
          {!locked && kind && !tags[room]?.link && <p>Drag Move on the plan to swap room functions, finishes and furniture. Walls and openings stay in place.</p>}
          {host && <Section title="Wing & roof"><WingActions key={host+index} {...{host,plan,roofs,links}} apply={applyMove}/>
            {level?.type!=="mezzanine"&&<button className="font-semibold text-[#ab3218]" onClick={()=>inspect({panel:"roof",key:hostWing.key,boxes:[hostWing.whole]})}>Roof & wall height ↗</button>}
          </Section>}
          <Section key={"finish"+room+panel} title="Floor finish" expanded={panel==="finish"}><FloorControls defaultFloor={saved.spec?.floor} floor={tags[room]?.floor} update={setFloor} connected={group.size>1}/></Section>
          {zones.some(d=>d.sides.includes(rooms[room])) && <p>Open plan · Drag the dashed boundary to adjust the zones. Dimensions run to the dashed line.</p>}
          {chosen.rectangular && kind && <RoomSize key={ids[room]} walls={walls} space={chosen} finished={rooms[room]} apply={next=>{
            if(!next) return tell("Check the dimension and adjacent rooms. The partition must stay connected.")
            const after=enclosed(next)
            const selected=matchRooms(spaces,identities,after).findIndex(tag=>tag?.id===ids[room])
            if(selected<0 || after.some(s=>Math.min(s.w,s.h)<800 && !spaces.some(old=>old.w===s.w && old.h===s.h)))
              return tell("Keep at least 800 mm clear in adjoining rooms.")
            change(next);pick(selected)
          }}/>}
          {!kind && wing(chosen,walls) && <WingTools key={room+"-"+index} {...{walls,spaces,chosen}} apply={(next,newTags)=>{
            if(!newTags.length) change(next)
            else commit(next,[...saved.tags.filter(t=>t!==tags[room]),...newTags.map(t=>({...t,floor:tags[room]?.floor}))])
            stop()
          }}/>}
          {links.some(d=>d.sides.includes(rooms[room]))&&<Section key={"doors"+room+panel} title="Doors & connections" expanded={panel==="doors"}><ConnectionEditor links={links} room={rooms[room]} active={connection} choose={choose} commit={adjustDoor}/></Section>}
          {kind==="passage" && <p>{chosen.rectangular?"Clear passage width · "+dims[0]+" mm":"Check clear width at each turn."} Kept clear of automatic furniture.</p>}
          {kind && kind!=="passage" && !layout && <p>{chosen.rectangular?"No automatic furniture for this room type yet.":"Review this shape manually. Furniture requires a rectangular room."}</p>}
          {layout && furniture && <Section key={"furniture"+room+panel} title="Furniture" expanded={panel==="furniture"}>
            {layout.manual?<LoungeControls room={rooms[room]} layout={layout} index={piece} select={setPiece}
              save={pieces=>adjustFurniture({pieces,index:tags[room].furniture?.index??0})}/>:<>
              {kind==="living" && <button className={button+" border border-slate-200"} onClick={()=>{
                setPiece(0);adjustFurniture({pieces:captureLounge(rooms[room],layout),index:layout.index})
              }}>Arrange manually</button>}
              {kind==="living" && layout.focus==="Fireplace" && layout.placement &&
                <label className="block">Fireplace wall
                  <select className={button+" w-full"} value={layout.placement.wall.angle} onChange={e=>{
                    const angle=Number(e.target.value)
                    const index=layout.options.findIndex(o=>o.wall.angle===angle)
                    if(index>=0)return adjustFurniture({index})
                    // If the seating group cannot rotate, move only the fireplace.
                    const r=rooms[room],pieces=captureLounge(r,layout)
                    const j=pieces.findIndex(p=>p.kind==="focus")
                    const dining=fits.flatMap(f=>f?.layout?.dining&&f.layout.placement?[f.layout.placement.access]:[])
                    const manual=manualLayout(r,pieces,exterior.doors,exterior.openings,dining)
                    const fire=pieces[j]
                    pieces[j]=focalPosition(r,fire,angle,[...manual.zones,...manual.backing,
                      ...manual.placement.pieces.filter((_,i)=>i!==j).map(p=>p.box)])||
                      position(r,fire,r.w/2,r.h/2,angle)
                    setPiece(j)
                    adjustFurniture({pieces,index:layout.index})
                  }}>
                    {["Bottom","Left","Top","Right"].map((side,i)=><option key={side} value={90*i}>{side} wall</option>)}
                  </select>
                  <span className="text-xs">If seating cannot rotate, the fireplace moves separately in manual mode.</span>
                </label>}
              <FurnitureControls {...{layout,adjustFurniture,clearances}}/>
            </>}
            {clearances && <p>Checks cover furniture and fittings. Door positions affect placement. Check through routes separately.</p>}
          </Section>}
          {sizes && <p className={warning?"text-[#ab3218]":""}>{warning?"Below compact guide":"Compact guide"} · {sizes.join(" × ")} mm</p>}
        </>:<p>{wall?(wall.type==="external"?"Exterior":"Partition")+" · "+lengthOf(wall)+" mm. "+(locked?"Dragging locked.":"Drag across the wall to move it."):"Select an enclosed room to assign its function, or drag a wall to resize the plan."}</p>}
        {error && <p role="alert" className="text-[#ab3218]">{error}</p>}
        <Section title="Drawing help & shortcuts">
          <p>With the canvas focused · V Select · H Pan · F Fit · O Openings · C Smart Checks · L Lock dragging · Esc Cancel</p>
          <p>Drag lock protects existing positions on the canvas during this session. Property edits remain available.</p>
          Grid 1 m · Snap 100 mm<br/>Exterior 150 mm · Partition 87 mm
          <p className="mt-2">Scroll to zoom. Drag empty space in Select or Shift-drag anywhere to pan. Fit shows all wings.</p>
          <p className="mt-2">For a passage, enclose the strip with partitions and assign Passage under Room function.</p>
        </Section>
        {!onSave && <p>Local sketch · Kept while this page stays open.</p>}
      </div>}
      </>}
      </aside>}
    </div>
    </div>
  </div>
}
