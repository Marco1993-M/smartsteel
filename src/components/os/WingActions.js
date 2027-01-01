import {useState} from "react"
import {addLink,linkOptions,rotateWing} from "../../lib/formMoves.mjs"

export default function WingActions({plan,roofs,host,links,apply}) {
  const [width,size]=useState(1500)
  const [offset,shift]=useState(0)
  const [target,select]=useState("")
  const choices=linkOptions(roofs,host,width)
  const id=choices.find(c=>c.id===target)?.id??choices[0]?.id
  const style="rounded-md border border-slate-200 px-2 py-1.5 font-semibold hover:bg-slate-50"
  return <div className="space-y-2 border-y border-slate-200 py-3 text-xs">
    <button className={style} onClick={()=>apply(()=>rotateWing(plan,roofs,host,links))}>Rotate wing 90° ↻</button>
    <details>
      <summary className="cursor-pointer font-semibold">Create link</summary>
      <div className="mt-2 grid gap-2">
        <label>Clear width (mm)<input className={style+" w-full"} type="number" min="900" step="50" value={width||""} onChange={e=>size(Number(e.target.value))}/></label>
        {id?<><select className={style} aria-label="Link to wing" value={id} onChange={e=>select(e.target.value)}>
          {choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <label>Offset from centre (mm)<input className={style+" w-full"} type="number" step="50" value={offset} onChange={e=>shift(Number(e.target.value))}/></label>
        <p>Positive moves right or down. Includes passage, doorways and parapet roof.</p>
        <button className={style} onClick={()=>apply(()=>addLink(plan,roofs,host,id,width,offset))}>Add link</button></>:<p>No facing wing fits this width. Allow at least 950 mm between wall centres.</p>}
      </div>
    </details>
  </div>
}
