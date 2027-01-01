import { useEffect, useRef, useState } from "react"

const initial={x:0,y:0,scale:1}
function magnify(view,factor,point) {
  const scale=Math.max(.1,Math.min(6,view.scale*factor))
  const x=point?.x??view.x+12000*view.scale
  const y=point?.y??view.y+8000*view.scale
  return {scale,x:x+(view.x-x)*scale/view.scale,y:y+(view.y-y)*scale/view.scale}
}

export function fittedView(walls) {
  if(!walls.length) return initial
  const pts=walls.flatMap(w=>[w.a,w.b])
  const bounds=k=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))]
  const [l,r]=bounds("x"),[t,b]=bounds("y")
  const scale=Math.max(.12,(r-l+4150)/21600,(b-t+4150)/13600)
  return {scale,x:(l+r)/2-12000*scale,y:(t+b)/2-8000*scale}
}

export function usePlanView(walls) {
  const svg=useRef(null),pan=useRef(null)
  const [view,setView]=useState(()=>fittedView(walls))
  const [expanded,expand]=useState(false)
  const [hand,setHand]=useState(false)
  useEffect(()=>{
    const el=svg.current
    if(!el) return
    function wheel(e) {
      e.preventDefault()
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(el.getScreenCTM().inverse())
      const amount=e.deltaY*(e.deltaMode?16:1)
      setView(v=>magnify(v,Math.exp(Math.max(-.35,Math.min(.35,amount*.002))),p))
    }
    el.addEventListener("wheel",wheel,{passive:false})
    return ()=>el.removeEventListener("wheel",wheel)
  },[])
  useEffect(()=>{
    if(!expanded) return
    const close=e=>{if(e.key==="Escape") expand(false)}
    document.addEventListener("keydown",close)
    return ()=>document.removeEventListener("keydown",close)
  },[expanded])
  function fit() {
    setView(fittedView(walls))
  }
  function begin(e,blank=false) {
    if(!(blank || hand || e.button===1 || e.shiftKey)) return false
    e.preventDefault()
    svg.current.setPointerCapture(e.pointerId)
    pan.current={view,id:e.pointerId,x:e.clientX,y:e.clientY,unit:svg.current.getScreenCTM().a}
    return true
  }
  function move(e) {
    const d=pan.current
    if(!d || d.id!==e.pointerId) return false
    setView({...d.view,x:d.view.x-(e.clientX-d.x)/d.unit,y:d.view.y-(e.clientY-d.y)/d.unit})
    return true
  }
  function end(e) {
    if(pan.current?.id===e.pointerId) pan.current=null
  }
  return {svg,view,expanded,expand,hand,setHand,fit,fitTo:next=>setView(fittedView(next)),begin,move,end,zoom:f=>setView(v=>magnify(v,f))}
}
