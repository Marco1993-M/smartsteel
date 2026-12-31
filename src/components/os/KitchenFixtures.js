export default function KitchenFixtures({layout,clearances}) {
  if (!layout.placement) return null
  const {runs,island}=layout.placement
  return <g data-kitchen={layout.shape} pointerEvents="none" stroke="#52616b" strokeWidth=".022" fill="#fffdf9">
    {clearances && [...runs,island].filter(Boolean).map(({access:b},i)=>
      <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} fill="#ff5b3614" stroke="#bd502c" strokeDasharray=".08 .05"/>)}
    {runs.map(({wall,start,length,modules})=><g key={wall.angle+"-"+start} transform={wall.transform}>
      <g transform={`translate(${start} 0)`}>
        <rect width={length} height=".6"/>
        {modules.map(({x,kind})=><g key={x} data-appliance={kind} transform={`translate(${x} 0)`}>
          <path d="M0 0V.6M.6 0V.6" strokeWidth=".012"/>
          {kind==="fridge" && <><rect width=".6" height=".6"/><path d="M.03 .03L.57 .57M.57 .03L.03 .57M.1 .54H.5" fill="none"/></>}
          {kind==="sink" && <>
            <rect x=".07" y=".13" width=".46" height=".4" rx=".05"/>
            <path d="M.3 .04V.24" strokeWidth=".04"/><circle cx=".3" cy=".36" r=".035"/>
          </>}
          {kind==="hob" && [0,1,2,3].map(i=><circle key={i} cx={.17+.26*(i%2)} cy={i<2?.17:.43} r={i%3?.08:.105}/>)}
        </g>)}
      </g>
    </g>)}
    {island?.length ? <g data-island="" transform={`translate(${island.cx} ${island.cy}) rotate(${island.angle})`}
      stroke={island.tight?"#c43b17":"#52616b"}>
      <rect x={-island.length/2} y={-island.depth/2} width={island.length} height={island.depth} rx=".025"/>
      {island.seats>0 && <path d={`M${-island.length/2} ${island.depth/2-.28}h${island.length}`} strokeDasharray=".065 .045" strokeWidth=".014"/>}
      {Array.from({length:island.seats},(_,i)=><g key={i} data-stool=""
        transform={`translate(${((i+.5)/island.seats-.5)*island.length} ${island.depth/2+.21})`}>
        <rect x="-.21" y="-.2" width=".42" height=".4" rx=".09"/>
        <path d="M-.155 .12Q0 .17 .155 .12" fill="none"/>
      </g>)}
    </g> : island && <rect x={island.box.x} y={island.box.y} width={island.box.w} height={island.box.h}/>}
  </g>
}
