import { useRef } from "react"

export function DoorLayer({doors,enabled,select,preview,commit,active}) {
  const drag=useRef(null)
  function finish(e) {
    const d=drag.current
    if(!d || d.id!==e.pointerId) return
    drag.current=null
    preview(null)
    if(e.type==="pointerup" && d.next!=null && d.next!==d.door.position)
      commit(d.door,{position:d.next})
  }
  return <g transform="scale(1000)" pointerEvents={enabled?"all":"none"}>
    {doors.map(d=>{
      const {key,x,y,len,vertical,thickness,swing}=d
      if(d.kind==="Zone") return <g key={key} data-open-zone={key} pointerEvents="none"
        transform={`translate(${x} ${y}) rotate(${vertical?90:0})`}>
        <rect x={-len/2} y={-d.wallThickness/2-.005} width={len} height={d.wallThickness+.01} fill="#e5edf1"/>
        <path d={`M${-len/2} 0h${len}`} stroke={active===key?"#ff5b36":"#abbac3"} strokeWidth=".012" strokeDasharray=".12 .12"/>
      </g>
      return <g key={key} data-free-door={key} stroke={active===key?"#ff5b36":"#24313a"} fill="none"
        className={vertical?"cursor-ns-resize":"cursor-ew-resize"}
        onPointerDown={e=>{
          if(!e.isPrimary || e.button!==0 || e.shiftKey) return
          e.stopPropagation()
          const axis=vertical?"clientY":"clientX"
          const pixels=e.currentTarget.getScreenCTM().a
          drag.current={id:e.pointerId,door:d,axis,origin:e[axis],pixels}
          e.currentTarget.setPointerCapture(e.pointerId)
          select(d)
        }}
        onPointerMove={e=>{
          const a=drag.current
          if(!a || a.id!==e.pointerId || !a.door.travel) return
          e.stopPropagation()
          const delta=(e[a.axis]-a.origin)/a.pixels
          a.next=Math.min(1,Math.max(0,a.door.position+delta/a.door.travel))
          preview({key,position:a.next})
        }} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
        <title>{d.sides.map(r=>r.name).join(" – ")} · {d.width} mm</title>
        <g transform={`translate(${x} ${y}) rotate(${vertical?90:0})`}>
          <rect x={-len/2} y={-thickness/2-.008} width={len} height={thickness+.016} fill="white" stroke="none"/>
          <path d={`M${-len/2} ${-thickness/2}v${thickness} M${len/2} ${-thickness/2}v${thickness}`} strokeWidth=".04"/>
          <rect x={-len/2} y="-.16" width={len} height=".32" fill="transparent" stroke="none"/>
        </g>
        {swing && <g transform={`matrix(${swing.matrix.join(" ")})`}>
          <path d={`M0 0v${len}`} strokeWidth=".05"/>
          <path d={`M${len} 0 A${len} ${len} 0 0 1 0 ${len}`} strokeWidth=".022"/>
        </g>}
      </g>
    })}
  </g>
}

export function ConnectionEditor({links,room,active,choose,commit}) {
  const list=links.filter(d=>d.sides.includes(room))
  if(!list.length) return null
  const door=list.find(d=>d.key===active)
  return <div className="space-y-2 border-t border-slate-200 pt-3">
    <strong>Connections</strong>
    <select aria-label="Connection" className="block w-full rounded border p-2" value={door?.key||""} onChange={e=>choose(e.target.value)}>
      <option value="">Choose adjoining room</option>
      {list.map(d=><option key={d.key} value={d.key}>{d.sides.find(s=>s!==room).name} · {d.kind==="Zone"?"Open plan":d.kind}</option>)}
    </select>
    {door && <>
      <select aria-label="Door type" className="block w-full rounded border p-2" value={door.kind} onChange={e=>commit(door,{kind:e.target.value})}>
        {door.full && <option value="Zone">Open plan</option>}<option value="None">Solid wall</option><option value="Hinged">Hinged door</option><option value="Open">Open passage</option>
      </select>
      {door.kind==="Zone" && <p>Drag the dashed line to resize the zones. Choose Solid wall to reinstate the partition.</p>}
      {door.kind!=="Zone" && door.kind!=="None" && <>
        <label className="block">Width · mm<input key={door.key+":"+door.width} type="number" className="block w-full rounded border p-2" defaultValue={door.width}
          onKeyDown={e=>{if(e.key==="Enter")e.target.blur()}}
          onBlur={e=>{
            const width=Math.round(e.target.valueAsNumber)
            if(width>=650 && width!==door.width) commit(door,{width})
            else e.target.value=door.width
          }}/></label>
        {door.invalid && <p role="alert">Check width and available swing space.</p>}
        {door.travel>0 && <label className="block">Position along wall<input type="range" className="block w-full accent-[#ff5b36]" min="0" max="1" step="any" value={door.position} onChange={e=>commit(door,{position:+e.target.value})}/></label>}
        {door.kind==="Hinged" && <div className="flex justify-between font-semibold">
          <button onClick={()=>commit(door,{far:!door.far,position:door.position})}>Flip hinge</button>
          <button onClick={()=>commit(door,{side:-door.side})}>Reverse swing</button>
        </div>}
      </>}
      <button className="underline" onClick={()=>commit(door,null)}>Reset to automatic</button>
    </>}
  </div>
}
