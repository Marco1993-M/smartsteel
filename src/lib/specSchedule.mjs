// Concept templates. Measurement bases describe future takeoff inputs, not priced quantities.
export const assemblies=[
  ["FL-01","Concrete slab",1,[
    ["subbase","Sub-base","Prepared footprint","m²"],
    ["dpm","Moisture barrier","Slab footprint","m²"],
    ["concrete","Concrete","Slab volume","m³"],
    ["reinforcement","Reinforcement","Engineer’s schedule","kg"]]],
  ["IW-01","Internal partition",4,[
    ["stud","Partition framing","Partition runs","m"],
    ["insulation","Cavity insulation","Net partition area","m²"],
    ["lining","Wall lining","Each finished face","m²"]]],
  ["RF-01","Pitched roof",3,[
    ["truss","Roof structure","Supplier package","each"],
    ["underlay","Roof underlay","Sloped roof area","m²"],
    ["insulation","Insulation","Insulated roof area","m²"],
    ["roofSkin","Roof covering","Sloped area by covering","m²"],
    ["flashing","Roof flashings","Ridges and edges","m"]]],
  ["RF-02","Low-slope roof",3,[
    ["deck","Roof support","Supplier package","each"],
    ["insulation","Insulation","Insulated roof area","m²"],
    ["roofSkin","Roof covering","Roof area by covering","m²"],
    ["waterproof","Waterproofing","Treated surface","m²"],
    ["coping","Parapet coping","Exposed parapet runs","m"]]],
  ["CL-01","Ceiling",4,[
    ["brandering","Ceiling support","Support runs","m"],
    ["ceiling","Ceiling board","Lined ceiling area","m²"],
    ["paint","Ceiling coating","Painted surface","m²"]]],
  ["WD-01","Windows & external doors",5,[
    ["externalFrame","Frame system","Framed openings","each"],
    ["glass","Glazing","Glazed area","m²"],
    ["externalHardware","External hardware","Hardware sets","each"]]],
  ["ID-01","Internal doors",5,[
    ["leaf","Door leaf","Leaves","each"],
    ["jamb","Door frame","Door openings","each"],
    ["hardware","Ironmongery","Hardware sets","each"]]]
].map(([code,name,group,rows])=>({code,name,group,layers:rows.map(([id,name,basis,unit])=>({id,name,basis,unit}))}))

export function roofAssembly(config){
  return ["Parapet","Flat"].includes(config.roof)?"RF-02":"RF-01"
}

export function editAssembly(spec,code,change){
  const template=assemblies.find(a=>a.code===code)
  const previous=spec.assemblies?.[code]??template
  const status=change.status??(previous.status==="Excluded"?"Excluded":"Draft")
  const next={...previous,...change,revision:(previous.revision??0)+1,status}
  return {...spec,assemblies:{...spec.assemblies,[code]:next}}
}

export const fields={
  wall:["Wall finish","Paint","Tile","Timber lining","Exposed","Other"],
  ceiling:["Ceiling","CL-01","Exposed structure","None","Other"],
  ceilingPaint:["Ceiling finish","Paint","Clear finish","Unfinished","None"],
  wet:["Wet area","Dry","Splashback","Shower zone","Full wet room"],
  waterproof:["Waterproofing","Floor only","Floor and wet walls","Full height","Other"],
  tile:["Wall tiling","None","Splashback","Half height","Full height","Other"]
}
export const fixtures={wc:"WC",basin:"Basin",shower:"Shower",bath:"Bath",sink:"Sink",fireplace:"Fireplace"}
export function roomSchedule(spec,tag,layout){
  const local=tag?.roomSpec??{}
  const values={...spec.roomDefaults,...local}
  const floor=tag?.floor??spec.floor
  const counts={}
  if(layout?.placement){
    if(layout.bathroom)for(const {kind,width} of layout.placement.fixtures){
      counts[kind]=(counts[kind]??0)+(kind==="basin"&&width>=1.2?2:1)
    }
    if(layout.kitchen)counts.sink=layout.placement.runs.flatMap(run=>run.modules).filter(m=>m.kind==="sink").length
    if(layout.social&&!layout.dining)counts.fireplace=layout.placement.pieces.filter(p=>p.kind==="focus"&&(p.name??layout.focus)==="Fireplace").length
  }
  const pending=[]
  if(!floor)pending.push("Floor")
  const wet=!!values.wet&&values.wet!=="Dry"
  if(!wet){
    delete values.waterproof
    delete values.tile
  }
  if(values.ceiling==="None")delete values.ceilingPaint
  for(const k of Object.keys(fields)){
    if(k==="ceilingPaint"&&(!values.ceiling||values.ceiling==="None"))continue
    if(["waterproof","tile"].includes(k)&&!wet)continue
    if(!values[k])pending.push(fields[k][0])
    if(values[k]==="Other"&&!local.notes?.trim())pending.push("Describe "+fields[k][0].toLowerCase()+" in room notes")
  }
  if(["bath","suiteBath","halfBaths"].includes(tag?.kind)&&values.wet==="Dry")pending.push("Check dry classification")
  if(values.ceiling==="CL-01"&&spec.assemblies?.["CL-01"]?.status==="Excluded")pending.push("CL-01 excluded from scope")
  if(values.wall==="Tile"&&values.tile==="None")pending.push("Tile finish conflicts with wall tiling")
  if(values.wet==="Dry"&&(counts.shower||local.fixtures?.shower||local.fixtures?.bath)&&!pending.includes("Check dry classification"))pending.push("Check dry classification")
  const fixtureKey=JSON.stringify([tag?.kind,counts])
  const checked=local.fixturesChecked===fixtureKey
  if(!checked)pending.push("Fixtures")
  if(!local.notes?.trim()&&Object.entries(counts).some(([k,v])=>local.fixtures?.[k]!=null&&local.fixtures[k]!==v))
    pending.push("Explain fixture differences in room notes")
  return {values,floor,counts,pending,wet,fixtureKey,checked,quantities:{...counts,...local.fixtures}}
}

// Keep the author's scope decision separate from checks on the saved selections.
export function layerChecks(layer,products){
  const p=layer.product
  if(!p)return layer.detail?.trim()?[]:["Material or scope missing"]
  const latest=products.find(item=>item.id===p.id)
  const checks=[]
  if(!latest)checks.push("Saved product absent from library")
  else if(latest.revision!==p.revision)checks.push("Check product revision")
  if(p.starter)checks.push("Confirm reference product")
  else if(p.status!=="Reviewed")checks.push("Product pending review")
  if(layer.unit&&p.unit!==layer.unit)checks.push("Check unit conversion")
  return checks
}

export function assemblyChecks(record,products){
  if(record.status==="Excluded")return record.notes?.trim()?[]:["Record reason for exclusion"]
  const checks=record.layers.flatMap(layer=>layerChecks(layer,products).map(issue=>layer.name+" · "+issue))
  if(record.status!=="Reviewed")checks.push("Scope pending review")
  return checks
}
