export default function GarageFurniture({layout,clearances}) {
  const {wall,positions,y}=layout.placement
  if(!positions.length) return null
  return <g transform={wall.transform} pointerEvents="none" fill="#fafbf9" stroke="#596d79" strokeWidth=".022" strokeLinejoin="round">
    {positions.map(x=><g key={x} data-furniture="car" transform={`translate(${x} ${y})`}>
      {clearances && <rect width="1.8" height="4.4" stroke="#bd502c" strokeDasharray=".09 .06" fill="#ff5b3614"/>}
      <path d="M.1 .43Q.1 0 .9 0T1.7 .43V4Q1.7 4.4 .9 4.4T.1 4Z"/>
      <path d="M.19 1.2Q.9 .94 1.61 1.2L1.42 1.85Q.9 1.72 .38 1.85Z M.38 3.14Q.9 3.27 1.42 3.14L1.6 3.76Q.9 3.98 .2 3.76Z" fill="#dce6eb"/>
      {[0,1].map(i=><g key={i} transform={i?"translate(1.8 0) scale(-1 1)":undefined}>
        <path d="M.19 1.5L.31 1.91V3.1L.19 3.52Z M.19 2.47H.31" fill="#dce6eb"/>
        <path d="M.1 1.35Q-.08 1.45 .1 1.5Z M.17 .35L.51 .16M.17 4.1L.51 4.23"/>
      </g>)}
    </g>)}
  </g>
}
