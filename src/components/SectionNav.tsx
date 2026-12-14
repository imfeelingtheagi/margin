import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { OutlineItem } from '../types'

export function SectionNav({id,outline,jump}:{id:string;outline:OutlineItem[];jump:(item:OutlineItem)=>void}) {
  const [current,setCurrent]=useState(0)
  useEffect(()=>{
    const pane=document.querySelector<HTMLElement>('.preview-pane.is-active')
    if(!pane)return
    let frame=0
    const ids=new Map(outline.map((item,i)=>[item.id,i]))
    const update=()=>{
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>{
        const top=pane.getBoundingClientRect().top+80
        let i=0
        for (const heading of pane.querySelectorAll<HTMLElement>('article > :is(h1,h2,h3,h4,h5,h6):not([hidden])')) {
          if(heading.getBoundingClientRect().top>top)break
          const match=ids.get(heading.id)??-1
          if(match>=0)i=match
        }
        setCurrent(i)
      })
    }
    update()
    pane.addEventListener('scroll',update)
    return ()=>{cancelAnimationFrame(frame);pane.removeEventListener('scroll',update)}
  },[id,outline])
  const move=useCallback((delta:number)=>{
    const item=outline[current+delta]
    if(item)jump(item)
  },[current,outline,jump])
  useEffect(()=>{
    const handler=(e:KeyboardEvent)=>{
      if(!e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented || document.querySelector('[aria-modal=true]') ||
          (e.target as HTMLElement)?.closest('input,textarea,[contenteditable]'))return
      if(e.key==='ArrowDown' || e.key==='ArrowUp'){e.preventDefault();move(e.key==='ArrowDown'?1:-1)}
    }
    window.addEventListener('keydown',handler)
    return ()=>window.removeEventListener('keydown',handler)
  },[move])
  if(!outline.length)return null
  return <div className="section-nav">
    <button className="icon-button" title="Previous section · Alt ↑" aria-label="Previous section" disabled={!current} onClick={()=>move(-1)}><ChevronUp/></button>
    <select aria-label="Current section" value={current} onChange={e=>jump(outline[Number(e.target.value)])}>
      {outline.map((item,i)=><option key={item.id} value={i}>{item.text}</option>)}
    </select>
    <button className="icon-button" title="Next section · Alt ↓" aria-label="Next section" disabled={current>=outline.length-1} onClick={()=>move(1)}><ChevronDown/></button>
  </div>
}
