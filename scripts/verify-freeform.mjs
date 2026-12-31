import assert from "node:assert/strict"
import { removeRoom, enclosed, moveRun, valid, extendWalls } from "../src/lib/freeform.mjs"

const wall=(x,y,u,v,type="external")=>({a:{x,y},b:{x:u,y:v},type})
const outline=[wall(0,0,12000,0),wall(12000,0,12000,8000),
  wall(12000,8000,0,8000),wall(0,8000,0,0)]
assert.equal(enclosed(outline.slice(0,3)).length,0)
assert.equal(enclosed(outline)[0].area,11.85*7.85)
const divided=[...outline,wall(4000,0,4000,8000,"partition")]
assert.equal(enclosed(divided).length,2)
assert.equal(enclosed(moveRun(divided,4,1000))[0].w,4881.5)
assert.equal(enclosed(moveRun(divided,0,500))[1].h,7350)
assert.equal(moveRun(divided,4,8100),null)
assert.equal(moveRun([...divided,wall(6000,0,6000,8000,"partition")],4,3000),null)
assert.equal(valid([...outline,outline[0]]),false)
const elbow=[...outline.slice(0,2),wall(12000,8000,6000,8000),wall(6000,8000,6000,4000),
  wall(6000,4000,0,4000),wall(0,4000,0,0)]
assert.equal(enclosed(elbow).length,1)
assert.equal(enclosed(elbow)[0].rectangular,false)
assert.equal(enclosed(elbow)[0].area,69.0225)

import { fitSpace, matchRooms } from "../src/lib/freeformFurniture.mjs"
const rooms=enclosed(divided)
const tag={...rooms[0].anchor,kind:"main",furniture:{bed:"Queen",cupboard:2.4}}
const shifted=enclosed(moveRun(divided,4,-2200))
const mapped=matchRooms(rooms,[tag],shifted)
assert.equal(mapped[0].furniture.bed,"Queen")
assert.equal(mapped[1],undefined)
assert.equal(fitSpace(shifted[0],mapped[0]).layout.count,0)
assert.equal(fitSpace(rooms[0],tag).layout.length,2.4)
assert.equal(fitSpace(enclosed(elbow)[0],tag),null)
for(const [kind,w,h] of [["main",4000,4000],["bed",3500,3500],["bath",1750,3500],
  ["suiteBath",1750,4500],["halfBaths",1200,1800],["kitchens",4000,3000],
  ["dining",3500,3000],["living",5000,4000]]) {
  const {layout}=fitSpace({rectangular:true,w,h,anchor:{x:6000,y:3000}},{kind})
  assert.ok(layout.placement,kind)
}

const extended=extendWalls(outline,wall(12000,-7000,12000,6000))
assert.equal(extended.length,5)
assert.equal(extended[4].b.y,0)
assert.equal(extendWalls(outline,wall(12000,300,12000,6000)).length,4)
const adjacent=[...outline,wall(12000,0,18000,0),wall(18000,0,18000,6000),wall(18000,6000,12000,6000)]
assert.equal(enclosed(adjacent).length,2)

import { arrangeWing, offsetWing } from "../src/lib/wingLayout.mjs"
const control=[wall(0,5700,4500,5700),wall(4500,5700,4500,20400),wall(4500,20400,0,20400),
  wall(0,20400,0,5700),wall(4500,0,4500,5700),wall(4500,0,11500,0),
  wall(11500,0,11500,19000),wall(11500,19000,4500,19000)]
const [middle,left]=enclosed(control)
const moved=offsetWing(control,left,middle,2300)
const [fixedWing,shiftedWing]=enclosed(moved)
assert.equal(fixedWing.area,middle.area)
assert.equal(shiftedWing.anchor.y-left.anchor.y,900)
const short=arrangeWing(shiftedWing,["main","suiteBath","bed","bath","halfBaths","bath","bed"],1050,false)
assert.match(short.error,/1722/)
const proposal=arrangeWing(shiftedWing,["main","suiteBath","halfBaths","bath","bed"],1050,false)
assert.equal(enclosed(moved.concat(proposal.walls)).length,7)

import { connectRooms } from "../src/lib/freeformDoors.mjs"
import { contains } from "../src/lib/freeform.mjs"
const spaces=enclosed(moved.concat(proposal.walls))
const labels=spaces.map(s=>proposal.tags.find(t=>s.cells.some(c=>contains(c,t))))
const ids=spaces.map((_,i)=>String(i))
const result=connectRooms(spaces,labels,ids)
assert.equal(result.doors.filter(d=>d.swing).length,5)
assert.equal(result.doors.filter(d=>d.kind==="Open").length,1)
const ensuite=result.doors.filter(d=>d.sides.some(r=>r.type==="suiteBath"))
assert.equal(ensuite.length,1)
assert.ok(ensuite[0].sides.some(r=>r.type==="main"))
assert.ok(result.fits.filter(Boolean).every(f=>f.layout.placement))
assert.equal(connectRooms(spaces,labels,ids,{[ensuite[0].key]:{kind:"None"}}).doors.length,5)

import { roomEdges, resizeRoom } from "../src/lib/freeform.mjs"
const bathIndex=labels.findIndex(t=>t?.kind==="bath")
const finished=moved.concat(proposal.walls)
const bath=spaces[bathIndex]
const edges=roomEdges(finished,bath,"h")
assert.deepEqual(edges.map(e=>e.label),["Bottom","Top"])
const larger=enclosed(resizeRoom(finished,bath,"h",edges[0],2500))
assert.equal(larger[bathIndex].h,2500)
const revised=connectRooms(larger,labels,ids)
for(const test of [result,revised]) {
  for(const [type,angle] of [["main",270],["bed",0]]) {
    const plan=test.fits.find(f=>f?.room.type===type).layout.placement
    assert.equal(plan.wall.angle,90)
    assert.equal(plan.bic.wall.angle,angle)
  }
  assert.equal(test.rooms.find(r=>r.type==="halfBaths").h,1)
  assert.ok(test.fits.filter(Boolean).every(f=>f.layout.placement))
}
assert.equal(ensuite[0].position,1)
assert.equal(resizeRoom(finished,bath,"h",edges[0],9000),null)

const central=enclosed([wall(0,0,7000,0),wall(7000,0,7000,19000),
  wall(7000,19000,0,19000),wall(0,19000,0,0),
  ...[5600,9900,14800].map(y=>wall(0,y,7000,y,"partition"))])
const uses=["garage","kitchens","dining","living"]
const social=uses.map(kind=>({kind}))
const openPlan=connectRooms(central,social,uses)
assert.equal(openPlan.zones.length,2)
assert.equal(openPlan.doors.filter(d=>d.swing).length,1)
assert.equal(openPlan.doors.find(d=>d.swing).swing.id,"kitchens")
assert.ok(openPlan.fits.slice(1).every(f=>f.layout.placement))
assert.ok(Math.abs(openPlan.rooms.reduce((n,r)=>n+r.area,0)-6.85*(18.85-.087))<1e-6)
const dividedPlan=connectRooms(central,social,uses,{[openPlan.zones[0].key]:{kind:"None"}})
assert.equal(dividedPlan.zones.length,1)
for(const position of [0,.5,1]) {
  const adjusted=connectRooms(central,social,uses,{"garage:kitchens":{position}})
  assert.ok(adjusted.fits[1].layout.placement)
}

function testIsland(config) {
  const furnished=uses.map(kind=>({kind,furniture:kind==="kitchens"?config:undefined}))
  return connectRooms(central,furnished,uses).fits[1].layout
}
for(const shape of ["Island","L-shaped + island"]) {
  const standard=testIsland({shape}).placement.island
  assert.equal(standard.seats,3)
  assert.equal(standard.collision,false)
  const rotated=testIsland({shape,islandAngle:90,islandLength:2.4,islandDepth:1,stools:4}).placement.island
  assert.equal(rotated.box.w,1)
  assert.equal(rotated.box.h,2.4)
  assert.equal(rotated.seats,4)
  assert.equal(testIsland({shape,stools:0}).placement.island.seats,0)
  assert.equal(testIsland({shape,stools:4,islandLength:1.8}).placement.island.seats,3)
  assert.ok(testIsland({shape,islandLength:10}).islandWarning)
}

const withRooms=connectRooms(spaces,labels,ids,{},finished)
const perimeter=withRooms.exterior.walls
assert.ok(!perimeter.some(e=>e.b.type==="passage"))
const bedroomEdge=perimeter.find(e=>e.b.type==="bed" && e.side==="Left")
assert.ok(bedroomEdge)
const windowItem={id:"test",wall:bedroomEdge.key,kind:"Window",width:1200,height:900,sill:1200,panels:1,offset:250}
const exterior=connectRooms(spaces,labels,ids,{},finished,[windowItem,{...windowItem,id:"duplicate"}]).exterior
assert.equal(exterior.openings.length,1)
assert.equal(exterior.invalid[0].id,"duplicate")
assert.equal(exterior.doors.length,result.doors.length)

import { garageOpenings } from "../src/lib/freeformExterior.mjs"
const garage={id:"g",type:"garage"}
const front={b:garage,key:"g-Top",side:"Top",spans:[[0,6850]]}
const autoGarage=(edges,items=[])=>garageOpenings(edges,[garage],[{kind:"garage"}],[],items)
assert.equal(autoGarage([front]).automatic[0].offset,925)
assert.deepEqual(autoGarage([{...front,spans:[[0,4800]]}]).unplaced,["g"])
assert.deepEqual(autoGarage([front],[{wall:front.key,kind:"Window",offset:3000,width:600}]).unplaced,["g"])
assert.equal(autoGarage([front],[{wall:front.key,kind:"Sectional"}]).automatic.length,0)

import { furnish } from "../src/lib/bedroomFurniture.mjs"
const fullBic={cupboard:"full",headWall:90,bicWall:270}
for(const h of [5.1,4.2]) {
  const bedroom={type:"main",id:"main",x:0,y:0,w:4.35,h}
  const fit=furnish(bedroom,[],fullBic)
  assert.equal(fit.length,h)
  assert.equal(fit.placement.bic.box.h,h)
  const door={vertical:true,x:-.075,y:1,len:.9,thickness:.15,sides:[null,bedroom]}
  assert.equal(furnish(bedroom,[door],fullBic).placement,undefined)
}
assert.equal(openPlan.fits[0].layout.placement.positions.length,2)
for(const cars of [0,1,2,3]) {
  const tags=[{kind:"garage",furniture:{cars}},...social.slice(1)]
  const parked=connectRooms(central,tags,uses).fits[0].layout.placement
  assert.equal(parked?.positions.length,cars===3?undefined:cars)
}

import {takeoff,buildingDefaults} from "../src/lib/smartTakeoff.mjs"
const measure=(walls,tags=[],settings={},items=[],spec=buildingDefaults)=>{
  const spaces=enclosed(walls)
  const rooms=connectRooms(spaces,spaces.map((_,i)=>tags[i]),spaces.map((_,i)=>"r"+i),settings,walls,items)
  return takeoff({walls,spaces,...rooms},spec)
}
const nearQuantity=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+" != "+expected)
assert.equal(measure(outline.slice(1)),null)
const measured=measure(outline)
nearQuantity(measured.gross,12.15*8.15)
nearQuantity(measured.net,11.85*7.85)
nearQuantity(measured.perimeter,40.6)
nearQuantity(measured.lining,39.4*2.7)
nearQuantity(measured.roof,12.75*8.75/Math.cos(25*Math.PI/180))
nearQuantity(measure(outline,[],{},[],{...buildingDefaults,slab:150}).floor,measured.gross*.15)
const joined=measure(divided,[{kind:"living"},{kind:"dining"}])
nearQuantity(joined.net,measured.net)
nearQuantity(joined.lining,measured.lining)
const hinged=measure(divided,[],{"r0:r1":{kind:"Hinged",width:900}})
nearQuantity(hinged.lining,measure(divided).lining-2*.9*2.1)
const glazed=measure(outline,[],{},[{...windowItem,wall:"r0-Top",width:1200,height:900,offset:500}])
nearQuantity(glazed.cladding,measured.cladding-1.08)
nearQuantity(glazed.lining,measured.lining-1.08)
const stepped=measure([...outline,wall(12000,0,17000,0),wall(17000,0,17000,4000),wall(17000,4000,12000,4000)])
nearQuantity(stepped.gross,measured.gross+5*4.15)
nearQuantity(stepped.perimeter,50.6)
assert.ok(stepped.complex)

// An end bedroom can be drawn as a wing or partitioned off a longer shell.
for(const shell of [
  [...outline,wall(7900,0,7900,8000,"partition")],
  [...outline,wall(7900,0,7900,8000)]
]) {
  const spaces=enclosed(shell)
  const kept=removeRoom(shell,spaces,spaces.find(s=>s.anchor.x>7900))
  assert.equal(kept.length,4)
  assert(kept.every(w=>w.type==="external"))
  assert.equal(enclosed(kept)[0].w,7750)
  assert.equal(enclosed(shell).length,2)
}
