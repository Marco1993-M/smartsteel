export default function SocialFurniture({layout,clearances}) {
  const p=layout.placement
  if(!p) return null
  const {wall,access,x,y,length}=p
  return <g pointerEvents="none" stroke="#536574" strokeWidth=".022" fill="#fffdf9" strokeLinejoin="round">
    {clearances && layout.zones?.map((z,i)=><rect key={i} x={z.x} y={z.y} width={z.w} height={z.h} fill="#ff5b3614" stroke="#bd502c" strokeDasharray=".08 .05"/>)}
    {clearances && access && <rect data-social-clearance="" x={access.x} y={access.y} width={access.w} height={access.h} fill="#ff5b3614" stroke="#bd502c" strokeDasharray=".08 .05"/>}
    <g transform={wall.transform}>
      {layout.dining?<g data-table={layout.seats} transform={`translate(${x} ${y})`}>
        {Array.from({length:layout.seats},(_,i)=><g key={i} transform={`translate(${.3+.6*Math.floor(i/2)} ${i%2 ? .85 : 0}) scale(1 ${i%2?-1:1})`}>
          <rect x="-.225" y="-.44" width=".45" height=".48" rx=".09"/>
          <path d="M-.205 -.35H.205" fill="none"/>
        </g>)}
        <rect width={length} height=".85" rx=".08"/>
      </g>:p.pieces.map(({kind,a,b,w,h,transform,faceRight,name},i)=><g key={i} data-lounge={kind} transform={transform || `translate(${a} ${b})`}>
        <rect width={w} height={h} rx={kind==="focus" ? .01 : .08}/>
        {kind==="sofa" && <>
          <path d={`M.14 ${h}V.2H${w-.14}V${h}`} fill="none"/>
          {Array.from({length:w<2?1:2},(_,j)=><path key={j} d={`M${.14+(j+1)*(w-.28)/(w<2?2:3)} .2V${h}`}/>)}
        </>}
        {kind==="armchair" && <path d={(faceRight??(a<p.pieces[0].a))?"M.76 .13H.16V.67H.76":"M0 .13H.6V.67H0"} fill="none"/>}
        {kind==="focus" && ((name??layout.focus)==="TV unit"?<rect x=".18" y=".19" width="1.24" height=".055" fill="#536574"/>:
          <path d="M.35 .07H1.25V.29H.35ZM.35 .07L1.25 .29M1.25 .07L.35 .29" fill="none"/>)}
      </g>)}
    </g>
  </g>
}
