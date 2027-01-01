export function Section({title,children,expanded=false}) {
  return <details open={expanded} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
    <summary className="cursor-pointer font-semibold text-slate-900">{title}</summary>
    <div className="mt-3 space-y-3">{children}</div>
  </details>
}

export function SmartChecks({issues,name,inspect,close,active}) {
  const groupOf=i=>name==="Whole building"?i.levelName+" · "+i.group:i.group
  const groups=[...new Set([...issues.filter(i=>i.levelId===active),...issues.filter(i=>i.levelId!==active)].map(groupOf))]
  return <section aria-label="Smart Checks" className="rounded-xl border border-slate-200 bg-white p-3">
    <div className="flex items-center justify-between"><strong className="text-slate-950">Smart Checks</strong>
      <button className="text-slate-600 hover:underline" onClick={close}>Close</button></div>
    <p className="mb-2 text-slate-500">{name} · {issues.length?issues.length+" to review":"No issues detected"}</p>
    <div className="max-h-[48vh] space-y-2 overflow-y-auto">
      {groups.map(group=>{
        const rows=issues.filter(i=>groupOf(i)===group)
        return <details key={group} open className="border-t border-slate-100 pt-2">
          <summary className="cursor-pointer font-semibold text-slate-800">{group} · {rows.length}</summary>
          {rows.map((issue,i)=><button key={i} className="mt-1 block w-full rounded-md bg-orange-50/70 p-2 text-left leading-4 text-orange-900 hover:bg-orange-100" onClick={()=>inspect(issue)}>{issue.message} ↗</button>)}
        </details>
      })}
    </div>
    <p className="mt-3 text-slate-500">Concept review across saved geometry. Check regulations and site conditions separately.</p>
  </section>
}

export function CheckOverlay({boxes,below,scale}) {
  if(!boxes?.length)return null
  return <g pointerEvents="none" data-review-target="">
    {below?.map(({x,y,w,h},i)=><rect key={i} data-obstacle="" x={x} y={y} width={w} height={h} fill="#475569" fillOpacity=".2" stroke="#475569" strokeDasharray={80*scale+" "+45*scale} strokeWidth={26*scale}/>)}
    {boxes.map(({x,y,w,h},i)=><rect key={i} x={x} y={y} width={w} height={h} fill="#f97316" fillOpacity=".14" stroke="#c2410c" strokeDasharray={160*scale+" "+75*scale} strokeWidth={32*scale}/>)}
  </g>
}
