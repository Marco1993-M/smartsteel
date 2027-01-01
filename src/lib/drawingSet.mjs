export const sheetKey=image=>image.drawingKey||"ground"

export function drawingOptions(building) {
  const items=building.rows.filter(r=>r.net>0).map(r=>({
    key:r.id?"level-"+r.id:"ground",title:r.name+" plan",level:r.id,type:"plan"
  }))
  if(building.structure.roofs.wings.length){
    items.push({key:"roof",title:"Roof plan",type:"roof"})
    for(const face of ["Front","Rear","Left","Right"])items.push({key:face,title:face+" elevation",type:"elevation"})
    for(const view of ["Courtyard","Garage","Above"])items.push({key:view,title:"Smart 3D · "+view,type:"model"})
  }
  items.push({key:"areas",title:"Area schedule",type:"areas"})
  return items
}

export function sheetList(options,selected,pair) {
  const sheets=[]
  for(const item of options.filter(o=>selected.includes(o.key))){
    const last=sheets.at(-1)
    if(pair&&item.type==="elevation"&&last?.type==="elevation"&&last.members.length===1){
      last.members.push(item.key)
      last.key=last.members.join("-")
      last.title=last.members.join(" & ")+" elevations"
    }else sheets.push({...item,members:[item.key]})
  }
  return sheets
}

// Refresh matching drawings in place. Retain omitted sheets in Media, outside the PDF.
export function mergeDrawings(images,design,drawings) {
  const matching=images.filter(i=>i.designId===design.id)
  const next=drawings.map(({key,title,type,members,file,url})=>{
    const prior=matching.find(i=>sheetKey(i)===key)
    const caption=design.name+" · "+title
    return {id:prior?.id||crypto.randomUUID(),designId:design.id,drawingKey:key,members,
      designUpdated:design.updated??0,category:type==="plan"?"Floor plan":"Drawing",url,file,name:file.name,
      caption:prior&&prior.caption!==(prior.autoCaption??design.name)?prior.caption:caption,autoCaption:caption,include:true}
  })
  const result=[]
  let placed=false
  for(const img of images){
    if(img.designId!==design.id){result.push(img);continue}
    if(!placed){result.push(...next);placed=true}
    if(!next.some(i=>i.drawingKey===sheetKey(img)))result.push({...img,include:false})
  }
  if(!placed)result.push(...next)
  return result
}
