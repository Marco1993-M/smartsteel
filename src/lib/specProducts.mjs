import {exteriorFinishes} from "./exteriorFinishes.mjs"

// Office references describe the concept assembly, not verified supplier data.
export const starterProducts=[
  ...["horizontal","vertical","timber","seam"].map((finish,i)=>({id:"CL-0"+(i+1),layer:"cladding",name:exteriorFinishes[finish][0],finish})),
  {id:"RA-01",layer:"rails",name:"Top hat section",mm:38,unit:"m"},
  {id:"WR-01",layer:"wrap",name:"Tyvek Housewrap"},
  {id:"SH-01",layer:"board",name:"OSB",board:"OSB",mm:10},
  {id:"SH-02",layer:"board",name:"Shutterply",board:"Shutterply",mm:10},
  {id:"LS-01",layer:"frame",name:"Light steel stud",mm:89,unit:"m"},
  {id:"IN-01",layer:"insulation",name:"Cavity insulation"},
  {id:"LN-01",layer:"lining",name:"Gypsum plasterboard",mm:12}
].map(p=>({unit:"m²",...p,code:p.id,revision:1,starter:true}))

export function assignLayer(wall,id,product) {
  if(id==="cladding" || !wall.layers.some(l=>l.id===id) || (product && product.layer!==id))
    throw Error("Select a matching EW-01 layer.")
  const selected={...wall.products}
  if(product) selected[id]={...product}
  else delete selected[id]
  const next={...wall,products:selected}
  if(product){
    if(id==="board") next.board=product.board
    if(id==="insulation") next.insulation=product.name
    if(product.mm) next.layers=wall.layers.map(l=>l.id===id && l.mm!=null?{...l,mm:product.mm}:l)
  }
  return next
}

export function claddingSelection(finish,product,mm) {
  if(product && (product.layer!=="cladding" || product.finish!==finish))
    throw Error("Select a matching façade finish.")
  return {finish,mm:product?.mm??mm??null,product:product?{...product}:null}
}
