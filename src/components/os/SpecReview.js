import {fields,fixtures} from "../../lib/specSchedule.mjs"
const paper="rounded-2xl border border-stone-200 bg-[#faf9f5] p-5 sm:p-7"
const caption="font-mono text-[11px] uppercase tracking-widest text-[#a1371c]"
const action="shrink-0 rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold hover:border-stone-500"

function Entry({code,name,notes,checks,edit,children}){
  const missing=checks.filter(c=>c.endsWith(" · Material or scope missing"))
  const messages=checks.filter(c=>!missing.includes(c))
  if(missing.length)messages.unshift(missing.length+(missing.length===1?" layer pending":" layers pending"))
  return <article className="border-t border-stone-300 py-4">
    <div className="mb-2 flex items-center justify-between gap-2">
      <h4 className="text-sm font-semibold text-stone-950"><span className={caption+" mr-3"}>{code}</span>{name}</h4>
      <button className={action} aria-label={"Edit "+code} onClick={edit}>Edit →</button>
    </div>
    {children}
    {notes&&<p className="mt-2 whitespace-pre-wrap text-stone-700">{notes}</p>}
    {checks.length>0&&<p className="mt-2 leading-5 text-amber-900">Check · {messages.join(" / ")}</p>}
  </article>
}

export default function SpecReview({groups,wall,wings,rooms,open,designName,section,select,pending,filter}){

  const [title,items]=groups[section]
  const visible=items.filter(a=>!pending||a.checks.length)
  return <div className="space-y-4 break-words text-stone-700">
    <section className={paper}>
      <p className={caption}>Pequeño / Smart Spec · Working draft</p>
      <h2 className="my-3 font-serif text-3xl text-stone-950">{designName||"Specification review"}</h2>
      <p>Ground floor · {rooms.length} spaces · {wings.length} wings · {rooms.reduce((n,r)=>n+r.area,0).toFixed(2)} m² net</p>
      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        {groups.map(([label,rows],i)=><button key={label} onClick={()=>select(i)} aria-pressed={section===i}
          className="rounded-lg border border-stone-200 bg-white p-3 text-left aria-pressed:border-orange-400 aria-pressed:bg-orange-50">
          <strong className="block text-sm text-stone-950">{label}</strong>
          {rows.length?rows.filter(r=>r.checks.length).length+" of "+rows.length+" entries to check":"No saved entries"}
        </button>)}
      </div>
    </section>
    <section className={paper}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-serif text-2xl text-stone-950">{title}</h3>
        <label className="flex items-center gap-2"><input type="checkbox" checked={pending} onChange={e=>filter(e.target.checked)}/>Show checks only</label>
      </div>
      {section===2&&<p className="mb-3">Only work sections with saved entries are shown.</p>}
      {!visible.length&&<p>{items.length?"No outstanding checks in this section.":"No entries recorded."}</p>}
      {visible.map(a=>{
        if(section===1){
          const code="R"+String(rooms.findIndex(r=>r.id===a.id)+1).padStart(2,"0")
          return <Entry key={a.id} code={code} name={a.name+" · "+a.area.toFixed(2)+" m²"} notes={a.values.notes} checks={a.checks} edit={()=>open(-2,a.id)}>
            <p className="leading-6">{["Floor · "+(a.floor?.type??"Pending"),...Object.entries(fields).filter(([k])=>a.values[k]).map(([k,[label]])=>label+" · "+a.values[k])].join("  /  ")}</p>
            <p className="leading-6">{Object.entries(fixtures).filter(([k])=>a.quantities[k]!=null).map(([k,label])=>
              label+" × "+a.quantities[k]+(a.values.fixtures?.[k]!=null?" (override)":" (plan)")).join(" · ")||"No fixture counts recorded"}</p>
          </Entry>
        }
        return <Entry key={a.code} {...a} edit={()=>open(section===2?a.i:a.text||a.code===wall.code?3:-1,a.code)}>
          <p>{a.text??a.status??(a.code===wall.code?"External wall by wing":"Template")}</p>
          {a.status!=="Excluded"&&a.layers?.map((l,i)=><div key={l.id} className="mt-2 grid gap-1 sm:grid-cols-[1fr_2fr]">
            <span>{String(i+1).padStart(2,"0")} · {l.name}</span>
            <span className={!l.product&&!l.detail?.trim()?"text-amber-800":""}>{[l.product&&l.product.code+" · "+l.product.name+" v"+l.product.revision,l.detail].filter(Boolean).join(" — ")||"Pending"}</span>
          </div>)}
        </Entry>
      })}
    </section>
  </div>
}
