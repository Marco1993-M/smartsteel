// Pequeño work sections cross-referenced to PW371-A. 00 is a house section.
// The group names and assembly codes are internal, not standard clauses.
export const trades=[
  ["General",{"00":"Project particulars, scope and exclusions"}],
  ["Groundworks & foundations",{"01":"Earthworks","02":"Concrete works"}],
  ["Structure",{"03":"Masonry","04":"Structural timberwork","05":"Structural steelwork and light steel framing"}],
  ["Building envelope",{"06":"Insulation, sealants and seals","07":"Roof coverings and cladding","08":"Waterproofing"}],
  ["Interior finishes",{"09":"Ceilings, linings and partitions","11":"Plaster, screeds and toppings","12":"Tiling","13":"Floor coverings and wall linings","14":"Painting and paperhanging"}],
  ["Windows & doors",{"10":"Windows, doors and solar control","16":"Hardware","17":"Glazing"}],
  ["Joinery & equipment",{"15":"Furniture, equipment, stairs and metalwork"}],
  ["Services & external works",{"18":"Drainage, water, gas, fire equipment and plumbing","19":"Electrical works","20":"Mechanical works","21":"External works"}]
].map(([name,entries])=>({name,sections:Object.entries(entries).sort(([a],[b])=>a.localeCompare(b))}))

export const standardWall={
  code:"EW-01",revision:1,name:"Standard external wall",nominal:150,
  layers:[
    {id:"cladding",name:"Exterior cladding",trade:"07",note:"Finish and thickness by wing"},
    {id:"rails",name:"Top hat substructure",trade:"05 / 07",mm:38},
    {id:"wrap",name:"Tyvek Housewrap",trade:"06 / 07",note:"Membrane"},
    {id:"board",name:"Sheathing",trade:"05 / 07",mm:10},
    {id:"frame",name:"Light steel framing",trade:"05.5",mm:89},
    {id:"insulation",name:"Cavity insulation",trade:"06.1",note:"Within framing"},
    {id:"lining",name:"Gypsum plasterboard",trade:"09",mm:12}
  ]
}
export function wallCore(wall) {
  return wall.layers.reduce((sum,l)=>sum+(l.mm??0),0)
}
export function wallSchedule(wall,wing) {
  const {finish="horizontal",assembly,cladding}=wing.config
  const review=["stone","plaster"].includes(finish)
  const assigned=assembly??(review?"pending":wall.code)
  const mm=cladding?.finish===finish?cladding.mm:null
  const applied=assigned===wall.code
  return {assigned,applied,review,mm,total:applied && !review && mm>0?wallCore(wall)+mm:null}
}
