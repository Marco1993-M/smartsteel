import {useState} from "react"
import {assemblies} from "../../lib/specSchedule.mjs"
import {standardWall} from "../../lib/smartSpec.mjs"
import {exteriorFinishes} from "../../lib/exteriorFinishes.mjs"
import {starterProducts} from "../../lib/specProducts.mjs"

const input="mt-1 block w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm text-slate-900"
const button="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-stone-50"
const layers=[...new Map([...standardWall.layers,...assemblies.flatMap(a=>a.layers)].map(l=>[l.id,l])).values()]
const layerName=id=>layers.find(l=>l.id===id)?.name
const label=p=>[p.code,p.name,p.mm?p.mm+" mm":null].filter(Boolean).join(" · ")

export function ProductSelect({products,layer,finish,selected,change,title}) {
  const choices=products.filter(p=>p.layer===layer && (!finish||p.finish===finish))
  const current=choices.find(p=>p.id===selected?.id)
  const old=selected && selected.revision!==current?.revision
  return <div className="min-w-0">
    <select aria-label={title} className={input+" !mt-0 !py-1.5 !text-xs"} value={old?"snapshot":selected?.id??""}
      onChange={e=>change(choices.find(p=>p.id===e.target.value))}>
      <option value="">Manual specification</option>
      {old && <option value="snapshot">{label(selected)} · saved v{selected.revision}</option>}
      {choices.map(p=><option key={p.id} value={p.id}>{label(p)}{p.starter?" · Reference":" · v"+p.revision}</option>)}
    </select>
    {old && <span className="mt-1 block text-amber-800">{current?"New revision available. Select it to update.":"Saved selection retained."}</span>}
    {selected && <p className="mt-1 break-words text-[11px]">{selected.starter?"Reference only · confirm product": [selected.brand,selected.sku,selected.status].filter(Boolean).join(" · ")}
      {selected.url && /^https?:\/\//i.test(selected.url) && <> · <a className="underline" target="_blank" rel="noreferrer" href={selected.url}>Data sheet</a></>}</p>}
  </div>
}

function Editor({initial,products,close,save}) {
  const [layer,setLayer]=useState(initial.layer??"board")
  const [error,warn]=useState("")
  const edit=!!initial.id
  function submit(e){
    e.preventDefault()
    const fields=Object.fromEntries([...new FormData(e.currentTarget)].map(([k,v])=>[k,v.trim()]))
    const code=fields.code.toUpperCase()
    if(!fields.name||!code) return warn("Enter a product name and reference.")
    if(products.some(p=>p.code.toUpperCase()===code && p.id!==initial.id)) return warn("That reference is already in use.")
    if(fields.url && !/^https?:\/\//i.test(fields.url)) return warn("Use an http or https data sheet link.")
    save({...fields,code,layer,mm:fields.mm?Number(fields.mm):null,id:initial.id??crypto.randomUUID(),revision:(initial.revision??0)+1})
    close()
  }
  const field=(k,name,type="text",required=false)=><label>{name}<input className={input} type={type} name={k} required={required} maxLength={k==="url"?1200:100}
    defaultValue={initial[k]??""} {...(type==="number"?{min:0.1,max:500,step:"any"}:{})}/></label>
  const select=(k,name,values)=><label>{name}<select name={k} defaultValue={initial[k]} className={input}>{values.map(v=><option key={v}>{v}</option>)}</select></label>
  return <form className="space-y-4 rounded-xl border border-stone-200 bg-stone-50 p-4" onSubmit={submit}>
    <h3 className="text-base font-semibold text-slate-950">{edit?"Revise product":"New product"}</h3>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label>Assembly layer<select className={input} value={layer} disabled={edit} onChange={e=>setLayer(e.target.value)}>{layers.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
      {field("code","Library reference","text",true)}{field("name","Product name","text",true)}
      {field("brand","Manufacturer")}{field("sku","Manufacturer code")}{field("supplier","Supplier")}
      {layer==="board" && select("board","Board type",["OSB","Shutterply"])}
      {layer==="cladding" && <label>Exterior finish<select className={input} name="finish" defaultValue={initial.finish}>{starterProducts.filter(p=>p.finish).map(p=><option value={p.finish} key={p.id}>{exteriorFinishes[p.finish][0]}</option>)}</select></label>}
      {layer!=="wrap" && <div key={layer}>{field("mm",["frame","rails"].includes(layer)?"Section depth (mm)":"Thickness (mm)","number",["frame","board","lining","rails"].includes(layer))}</div>}
      {select("unit","Unit",["m²","m","sheet","roll","each","m³","kg"])}
      {select("status","Review status",["Draft","For review","Reviewed"])}
      {field("url","Data sheet link","url")}
    </div>
    <label className="block">Specification notes<textarea className={input} rows={2} name="notes" maxLength={3000} defaultValue={initial.notes}/></label>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <div className="flex gap-2"><button className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white">{edit?"Save revision":"Save product"}</button>
    <button className={button} type="button" onClick={close}>Cancel</button></div>
  </form>
}

export default function SpecProducts({products,save,wall,wings,back,assemblies:records}) {
  const [filter,byLayer]=useState("")
  const [query,search]=useState("")
  const [editor,edit]=useState(null)
  const shown=products.filter(p=>(!filter||p.layer===filter)&&[p.name,p.code,p.sku,p.supplier,p.brand,layerName(p.layer)].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
  const selected=[...Object.values(records??{}).flatMap(a=>a.layers.map(l=>l.product)),...Object.values(wall.products??{}),...wings.map(w=>w.config.cladding?.finish===w.config.finish?w.config.cladding?.product:null)].filter(Boolean)
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-center gap-3"><h2 className="mr-auto font-serif text-2xl text-slate-950">Material & product library</h2>
      <button className={button} type="button" onClick={back}>View EW-01</button>
      {!editor && <button type="button" className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white" onClick={()=>edit({layer:filter||"board"})}>+ New product</button>}
    </div>
    <p>Pequeño references are starting points. Project products are shared across this project’s designs. Revisions leave existing selections intact.</p>
    {editor?<Editor products={products} save={record=>{save(record);search("");byLayer("")}} initial={editor} close={()=>edit(null)}/>:<>
      <div className="flex flex-wrap gap-2">
        <input className={input+" flex-1"} type="search" aria-label="Search products" placeholder="Search product, reference or supplier" value={query} onChange={e=>search(e.target.value)}/>
        <select className={input+" sm:!w-56"} aria-label="Filter by layer" value={filter} onChange={e=>byLayer(e.target.value)}>
          <option value="">All assembly layers</option>{layers.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </div>
      {!shown.length && <p>No matching records.</p>}
      <div className="divide-y divide-slate-100">{shown.map(p=>{
        const used=selected.filter(s=>s.id===p.id)
        return <div key={p.id} className="flex flex-wrap items-center gap-3 py-3">
          <div className="min-w-0 flex-1 break-words"><p className="text-sm font-semibold text-slate-900"><span className="mr-2 font-mono text-xs text-[#b53c20]">{p.code}</span>{p.name}</p>
            <p className="mt-1">{[layerName(p.layer),p.brand,p.sku,p.supplier,p.mm?p.mm+" mm":null,p.unit].filter(Boolean).join(" · ")}</p>
            {p.notes && <p className="mt-1 whitespace-pre-wrap">{p.notes}</p>}
            {p.url && /^https?:\/\//i.test(p.url) && <a href={p.url} target="_blank" rel="noreferrer" className="underline">Data sheet</a>}
          </div>
          {used.length>0 && <span className="rounded bg-orange-50 px-2 py-1 text-orange-800">In use · {used.map(s=>"v"+s.revision).join(", ")}</span>}
          <span>{p.starter?"Reference":p.status+" · v"+p.revision}</span>
          <button type="button" className={button} onClick={()=>edit(p.starter?{...p,id:undefined,code:"",revision:0}:p)}>{p.starter?"Use as base":"Edit"}</button>
        </div>
      })}</div>
    </>}
  </section>
}
