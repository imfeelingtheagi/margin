import { useEffect, useRef, useState } from 'react'
import { enhanceMarkdown, renderMarkdown } from '../lib/markdown'
import { diagramAt, imageAt, tableAt, tableText, type Replacement } from '../lib/revisions'
import type { AppSettings, DocumentTab } from '../types'

type Props = { tab: DocumentTab; settings: AppSettings; apply: (edit: Replacement) => void }

export function ImageSize({tab,apply}: Props) {
  const image = imageAt(tab.content,tab.selectionHead)
  const [width,setWidth] = useState(image?.width || 480)
  if (!image) return <p>Place the cursor inside a Markdown image in Source, then reopen this tool.</p>
  return <>
    <p>{image.alt || image.url}</p>
    <label>Width in pixels <input type="number" value={width} min={16} max={4096} onChange={e=>setWidth(Number(e.target.value))}/></label>
    <input type="range" aria-label="Adjust image width" min="16" max="4096" value={width} onChange={e=>setWidth(+e.target.value)}/>
    <p>Uses the Markdown extension <code>![alt|width](path)</code>. Other readers may display the width in the alt text.</p>
    <button disabled={!Number.isInteger(width) || width<16 || width>4096} onClick={()=>apply({...image,insert:'!['+image.alt+'|'+width+']('+image.url+')'})}>Resize image</button>
  </>
}

export function Diagram({tab,apply,settings}: Props) {
  const [block] = useState(()=>diagramAt(tab.content,tab.selectionHead))
  const [source,setSource] = useState(block.body)
  const ref = useRef<HTMLDivElement>(null)
  const fenced = '```mermaid\n'+source+'\n```'
  const invalid = !source.trim() || /^\s*```/m.test(source)
  useEffect(()=>{
    let active = true
    const timer = setTimeout(()=>{
      const preview = ref.current
      if (!preview) return
      preview.innerHTML = invalid ? '' : renderMarkdown(fenced)
      void enhanceMarkdown(preview,null,settings,{interactive:false,isCurrent:()=>active})
    },350)
    return ()=>{active=false;clearTimeout(timer)}
  },[fenced,settings,invalid])
  return <>
    <label>Mermaid source<textarea rows={7} spellCheck={false} value={source} maxLength={50000} onChange={e=>setSource(e.target.value)}/></label>
    {invalid && <p role="alert">Enter Mermaid text without code fences.</p>}
    <div ref={ref} className="diagram-preview" aria-live="polite"/>
    <button disabled={invalid} onClick={()=>apply({...block,insert:block.from===block.to?'\n\n'+fenced+'\n\n':fenced})}>Apply diagram</button>
  </>
}

function move<T>(list:T[], i:number, by:number) {
  const next = list.slice()
  next.splice(i+by,0,...next.splice(i,1))
  return next
}

export function Grid({tab,apply}: Props) {
  const [grid] = useState(()=>{
    try { return tableAt(tab.content, tab.selectionHead) } catch { return null }
  })
  const [rows,setRows] = useState(grid?.rows || [])
  const [r,setR] = useState(0), [c,setC] = useState(0)
  if (!grid) return <p>Edit tables above 2,000 cells in Source.</p>
  const width = rows[0].length
  const text = tableText(rows,grid.indent)
  return <>
    <p>Select a cell to move or remove its row or column. The first row stays as the header.</p>
    <div className="work-actions">
      <button disabled={width*(rows.length+1)>2000} onClick={()=>setRows([...rows,Array(width).fill('')])}>+ Row</button>
      <button disabled={r<3} onClick={()=>{setRows(move(rows,r,-1));setR(r-1)}}>Up</button>
      <button disabled={!r || r===rows.length-1} onClick={()=>{setRows(move(rows,r,1));setR(r+1)}}>Down</button>
      <button disabled={!r} onClick={()=>{setRows(rows.filter((_,i)=>i!==r));setR(0)}}>Remove row</button>
    </div>
    <div className="grid-scroll"><table><tbody>{rows.map((row,i)=>i!==1 && <tr key={i}>{row.map((value,j)=><td key={j}>
      <input aria-label={`${i || 'Header'}, column ${j+1}`} value={value} className={i===r&&j===c?'current-cell':''}
        onFocus={()=>{setR(i);setC(j)}} onChange={e=>setRows(rows.map((line,k)=>k===i?line.map((cell,l)=>l===j?e.target.value:cell):line))}/>
    </td>)}</tr>)}</tbody></table></div>
    <div className="work-actions">
      <button disabled={(width+1)*rows.length>2000} onClick={()=>setRows(rows.map((row,i)=>[...row,i===1?'---':'']))}>+ Column</button>
      <button disabled={!c} onClick={()=>{setRows(rows.map(row=>move(row,c,-1)));setC(c-1)}}>Left</button>
      <button disabled={c===width-1} onClick={()=>{setRows(rows.map(row=>move(row,c,1)));setC(c+1)}}>Right</button>
      <button disabled={width<=2} onClick={()=>{setRows(rows.map(row=>row.filter((_,i)=>i!==c)));setC(0)}}>Remove column</button>
    </div>
    <button onClick={()=>apply({...grid,insert:grid.fresh?'\n\n'+text+'\n\n':text})}>Apply table</button>
  </>
}
