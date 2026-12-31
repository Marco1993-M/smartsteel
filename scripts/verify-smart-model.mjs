import assert from "node:assert/strict"
import {smartModel,roofPlanes} from "../src/lib/smartModel.mjs"
import {roofPlan} from "../src/lib/roofPlan.mjs"

const edge=(x,y,u,v)=>({type:"external",a:{x,y},b:{x:u,y:v}})
const walls=[edge(0,0,7000,0),edge(7000,0,7000,12400),edge(0,12400,7000,12400),edge(0,0,0,12400)]
const window={vertical:false,x:3.5,y:0,len:1.2,opening:{kind:"Window",sill:900,height:1200,panels:2}}
const build=spec=>smartModel({walls,roofs:roofPlan(walls,spec),doors:[],exterior:{openings:[window]},spec})
const high=layer=>Math.max(...layer.flatMap(t=>t.points.map(p=>p[1])))
const first=build({pitch:25})
assert(high(build({pitch:35}).roof)>high(first.roof))
assert.equal(high(first.body),2700)
for(const roof of ["Gable","Hip","Flat","Mono-pitch","Parapet"]) {
  const spec={roof,pitch:25}
  const wing=roofPlan(walls,spec).wings[0]
  const centre=Math.min(...roofPlanes(wing).map(f=>f(3500,6200)))
  assert(Math.abs(centre-2700-wing.rise/(["Mono-pitch","Parapet"].includes(roof)?2:1))<1e-6)
  const layers=build(spec)
  for(const layer of Object.values(layers)) {
    assert(layer.length)
    assert(layer.every(t=>t.points.flat().every(Number.isFinite)))
  }
}
assert(first.body.some(t=>t.points.every(([x,y,z])=>x>=2900&&x<=4100&&y>=900&&y<=2100&&Math.abs(z)<=36)))

const {sliceSolids,sectionRange}=await import("../src/lib/modelSection.mjs")
const highSpec={height:3600,pitch:25}
const raised=build(highSpec)
const profile=sliceSolids(raised,2,6400)
assert(profile.length>2)
const top=Math.max(...profile.flat().map(p=>p[1]))
assert(Math.abs(top-(3600+3575*Math.tan(25*Math.PI/180)+155))<.001)
assert.equal(sliceSolids(raised,2,-2000).length,0)
const cut=sliceSolids(raised,0,3120)
assert(cut.some(poly=>poly.every(([z,y])=>Math.abs(z)<40&&y>=900&&y<=2100)))
assert(!cut.some(poly=>poly.some(([z,y])=>z===-75&&y===0)&&poly.some(([,y])=>y>900)))
const wings=roofPlan(walls,highSpec).wings
assert.deepEqual(sectionRange(wings,"Rear"),{axis:2,start:0,end:12400,sign:-1})
assert.deepEqual(sectionRange(wings,"Right"),{axis:0,start:0,end:7000,sign:1})

// The two sections of one footprint can have independent façade finishes.
const key=wings[0].key
const mixed=build({roofBreaks:{[key]:{axis:"Horizontal",offset:6000}},
  roofs:{[key]:{roof:"Parapet",finish:"stone"},[key+":second"]:{roof:"Gable",finish:"timber",height:3600}}})
for(const layer of [mixed.body,mixed.roof]) {
  assert(layer.some(t=>t.finish==="stone"))
  assert(layer.some(t=>t.finish==="timber"))
  assert(layer.every(t=>!t.finish||t.color==="#fffdf7"))
}
assert(mixed.body.filter(t=>t.finish==="stone").every(t=>t.points.every(p=>p[2]<=6000)))
assert(mixed.body.filter(t=>t.finish==="timber").every(t=>t.points.every(p=>p[2]>=6000)))
