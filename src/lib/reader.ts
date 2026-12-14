import { useEffect, useRef, useState } from 'react'
import type { ReadingRecord } from './readingState'

export function motion():ScrollBehavior {
  return document.documentElement.dataset.reduced==='true' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
}

export function visibleBlock(container:HTMLElement, pane:HTMLElement) {
  const bounds=pane.getBoundingClientRect()
  if (!bounds.width || !container.children.length) return
  // Hit-test the reading line instead of walking every paragraph on each scroll.
  for(const offset of [24,56,96,140]){
    let node=document.elementFromPoint(bounds.left+bounds.width/2,bounds.top+offset)
    while(node && node.parentElement!==container) node=node.parentElement
    if(node instanceof HTMLElement) return node
  }
}

export function capturePlace(container:HTMLElement,pane:HTMLElement) {
  const node=visibleBlock(container,pane)
  if(!node || pane.scrollTop<=0)return
  const rect=node.getBoundingClientRect()
  const index=Array.prototype.indexOf.call(container.children,node)
  const quote=node.textContent?.trim().slice(0,96)||''
  return {index,quote,fraction:(pane.getBoundingClientRect().top-rect.top)/Math.max(1,rect.height)}
}

export function restorePlace(container:HTMLElement,pane:HTMLElement,place:ReadingRecord['place'],fallback:number) {
  if(place?.quote){
    const matches=(item:Element|undefined)=>item?.textContent?.trim().startsWith(place.quote)
    const at=container.children[place.index]
    const node=matches(at)?at:Array.from(container.children).find(child=>matches(child))
    if(node && !node.hasAttribute('hidden')){
      const rect=node.getBoundingClientRect()
      if(rect.height){
        pane.scrollTop+=rect.top-pane.getBoundingClientRect().top+rect.height*place.fraction
        return
      }
    }
  }
  pane.scrollTop=Math.max(0,fallback)
}

export function useLocalSpeech(documentKey:string,notify:(text:string)=>void) {
  const [speaking,setSpeaking]=useState(false)
  const epoch=useRef(0)
  function stop(){
    epoch.current++
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }
  useEffect(()=>{
    setSpeaking(false)
    return ()=>{epoch.current++;window.speechSynthesis?.cancel()}
  },[documentKey])
  function toggle(){
    if(speaking){stop();return}
    const synth=window.speechSynthesis
    const voices=synth?.getVoices().filter(v=>v.localService===true)||[]
    const voice=voices.find(v=>v.lang===navigator.language)||voices[0]
    if(!voice){notify('No offline voice available. Install a system voice or try again once voices load.');return}
    const pane=document.querySelector<HTMLElement>('.preview-pane.is-active')
    const article=pane?.querySelector('article')
    if(!pane||!article)return
    const selection=window.getSelection()
    const current=visibleBlock(article,pane)
    const blocks=Array.from(article.children) as HTMLElement[]
    const text=selection?.anchorNode && article.contains(selection.anchorNode) && selection.toString().trim()
      ?selection.toString():blocks.slice(current?blocks.indexOf(current):0).filter(b=>!b.hidden && !b.matches('pre,.front-matter,.mermaid-block')).map(b=>b.innerText).join('\n')
    const chunks=text.match(/.{1,220}(?:\s|$)|.{1,220}/gu)?.filter(s=>s.trim())
    if(!chunks?.length){notify('Select a passage to read aloud.');return}
    const generation=++epoch.current
    let index=0
    function next(){
      if(generation!==epoch.current)return
      const text=chunks?.[index++]
      if(!text){setSpeaking(false);return}
      const speech=new SpeechSynthesisUtterance(text)
      speech.voice=voice
      speech.lang=voice.lang
      speech.onend=next
      speech.onerror=()=>{if(generation===epoch.current){stop();notify('The local voice could not play this passage.')}}
      synth.speak(speech)
    }
    setSpeaking(true);next()
  }
  return {speaking,toggle}
}
