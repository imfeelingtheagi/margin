import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { AppSettings, DocumentTab, PrintOptions, Version, WorkspaceDescriptor, WorkspaceSearchMatch } from '../types'
import { useModal } from '../lib/useModal'
import type { NoteIndex } from '../lib/noteIndex'
import { mergeBackup, notesMarkdown } from '../lib/library'
import { renamePlan, type Replacement, type Revision } from '../lib/revisions'
import type { ReadingLibrary, ReadingRecord } from '../lib/readingState'
import { Diagram, Grid, ImageSize } from './BlockTools'
import { type Tool, tools } from '../lib/tools'

interface Props {
  tool: Tool
  tab: DocumentTab | null
  tabs: DocumentTab[]
  workspace: WorkspaceDescriptor | null
  settings: AppSettings
  index: NoteIndex
  path: string
  library: ReadingLibrary
  onClose: () => void
  onEdit: (snapshot:DocumentTab, edit:Replacement) => Promise<void>
  onRename: (tab:DocumentTab, name:string, revisions:Revision[]) => Promise<void>
  onMatch: (match:WorkspaceSearchMatch,tab?:DocumentTab) => void
  onLibrary: (lib:ReadingLibrary) => void
  onRecord: (record:ReadingRecord,id?:string) => void
  onPrint: (print:PrintOptions,preview:boolean) => Promise<string>
  buffers: {buffers:{relativePath:string;content:string}[];excludedPaths:string[]}
}

function Search({tabs,workspace,tab,onMatch,buffers,onClose}:Props) {
  const [scope,setScope]=useState('tabs')
  const [query,setQuery]=useState('')
  const [results,setResults]=useState<Array<{match:WorkspaceSearchMatch;tab?:DocumentTab}>>([])
  const [message,setMessage]=useState('')
  useEffect(()=>{
    setResults([])
    if (!query.trim()) {setMessage('');return}
    let current=true
    setMessage('Searching…')
    const timer=setTimeout(async()=>{
      try {
        if (scope==='folder') {
          const result=await window.margin.searchWorkspace({query,wholeWord:false,caseSensitive:false,...buffers})
          if (!current || result.cancelled || result.workspaceId!==workspace?.id) return
          setResults(result.matches.map(match=>({match})))
          setMessage(result.truncated || result.skippedFiles ? 'Partial results · folder limits reached or files skipped.' : result.matches.length?'':'No matches')
          return
        }
        const found:typeof results=[]
        const needle=query.toLowerCase()
        for(const item of scope==='tabs'?tabs:tab?[tab]:[]) {
          let start=0, line=1
          while(start<item.content.length && found.length<250) {
            const nl=item.content.indexOf('\n',start)
            const row=item.content.slice(start,nl<0?undefined:nl)
            const col=row.toLowerCase().indexOf(needle)
            if(col>=0) {
              const from=Math.max(0,col-50)
              found.push({tab:item,match:{name:item.name,line,column:col+1,relativePath:item.path||item.name,excerpt:row.slice(from,from+180),source:'buffer',matchStart:col-from,matchLength:needle.length}})
            }
            if(nl<0) break
            start=nl+1;line++
          }
        }
        setResults(found)
        setMessage(found.length===250?'Showing the first 250 matching lines.':found.length?'':'No matches')
      } catch(error) {if(current) setMessage(String(error))}
    },220)
    return ()=>{current=false;clearTimeout(timer);if(scope==='folder')window.margin.cancelWorkspaceSearch()}
  },[query,scope,tabs,tab,workspace,buffers])
  return <>
    <div className="work-actions"><select aria-label="Search scope" value={scope} onChange={e=>setScope(e.target.value)}>
      <option value="tabs">Open tabs</option><option value="current" disabled={!tab}>This document</option><option value="folder" disabled={!workspace}>Folder</option>
    </select>
    <input aria-label="Search text" type="search" maxLength={200} placeholder="Search Markdown source…" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <span role="status">{message || (results.length?results.length+' results':'')}</span>
    {results.map(({match,tab},i)=><button className="result" key={i} onClick={()=>{onClose();onMatch(match,tab)}}>
      <strong>{match.relativePath} · {match.line}</strong>{match.excerpt}
    </button>)}
  </>
}

function History({tab,apply,settings}:{tab:DocumentTab;apply:(edit:Replacement)=>void;settings:AppSettings}) {
  const [versions,setVersions]=useState<Version[]>([])
  const [previous,setPrevious]=useState<string>()
  const [message,setMessage]=useState('')
  const file=tab.path!
  const counter=useRef(0)
  const choose=async(id:string)=>{
    const n=++counter.current
    setPrevious(undefined)
    setMessage('')
    try{
      const content=id?await window.margin.readVersion(file,id):(await window.margin.readDocument(file)).content
      if(n===counter.current)setPrevious(content)
    }catch(e){if(n===counter.current)setMessage(String(e))}
  }
  useEffect(()=>{
    void window.margin.listVersions(file).then(setVersions).catch(e=>setMessage(String(e)))
    void choose('')
  },[file])
  return <>
    {!settings.history && <p>Enable Local version history in Settings to keep previous saves.</p>}
    <select aria-label="Compare with" onChange={e=>void choose(e.target.value)}>
      <option value="">On disk now</option>
      {versions.map(v=><option key={v.id} value={v.id}>Before save · {new Date(v.time).toLocaleString()} · {v.size} bytes</option>)}
    </select>
    {message && <p role="alert">{message}</p>}
    {previous!=null && <>
      <div className="comparison"><label>In Margin<textarea readOnly value={tab.content}/></label><label>Selected copy<textarea readOnly value={previous}/></label></div>
      {tab.content===previous?<p>These texts match.</p>:<>
        <p>Replacing the editor text is undoable. {settings.autosave?'Autosave applies to this edit.':''} A disk conflict still requires a save decision.</p>
        <button onClick={()=>apply({from:0,to:tab.content.length,insert:previous})}>Replace editor text</button>
      </>}
    </>}
  </>
}

function Print({onPrint}:Props) {
  const [print,configure]=useState<PrintOptions>({paper:'A4',margin:16,running:false,chapters:false})
  const [preview,setPreview]=useState('')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    let current=true
    setPreview('')
    const timer=setTimeout(()=>{void onPrint(print,true).then(html=>{
      if(!current)return
      const width={A4:210,A5:148,Letter:216}[print.paper]
      const style=`<style>body{box-sizing:border-box;width:min(100%,${width}mm);padding:${print.margin}mm;margin:auto}${print.chapters?'h1:not(:first-child){border-top:2px dashed currentColor;padding-top:1em}':''}</style>`
      setPreview(html.replace('</head>',()=>style+'</head>'))
    }).catch(e=>{if(current)setMessage(String(e))})},250)
    return ()=>{current=false;clearTimeout(timer)}
  },[print,onPrint])
  return <>
    <div className="work-actions">
      <select aria-label="Paper" value={print.paper} onChange={e=>configure({...print,paper:e.target.value as PrintOptions['paper']})}><option>A4</option><option>Letter</option><option>A5</option></select>
      <label>Margins · {print.margin} mm<input type="range" min="10" max="32" value={print.margin} onChange={e=>configure({...print,margin:+e.target.value})}/></label>
      <label><input type="checkbox" checked={print.chapters} onChange={e=>configure({...print,chapters:e.target.checked})}/>Page break before H1</label>
      <label><input type="checkbox" checked={print.running} onChange={e=>configure({...print,running:e.target.checked})}/>Title & page numbers</label>
    </div>
    <p>Continuous preview. Final page breaks, headers and footers appear in the PDF.</p>
    <iframe title="Print layout" sandbox="" srcDoc={preview}/>
    <button disabled={busy||!preview} onClick={()=>{setBusy(true);void onPrint(print,false).then(setMessage).catch(e=>setMessage(String(e))).finally(()=>setBusy(false))}}>Export PDF</button>
    <span role="status">{message}</span>
  </>
}

function Library({library,onLibrary,tab,onRecord}:Props) {
  const [query,setQuery]=useState('')
  const [message,setMessage]=useState('')
  const [backup,setBackup]=useState('')
  const [link,setLink]=useState<ReadingRecord>()
  const records=Object.values(library).sort((a,b)=>b.updatedAt-a.updatedAt)
  const needle=query.toLowerCase()
  const exportFile=async(json:boolean)=>{
    try{
      const body=json?JSON.stringify({format:'margin-reading-1',records:library}):notesMarkdown(records)
      if(await window.margin.exportNotes(body,json))setMessage('Saved locally.')
    }catch(e){setMessage(String(e))}
  }
  const readBackup=async()=>{
    try{
      const raw=await window.margin.importNotes()
      if(raw){mergeBackup(library,raw);setBackup(raw);setMessage('Add missing annotations and bookmarks? Existing notes win if IDs match.')}
    }catch(e){setMessage(String(e))}
  }
  const apply=()=>{
    try{
      if(backup) onLibrary(mergeBackup(library,backup))
      else if(link && tab?.path && link.key!==tab.path) {
        const next={...library}
        const record={...link,path:tab.path,key:tab.path,name:tab.name}
        delete next[link.key]
        onLibrary(mergeBackup(next,JSON.stringify({format:'margin-reading-1',records:{[tab.path]:record}})))
      }
      setMessage('Reading library updated.')
    }catch(e){setMessage(String(e))}
    setLink(undefined);setBackup('')
  }
  return <>
    <div className="work-actions">
      <button onClick={()=>void exportFile(false)}>Export Markdown</button><button onClick={()=>void exportFile(true)}>Back up JSON</button>
      <button disabled={!!link || !!backup} onClick={()=>void readBackup()}>Import backup</button>
    </div>
    <p>Backups include private notes and file paths. Import never opens the referenced files.</p>
    <strong role="status">{message}</strong>
    {(backup||link) && <div className="work-actions"><button onClick={apply}>Confirm {backup?'import':'relink'}</button>
      <button onClick={()=>{setLink(undefined);setBackup('');setMessage('')}}>Cancel</button></div>}
    <input type="search" placeholder="Find highlights, comments or files…" aria-label="Search reading notes" value={query} onChange={e=>setQuery(e.target.value)}/>
    {records.map(r=>{
      const all = r.name.toLowerCase().includes(needle)
      const items = r.annotations.filter(a=>all || (a.quote+' '+a.note).toLowerCase().includes(needle))
      if (!items.length && !all) return null
      return <section key={r.key}>
        <div className="work-actions">
          <button title={r.path||r.name} onClick={()=>onRecord(r)}>{r.bookmarked?'★ ':''}{r.name}</button>
          {tab?.path && tab.path!==r.path && <button disabled={!!link||!!backup} onClick={()=>{setLink(r);setMessage('Move reading data from '+(r.path||r.name)+' to '+tab.path+'?')}}>Relink to current file</button>}
        </div>
        {items.map(a=><button className="result" key={a.id} onClick={()=>onRecord(r,a.id)}>“{a.quote}”<strong>{a.note}</strong></button>)}
      </section>
    })}
  </>
}

function Rename({tab,path,index,run,onRename,workspace}:Props & {run:(action:()=>Promise<void>)=>void}) {
  const [name,setName]=useState(tab!.name)
  const [update,setUpdate]=useState(false)
  const plan=useMemo(()=>renamePlan(index,path,name),[index,name,path])
  const collision=index.notes.some(n=>n.relativePath.toLowerCase()===plan.dest.toLowerCase())
  return <>
    <label>New filename<input value={name} onChange={e=>{setName(e.target.value);setUpdate(false)}}/></label>
    <p>Same folder only. Preview covers indexed wiki links. Standard Markdown links, ambiguous targets and unindexed files need manual review. {plan.skipped} known references skipped.</p>
    {plan.changes.map(rev=><details key={rev.path}><summary>{rev.path} · {rev.count} changes</summary>
      <div className="comparison"><textarea readOnly aria-label="Original" value={rev.before}/><textarea readOnly aria-label="Proposed" value={rev.after}/></div>
    </details>)}
    {plan.changes.length>0 && <label><input type="checkbox" checked={update} onChange={e=>setUpdate(e.target.checked)}/> Update these wiki links in their editors (subject to autosave)</label>}
    {collision && name!==tab!.name && <p role="alert">This name is already in use.</p>}
    <button disabled={!workspace || collision || !/\.md$/i.test(name) || tab?.saveState!=='saved'} onClick={()=>run(()=>onRename(tab!,name,update?plan.changes:[]))}>Rename file</button>
  </>
}

export default function Workbench(props:Props) {
  const {tool,onEdit,onClose,settings}=props
  const [tab]=useState(props.tab)
  const [initialPath]=useState(props.path)
  const [initialIndex]=useState(props.index)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const ref=useModal(()=>{if(!busy)onClose()})
  const run=async(action:()=>Promise<void>)=>{
    if(busy)return
    setBusy(true);setError('')
    try{await action();onClose()}catch(e){setError(String(e));setBusy(false)}
  }
  const apply=(edit:Replacement)=>{if(tab)void run(()=>onEdit(tab,edit))}
  return <div className="modal-backdrop">
    <section ref={ref} className="workbench" role="dialog" aria-label={tools[tool]} aria-modal="true">
      <header><h2>{tools[tool]}</h2><button className="icon-button" aria-label="Close tool" disabled={busy} onClick={onClose}><X/></button></header>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {tool==='library' && <Library {...props}/>}
        {tool==='search' && <Search {...props}/>}
        {tab && tool==='grid' && <Grid {...{tab,settings,apply}}/>}
        {tab && tool==='diagram' && <Diagram {...{tab,settings,apply}}/>}
        {tab && tool==='image' && <ImageSize {...{tab,settings,apply}}/>}
        {tab?.path && tool==='history' && <History {...{tab,settings,apply}}/>}
        {tab?.path && tool==='rename' && <Rename {...props} tab={tab} path={initialPath} index={initialIndex} run={run}/>}
        {tab && tool==='print' && <Print {...props}/>}
      </fieldset>
    </section>
  </div>
}
