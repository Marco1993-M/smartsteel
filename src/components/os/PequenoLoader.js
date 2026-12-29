"use client"

import { useLayoutEffect, useRef } from "react"

// Carry the drawing through the auth, cloud and workspace handoffs.
let startedAt = 0
let lastUnmount = -Infinity

export default function PequenoLoader() {
  const root = useRef(null)
  useLayoutEffect(() => {
    const now = performance.now()
    if (now - lastUnmount > 150) startedAt = now
    root.current.style.setProperty("--pq-delay", `-${now - startedAt}ms`)
    return () => { lastUnmount = performance.now() }
  }, [])

  return (
    <div className="pq-loader" ref={root} role="status" aria-label="Opening Pequeño">
      <style>{`
        .pq-loader {
          position:fixed; inset:0; z-index:100; display:grid; place-items:center;
          background:#fff; color:#20231f; pointer-events:auto;
        }
        .pq-loader figure { margin:0; text-align:center; transform:translateY(-5vh) }
        .pq-loader svg { width:224px; height:180px; display:block; overflow:visible }
        .pq-loader figcaption { margin-top:8px; font:700 26px/1.2 Arial,sans-serif; letter-spacing:-1.15px }
        .pq-loader .pq-track { width:112px;height:2px;background:#edece8;margin:23px auto 0;overflow:hidden }
        .pq-loader .pq-track::after { content:"";display:block;height:100%;width:55%;background:#ff5b36;animation:pq-sweep 1.65s ease-in-out infinite var(--pq-delay,0ms) }
        .pq-loader .pq-guides { animation:pq-guides 3.3s ease-in-out infinite var(--pq-delay,0ms) }
        .pq-loader .pq-lines { stroke-dasharray:1; animation:pq-lines 3.3s ease-in-out infinite var(--pq-delay,0ms) }
        .pq-loader .pq-solid { animation:pq-solid 3.3s ease-in-out infinite var(--pq-delay,0ms) }
        @keyframes pq-guides { 0%,100%{opacity:.48} 22%,40%{opacity:1} 65%,84%{opacity:.18} }
        @keyframes pq-lines { 0%,100%{stroke-dashoffset:1} 38%,82%{stroke-dashoffset:0} }
        @keyframes pq-solid { 0%,100%{opacity:.14} 42%,81%{opacity:1} }
        @keyframes pq-sweep { from{transform:translateX(-105%)} to{transform:translateX(185%)} }
        @media (prefers-reduced-motion:reduce) {
          .pq-loader .pq-guides {opacity:.4}
          .pq-loader .pq-guides,.pq-loader .pq-lines,.pq-loader .pq-solid,.pq-loader .pq-track::after {animation:none}
          .pq-loader .pq-track {display:none}
        }
      `}</style>
      <figure aria-hidden="true">
        <svg viewBox="-90 -50 360 290" fill="none">
          <g className="pq-guides" stroke="#aaa9a1" strokeWidth="1.25">
            <path d="M38 -29V219M142 -29V219M-20 55H200M-20 180H200M-24 22L204 -7"/>
            <path d="M90 -42V215" strokeDasharray="10 6 2 6"/>
            <path d="M13 205H167M-2 35V199M31 212l14 -14M135 212l14 -14M-9 62l14 -14M-9 187l14 -14" />
            <path d="M-62 55h18m-9 -9v18M224 180h18m-9 -9v18" stroke="#ff5b36" strokeWidth="2"/>
          </g>
          <g className="pq-solid" fill="#ff5b36" fillRule="evenodd">
            <path d="M36 14 140 1 143 20 39 34Z M38 55H142V180H38Z M56 73V162H124V73Z"/>
          </g>
          <g className="pq-lines" stroke="#ff5b36" strokeWidth="2">
            <path pathLength="1" d="M38 180V55H142V180Z"/>
            <path pathLength="1" d="M124 162V73H56V162Z"/>
            <path pathLength="1" d="M36 14 140 1 143 20 39 34Z"/>
          </g>
        </svg>
        <figcaption>Pequeño</figcaption>
        <div className="pq-track" />
      </figure>
    </div>
  )
}
