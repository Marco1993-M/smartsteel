export default function BedroomFurniture({layout,clearances}) {
  const {placement:p,width:w,length:l}=layout
  if(!p) return null
  const modules=Math.round(l/.6)
  const pillows=w<1.1?1:2
  return <g data-furniture={layout.bed} pointerEvents="none" fill="#fafbf9" stroke="#596d79" strokeWidth=".024" strokeLinejoin="round">
    {clearances && [p.access,p.bic.access].map((r,i)=>
      <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} stroke="#bd502c" strokeDasharray=".09 .06" fill="#ff5b3614"/>)}
    <g transform={p.wall.transform}>
      <g transform={`translate(${p.x} 0)`}>
        <rect width={w} height="2" rx=".055"/>
        <path d={`M0 .055H${w}`} strokeWidth=".05"/>
        {Array.from({length:pillows},(_,i)=><rect key={i} x={i*w/pillows+.07} y=".13" width={w/pillows-.14} height=".36" rx=".08"/>)}
        <path d={`M0 .56H${w}V2H0Z`} fill="#f2f5f5"/>
        <path d={`M0 .68H${w}L${w-.21} .56`} fill="none"/>
        {[-p.table-.05,w+.05].map(x=><g key={x}>
          <rect x={x} width={p.table} height=".42" rx=".025"/>
          <circle cx={x+p.table/2} cy=".21" r=".102"/>
        </g>)}
      </g>
    </g>
    <g data-bic="" strokeWidth=".024" transform={p.bic.wall.transform}>
      <g transform={`translate(${p.bic.x} 0)`}>
        <rect width={l} height=".6" fill="#edf1f2"/>
        {Array.from({length:modules},(_,i)=><path key={i} d={`M${i*l/modules} 0v.54L${(i+1)*l/modules} 0`} fill="none" strokeWidth=".017"/>)}
        <path d={`M0 .54H${l}`}/>
      </g>
    </g>
  </g>
}
