export default function BathroomFixtures({layout,clearances}) {
  if (!layout.placement) return null
  return <g data-bathroom="" pointerEvents="none" fill="#fafbf9" stroke="#415766" strokeWidth=".024" strokeLinejoin="round">
    {layout.placement.fixtures.map(({kind,wall,x,width:w,depth:d,entry,shared})=>
      <g key={kind} data-fixture={kind} transform={wall.transform}>
        <g transform={`translate(${x} 0)`}>
          {clearances && <rect data-access={shared?"shared":"free"} x={entry??0} y={d} width={kind==="shower" ? .7 : w} height=".6"
            fill={shared?"#ff5b3640":"#ff5b3614"} stroke={shared?"#aa3119":"#bd502c"} strokeDasharray=".08 .05"/>}
          {clearances && kind==="wc" && <g fill="none" stroke="#bd502c" strokeDasharray=".08 .05">
            <rect width={w} height={d}/>
            <path d={`M${w/2} ${d}v.6`}/>
          </g>}
          {kind==="wc" && <g transform={`translate(${w/2} 0)`}>
            <rect x="-.205" y=".012" width=".41" height=".16" rx=".03"/>
            <path d="M-.18 .18H.18V.46Q.18 .65 0 .65Q-.18 .65-.18 .46Z"/>
            <ellipse cy=".414" rx=".121" ry=".162" fill="none"/>
          </g>}
          {kind==="basin" && <>
            <rect width={w} height={d} rx=".025"/>
            {Array.from({length:w>=1.2?2:1},(_,i)=>
              <g key={i} transform={`translate(${w*(i+.5)/(w>=1.2?2:1)} 0)`}>
                <rect x={-Math.min(w*.39,.24)} y={d*.25} width={Math.min(w*.78,.48)} height={d*.62} rx=".055"/>
                <path d={`M0 .03V${d*.38}`} strokeWidth=".04"/>
              </g>)}
          </>}
          {kind==="shower" && <>
            <rect width={w} height={d} fill="#f4f7f8" stroke="none"/>
            <path d={`M0 0L${w} ${d}M0 ${d}L${w} 0`} strokeWidth=".014"/>
            {w<wall.span && <path d={`M${x?0:w} 0v${d}`} strokeWidth=".032"/>}
            <circle cx={w/2} cy={d/2} r=".058"/>
            <path d={`M${entry?0:.7} ${d}h${w-.7}`} strokeWidth=".042"/>
          </>}
        </g>
      </g>)}
  </g>
}
