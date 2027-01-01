import {ProductSelect} from "./SpecProducts"
import {assignLayer} from "../../lib/specProducts.mjs"
import {useId} from "react"
import {standardWall,wallCore} from "../../lib/smartSpec.mjs"
import {Property} from "./SmartTakeoff"

const input="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900"
const accent="#c43c20"
function WallDetail({wall}) {
  const id=useId()
  const core=wallCore(wall)
  const [rail,board,frame]=wall.layers.filter(l=>l.mm).map(l=>l.mm*212/core)
  const a=56+rail,b=a+board,c=b+frame
  return <svg viewBox="0 0 300 265" className="mx-auto w-full max-w-[340px]" role="img" aria-label="Horizontal section through EW-01, exterior to interior">
    <defs>
      <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="#87847e" strokeWidth=".7"/></pattern>
    </defs>
    <g fontFamily="monospace" fontSize="10" fill={accent}>
      <text x="28" y="25">EXTERIOR</text><text x="268" y="25" textAnchor="end">INTERIOR</text>
      <path d="M28 34H268m-6 -3l6 3 -6 3" fill="none" stroke={accent}/>
    </g>
    <g stroke="#353733" fill="white" strokeWidth="1.4">
      <rect x="30" y="76" width="26" height="125" fill={`url(#${id})`}/>
      <path d={`M${a} 99v12H56v45H${a}v12`} strokeWidth="3" fill="none"/>
      <rect x={a} y="76" width={board} height="125" fill={`url(#${id})`}/>
      <rect x={c} y="76" width={268-c} height="125"/>
      <path d={`M${b+9} 97h-8v-20H${c-1}v20h-8`} strokeWidth="3" fill="none"/>
      <path d={`M${a-2} 76V201`} stroke={accent} strokeWidth="2"/>
      {Array.from({length:5},(_,i)=><path key={i} d={`M${b} ${101+i*19}c0 9 ${frame} 10 ${frame} 19M${c} ${101+i*19}c0 9 ${-frame} 10 ${-frame} 19`} stroke="#93918a" strokeWidth=".85" fill="none"/>)}
    </g>
    {[43,56+rail/2,a-2,a+board/2,b+frame/2,b+frame/2,(c+268)/2].map((x,i)=>{
      const down=[1,3,5].includes(i),cx=[43,78,108,131,182,199,257][i],cy=down?220:57
      return <g key={i} stroke={accent} strokeWidth=".75">
        <path d={`M${cx} ${cy}L${x} ${down?195:80}V${[99,156,105,170,77,155,98][i]}`} fill="none"/>
        <circle cx={cx} cy={cy} r="10" fill="#f6f4eb"/>
        <text x={cx} y={cy+3.5} fontSize="10" stroke="none" fill={accent} textAnchor="middle">0{i+1}</text>
      </g>
    })}
    <text x="150" y="252" textAnchor="middle" fill="#656460" fontSize="10">Plan section · schematic</text>
  </svg>
}

export default function WallAssembly({wall,save,products,openLibrary}) {
  const core=wallCore(wall)
  const change=(id,mm)=>save({...wall,layers:wall.layers.map(l=>l.id===id?{...l,mm}:l)})
  return <section className="rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-mono text-sm font-bold text-[#b53c20]">{wall.code}</span>
      <h3 className="font-serif text-2xl text-slate-950">{wall.name}</h3>
      <span className="ml-auto text-xs">Pequeño Standard · v{wall.revision}</span>
      <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 font-semibold hover:bg-stone-50" onClick={openLibrary}>Browse products</button>
    </div>
    <div className="mt-4 grid items-center gap-5 xl:grid-cols-[32%_1fr]">
      <div className="rounded-xl bg-[#f6f4eb] p-3">
        <WallDetail wall={wall}/>
        <div className="grid grid-cols-2 border-t border-black/10 py-3 text-center">
          {[[wall.nominal,"Drawing"],[core,"Fixed layers"]].map(([n,label])=><div key={label}><strong className="block font-serif text-xl text-stone-900">{n} mm</strong>{label}</div>)}
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {wall.layers.map((l,i)=><div key={l.id} className="flex flex-wrap items-center gap-3 py-2">
          <span className="font-mono text-[#b53c20]">0{i+1}</span>
          <div className="min-w-[120px] flex-1"><strong className="text-slate-900">{l.id==="wrap" && wall.products?.wrap?"Housewrap":l.name}</strong><p className="text-[11px] text-slate-500">§ {l.trade}{l.note?" · "+l.note:""}</p></div>
          {l.id!=="cladding" && <div className="w-full sm:w-52"><ProductSelect {...{products}} title={l.name+" product"} layer={l.id} selected={wall.products?.[l.id]} change={p=>save(assignLayer(wall,l.id,p))}/></div>}
          {l.id==="board" && !wall.products?.board && <select className={input+" max-w-36"} aria-label="Sheathing material" value={wall.board??""} onChange={e=>save({...wall,board:e.target.value})}>
            <option value="">Select board</option><option>OSB</option><option>Shutterply</option></select>}
          {l.id==="insulation" && !wall.products?.insulation && <input className={input+" max-w-52"} key={wall.insulation} aria-label="Cavity insulation" placeholder="Specify insulation" defaultValue={wall.insulation} onBlur={e=>{if(e.target.value!==(wall.insulation??""))save({...wall,insulation:e.target.value.trim()})}}/>}
          {l.mm!=null && !wall.products?.[l.id]?.mm && <div className="flex w-24 items-center gap-1"><Property label={<span className="sr-only">{l.name} thickness</span>} value={l.mm} min={1} max={500} onChange={v=>{if(v!==l.mm)change(l.id,v)}}/>mm</div>}
        </div>)}
      </div>
    </div>
    {wall.products?.insulation?.mm>wall.layers.find(l=>l.id==="frame").mm && <p role="alert" className="mt-2 text-amber-800">Insulation thickness exceeds the framing cavity. Review the selection.</p>}
    <p className="mt-3">Fixed layers exclude the membrane and exterior finish. Insulation shares the framing cavity. Editing thicknesses leaves Smart Form’s {wall.nominal} mm walls unchanged.</p>
    <p className="mt-1">Select a product to use its dimensions. Switching back to manual keeps the current values. Specify cladding separately for each wing.</p>
    <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3">
      <span className="text-amber-800">{[!wall.board && "Select sheathing",!wall.insulation && "Specify insulation"].filter(Boolean).join(" · ") || "Materials selected"} · Confirm framing and fixings with engineer</span>
      {JSON.stringify(wall)!==JSON.stringify(standardWall) && <button type="button" className="font-semibold text-[#ab3218]" onClick={()=>{if(window.confirm("Reset EW-01 layers and material selections for this design?"))save(standardWall)}}>Restore standard layers</button>}
    </div>
  </section>
}
