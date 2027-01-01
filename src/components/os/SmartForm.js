import {conceptPaper} from "../../lib/pequenoConcept"
import {useRef,useState} from "react"
import {Star, Copy, Plus} from "lucide-react"
import FreeformPlan from "./FreeformPlan"
import {enclosed} from "../../lib/freeform.mjs"

const button="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40"
const link="text-xs font-semibold text-slate-600 hover:text-[#ab3218]"
const uid=()=>crypto.randomUUID()
function option(name,plan) {
  return {id:uid(),name,plan,revisions:[],updated:Date.now()}
}

function backup(key,version) {
  try {
    const draft=JSON.parse(localStorage.getItem(key))
    if(draft?.schema===1 && draft.version!==version && draft.designs?.length) return draft
  } catch {}
  return null
}

// Render a fitted, unselected plan independently of the editor camera.
async function sheetFile(svg,name) {
  const copy=svg.cloneNode(true)
  // Measure the artwork including dimension labels, independently of editor zoom.
  const bounds=svg.getBBox()
  const pad=Math.max(100,Math.max(bounds.width,bounds.height)*.012)
  const w=bounds.width+2*pad,h=bounds.height+2*pad
  const fit=Math.min(3600/w,4328/h)
  const width=Math.ceil(w*fit),height=Math.ceil(h*fit)
  copy.setAttribute("viewBox",[bounds.x-pad,bounds.y-pad,w,h].join(" "))
  copy.setAttribute("width",width)
  copy.setAttribute("height",height)
  copy.setAttribute("font-family","Arial, sans-serif")
  const source=new XMLSerializer().serializeToString(copy)
  const url=URL.createObjectURL(new Blob([source],{type:"image/svg+xml"}))
  try {
    const image=new Image()
    image.src=url
    await image.decode()
    const canvas=document.createElement("canvas")
    canvas.width=width
    canvas.height=height
    const ctx=canvas.getContext("2d")
    ctx.fillStyle=conceptPaper
    ctx.fillRect(0,0,width,height)
    ctx.drawImage(image,0,0)
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"))
    if(!blob) throw Error("Could not create plan image.")
    return new File([blob],name+".png",{type:"image/png"})
  } finally {URL.revokeObjectURL(url)}
}

export default function SmartForm({specMode,openForm,value,save,recoveryKey,preview,failed,pending,busy,publish,children}) {
  const [sample,setSample]=useState(()=>preview && window.location.hash==="#hoedspruit")
  const [first]=useState(()=>option("Option 01"))
  const designs=value?.designs || [first]
  const active=designs.filter(d=>!d.archived)
  const archived=designs.filter(d=>d.archived)
  const [selected,select]=useState(value?.current)
  const current=active.find(d=>d.id===selected) || active.find(d=>d.id===value?.preferred) || active[0]
  const preferred=value?.preferred || current?.id
  const [draft,setDraft]=useState(()=>backup(recoveryKey,value?.version))
  const [warning,warn]=useState("")
  const [publishing,publishingToConcept]=useState(false)
  const [proof,showProof]=useState(false)
  const proofRef=useRef(null)
  const [action,ask]=useState("")
  const [name,rename]=useState("")
  function write(list,id,star=preferred,products=value?.products??[]) {
    const next={schema:1,products,designs:list,current:id,preferred:star,version:uid()}
    select(id)
    try {localStorage.setItem(recoveryKey,JSON.stringify(next));warn("")}
    catch {warn("Local recovery unavailable. Wait for saving to finish before leaving.")}
    save(next).then(()=>{
      try {
        if(JSON.parse(localStorage.getItem(recoveryKey))?.version===next.version)
          localStorage.removeItem(recoveryKey)
      } catch {}
    }).catch(()=>{/* Workspace retains the error across project switches. */})
  }
  function patch(changes) {
    write(designs.map(d=>d===current?{...d,...changes,updated:Date.now()}:d),current.id)
  }
  function start(task,initial) {
    ask(task)
    rename(initial)
  }
  function submit(e) {
    e.preventDefault()
    const title=name.trim()
    if(!title) return
    if(action==="Rename") patch({name:title})
    else if(action==="Save revision") {
      const revision={id:uid(),name:title,plan:current.plan,created:Date.now()}
      patch({revisions:[revision,...current.revisions]})
    } else {
      const next=option(title,action==="Duplicate"?current.plan:undefined)
      write([...designs,next],next.id,preferred || next.id)
    }
    ask("")
  }
  function archive(item) {
    const next=active.find(d=>d!==item)?.id
    write(designs.map(d=>d===item?{...d,archived:!d.archived}:d),
      item.archived?item.id:next,preferred===item.id?next:preferred || item.id)
  }
  function recover() {
    // Preserve the server version on a conflicting edit.
    const copies=draft.designs.map(d=>({...d,id:uid(),name:d.name+" (recovered)"}))
    const index=draft.designs.findIndex(d=>d.id===draft.current)
    const products=[...(value?.products??[])]
    for(const item of draft.products??[]) {
      if(!products.some(p=>p.id===item.id||p.code===item.code)) products.push(item)
      else if(!products.some(p=>JSON.stringify(p)===JSON.stringify(item)))
        products.push({...item,id:uid(),code:item.code+"-REC-"+uid().slice(0,6)})
    }
    setDraft(null)
    write([...(value?.designs || []),...copies],copies[index]?.id,value?.preferred || copies.find(d=>!d.archived)?.id,products)
  }
  async function send() {
    publishingToConcept(true)
    warn("")
    try {
      const file=await sheetFile(proofRef.current.querySelector("svg"),current.name)
      await publish(current,file)
    } catch(e) {warn(e.message || "Could not add the plan. Please retry.")}
    finally {publishingToConcept(false);showProof(false)}
  }
  if(draft) return <div className="space-y-3 rounded-xl border bg-white p-5">
    <strong>Unsynced Smart Form changes on this device</strong>
    <p>Recover the local options as copies to keep the saved designs intact.</p>
    <button className={button} onClick={recover}>Recover copies</button>{" "}
    <button className={link} onClick={()=>{
      if(window.confirm("Discard the local recovery copy?")) {localStorage.removeItem(recoveryKey);setDraft(null)}
    }}>Discard local copy</button>
  </div>
  if(sample && !specMode) return <><button className={button+" mb-4"} onClick={()=>setSample(false)}>Back to project designs</button>{children}</>
  if(specMode) return <section className="space-y-4 text-slate-800">
    <header className="flex flex-wrap items-center gap-3">
      <h2 className="mr-2 font-serif text-3xl">Smart Spec</h2>
      {current && <select className={button} aria-label="Design option" value={current.id} onChange={e=>select(e.target.value)}>
        {active.map(d=><option key={d.id} value={d.id}>{d.name}{d.id===preferred?" · Preferred":""}</option>)}
      </select>}
      <span role="status" className="ml-auto text-xs text-slate-500">{pending?"Saving…":failed?"Unsaved":value?(preview?"Local preview":"Saved"):""}</span>
      {failed && <button className={button} disabled={pending} onClick={()=>write(designs,current?.id)}>Retry save</button>}
      <button className={button} onClick={()=>{setSample(false);openForm()}}>Open Smart Form →</button>
    </header>
    {warning && <p role="alert">{warning}</p>}
    {current?<FreeformPlan key={"spec-"+current.id} specMode catalog={value?.products} saveCatalog={products=>write(designs,current.id,preferred,products)} initial={current.plan} onSave={plan=>patch({plan})}/>:<p>Restore or create a design in Smart Form to start specifying.</p>}
  </section>
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 text-slate-800">
    <div className="flex flex-wrap items-center gap-2">
      {current && <>
        <select className={button+" max-w-full"} aria-label="Design option" value={current.id}
          onChange={e=>{select(e.target.value);ask("")}}>
          {active.map(d=><option key={d.id} value={d.id}>{d.name}{d.id===preferred?" · Preferred":""}</option>)}
        </select>
        <button className={button} title="Set preferred design" aria-label="Set preferred design" aria-pressed={current.id===preferred}
          onClick={()=>write(designs,current.id,current.id)}><Star size={16} fill={current.id===preferred?"#ff5b36":"none"}/></button>
        <button className={button} onClick={()=>start("Duplicate",current.name+" copy")}><Copy size={14}/>Duplicate</button>
      </>}
      <button className={button} onClick={()=>start("New design","Option "+String(designs.length+1).padStart(2,"0"))}><Plus size={14}/>New design</button>
      <details className="relative">
        <summary className={button+" cursor-pointer"}>Manage ▾</summary>
        <div className="absolute left-0 z-40 mt-1 grid w-56 gap-3 rounded-lg border bg-white p-4 shadow-lg [&_button]:text-left"
          onClick={e=>{if(e.target.closest("button")) e.currentTarget.parentNode.open=false}}>
          {current && <>
            <button className={link} onClick={()=>start("Rename",current.name)}>Rename</button>
            <button className={link} disabled={!current.plan} onClick={()=>start("Save revision","Revision "+(current.revisions.length+1))}>Save revision</button>
            <button className={link} onClick={()=>{ask("");archive(current)}}>Archive design</button>
            {current.revisions.map(r=><button className={link} key={r.id} onClick={()=>{
              const copy=option(current.name+" · "+r.name,r.plan)
              write([...designs,copy],copy.id)
            }}>Restore copy · {r.name}</button>)}
          </>}
          {archived.map(d=><button key={d.id} className={link} onClick={()=>archive(d)}>Unarchive · {d.name}</button>)}
          <button className={link} onClick={()=>{ask("");setSample(true)}}>Room schedule & Pavilion example</button>
        </div>
      </details>
      <span role="status" className="ml-auto text-xs text-slate-500">{pending?"Saving…":failed?"Unsaved":value?(preview?"Saved locally":"Saved"):"Autosave on edit"}</span>
      {current && <button disabled={busy || publishing || pending || failed || !current.plan || !enclosed(current.plan.walls).length}
        className={button} onClick={()=>showProof(true)}>Add to design concept</button>}
    </div>
    {action && <form className="mt-3 flex gap-2" onSubmit={submit}>
      <input autoFocus required maxLength={70} aria-label="Name" className={button} value={name} onChange={e=>rename(e.target.value)}/>
      <button className={button} disabled={!name.trim()}>Confirm {action.toLowerCase()}</button>
      <button type="button" className={link} onClick={()=>ask("")}>Cancel</button>
    </form>}
    {failed && <button className={button} disabled={pending} onClick={()=>write(designs,current?.id)}>Retry save</button>}
    {warning && <p role="alert">{warning}</p>}
    {!current && <p className="mt-4">Create a design or restore an archived option from Manage.</p>}
    {current && <div inert={proof}>
      <FreeformPlan key={current.id} initial={current.plan} onSave={plan=>patch({plan})}/>
    </div>}
    {proof && current && <dialog ref={el=>{if(el && !el.open) el.showModal()}} onCancel={e=>{e.preventDefault();if(!publishing) showProof(false)}}
      className="m-auto w-[min(90vw,950px)] rounded-xl p-5 backdrop:bg-black/40">
      <strong>{current.name} · Plan view</strong>
      <div ref={proofRef} className="overflow-auto"><FreeformPlan initial={current.plan} print/></div>
      <p className="mb-4 text-xs">This replaces the snapshot for this option in Media and selects it for the PDF. Later edits stay private until you update the snapshot.</p>
      <button className={button} disabled={publishing} onClick={send}>{publishing?"Adding…":"Use this plan"}</button>{" "}
      <button className={link} disabled={publishing} onClick={()=>showProof(false)}>Cancel</button>
    </dialog>}
  </section>
}
