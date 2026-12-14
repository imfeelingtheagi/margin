import {
  Bold, Braces, CheckSquare, Code2, Columns2, Eye, FilePlus2, FolderOpen, FolderTree, Heading1, Heading2,
  Image, Italic, Link, List, ListOrdered, PanelLeft, Palette, PencilLine, Quote,
  Redo2, Save, Search, Sigma, Strikethrough, Table2, Undo2, Workflow, Sparkles, BookMarked, Network, Presentation, ArrowLeft, ArrowRight, Bot,
} from 'lucide-react'
import { MoreHorizontal, Command, FileText, Headphones } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toolEntries, type Tool } from '../lib/tools'
import type { DocumentMode } from '../types'

export type FormatAction =
  | 'undo' | 'redo' | 'bold' | 'italic' | 'strike' | 'heading1' | 'heading2' | 'link'
  | 'heading3'
  | 'image' | 'code' | 'codeblock' | 'quote' | 'list' | 'ordered' | 'task' | 'table'
  | 'math' | 'mermaid'

interface ToolbarProps {
  selected: boolean
  onTool: (id:Tool)=>void
  unavailable: (id:Tool)=>boolean
  onPalette: ()=>void
  onSpeech: ()=>void
  speaking: boolean
  mode: DocumentMode
  hasDocument: boolean
  outlineOpen: boolean
  workspaceOpen: boolean
  onNew: () => void
  onOpen: () => void
  onOpenWorkspace: () => void
  onSave: () => void
  onMode: (mode: DocumentMode) => void
  onOutline: () => void
  onFind: () => void
  onAppearance: () => void
  onFormat: (action: FormatAction) => void
  onReadingTools: () => void
  readingToolsOpen: boolean
  onGraph: () => void
  onPresent: () => void
  onBack: () => void
  onForward: () => void
  canBack: boolean
  canForward: boolean
  agentOpen: boolean
  onAgent: () => void
}

const IconButton = ({ label, children, onClick, disabled = false }: {
  label: string; children: React.ReactNode; onClick: () => void; disabled?: boolean
}) => (
  <button className="icon-button" type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled}>
    {children}
  </button>
)

export function Toolbar(props: ToolbarProps) {
  const [more,setMore]=useState(false)
  const pop=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if (!more) return
    const dismiss=(event:Event)=>{ if (!pop.current?.contains(event.target as Node)) setMore(false) }
    const escape=(event:KeyboardEvent)=>{ if(event.key==='Escape'){event.preventDefault();setMore(false);trigger.current?.focus()} }
    document.addEventListener('pointerdown',dismiss)
    document.addEventListener('focusin',dismiss)
    document.addEventListener('keydown',escape)
    return ()=>{
      document.removeEventListener('pointerdown',dismiss)
      document.removeEventListener('focusin',dismiss)
      document.removeEventListener('keydown',escape)
    }
  },[more])
  const writing = props.mode!=='read' && props.hasDocument
  const formatButtons: Array<[FormatAction, string, React.ReactNode]> = [
    ['undo', 'Undo', <Undo2 />], ['redo', 'Redo', <Redo2 />],
    ['bold', 'Bold', <Bold />], ['italic', 'Italic', <Italic />], ['strike', 'Strikethrough', <Strikethrough />],
    ['heading1', 'Heading 1', <Heading1 />], ['heading2', 'Heading 2', <Heading2 />],
    ['link', 'Link', <Link />], ['image', 'Image', <Image />], ['quote', 'Blockquote', <Quote />],
    ['list', 'Bullet list', <List />], ['ordered', 'Numbered list', <ListOrdered />], ['task', 'Task list', <CheckSquare />],
    ['code', 'Inline code', <Code2 />], ['codeblock', 'Code block', <Braces />], ['table', 'Insert or format table', <Table2 />],
    ['math', 'Math', <Sigma />], ['mermaid', 'Mermaid diagram', <Workflow />],
  ]

  return (
    <>
      <header className="main-toolbar app-drag-region">
        <div className="traffic-light-space" />
        <div className="toolbar-group no-drag">
          <IconButton label="Back" disabled={!props.canBack} onClick={props.onBack}><ArrowLeft /></IconButton>
          <IconButton label="Forward" disabled={!props.canForward} onClick={props.onForward}><ArrowRight /></IconButton>
          <IconButton label={props.outlineOpen ? 'Hide sidebar' : 'Show sidebar'} onClick={props.onOutline}>
            <PanelLeft />
          </IconButton>
          <IconButton label="Open file" onClick={props.onOpen}><FolderOpen /></IconButton>
          {!props.hasDocument && <>
            <IconButton label="New document" onClick={props.onNew}><FilePlus2/></IconButton>
            <IconButton label={props.workspaceOpen?'Choose another folder':'Open folder'} onClick={props.onOpenWorkspace}><FolderTree/></IconButton>
          </>}
          {writing && <IconButton label="Save" onClick={props.onSave}><Save/></IconButton>}
        </div>
        <div className="mode-switch no-drag" role="group" aria-label="Document mode">
          <button aria-label="Read" aria-pressed={!writing} className={!writing?'is-active':''} onClick={()=>props.onMode('read')} disabled={!props.hasDocument}><Eye/> Read</button>
          <button aria-label="Write" aria-pressed={writing} className={writing?'is-active':''} onClick={()=>props.onMode('live')} disabled={!props.hasDocument}><PencilLine/> Write</button>
        </div>
        <div className="toolbar-group toolbar-group-end no-drag">
          {!writing && props.hasDocument && <button className="icon-button" aria-pressed={props.speaking} aria-label={props.speaking?'Stop reading':'Read aloud'} title="Read aloud · local voice" onClick={props.onSpeech}><Headphones/></button>}
          <IconButton label="Find" onClick={props.onFind} disabled={!props.hasDocument}><Search/></IconButton>
          <button className="icon-button type-button" aria-label="Settings" title="Reading style and settings" onClick={props.onAppearance}>Aa</button>
          <button className="notes-button" aria-label="Reading tools and connections" title="Reading tools and connections" aria-pressed={props.readingToolsOpen} onClick={props.onReadingTools}><BookMarked/><span>Notes</span></button>
          <div className="more-wrap" ref={pop}>
            <button ref={trigger} className="icon-button" aria-label="More actions" title="More actions" aria-expanded={more} onClick={()=>setMore(!more)}><MoreHorizontal/></button>
            {more && <div className="more-panel" role="group" aria-label="More actions" onClick={event=>{
              if ((event.target as Element).closest('button')) {setMore(false); trigger.current?.focus()}
            }}>
              <button onClick={props.onPalette}><Command/>Command palette</button>
              {props.hasDocument && <button onClick={props.onOpenWorkspace}><FolderTree/>Open folder</button>}
              {toolEntries.map(([id,label])=><button key={id} disabled={props.unavailable(id)} onClick={()=>props.onTool(id)}><FileText/>{label}</button>)}
              <button onClick={props.onPresent} disabled={!props.hasDocument}><Presentation/>Present document</button>
              <button onClick={props.onGraph}><Network/>Note graph</button>
              <button onClick={props.onAgent} aria-pressed={props.agentOpen}><Bot/>Agent desk</button>
            </div>}
          </div>
        </div>
      </header>

      {props.mode !== 'read' && props.hasDocument && (
        <div className="format-toolbar" role="toolbar" aria-label="Markdown formatting">
          <div className="write-layout">
            <button aria-label="Live edit" aria-pressed={props.mode==='live'} onClick={()=>props.onMode('live')}>Live</button>
            <button aria-label="Source" aria-pressed={props.mode==='edit'} onClick={()=>props.onMode('edit')}>Source</button>
            <button aria-label="Split" aria-pressed={props.mode==='split'} onClick={()=>props.onMode('split')}>Split</button>
          </div>
          {formatButtons.filter(([action])=>!props.selected || ['undo','redo','bold','italic','strike','link','quote','code','heading1','heading2','list','ordered','task'].includes(action)).map(([action, label, icon], index) => (
            <span className={(index === 2 || index === 5 || index === 7 || index === 13 || index === 15) ? 'format-break' : ''} key={action}>
              <IconButton label={label} onClick={() => props.onFormat(action)}>{icon}</IconButton>
            </span>
          ))}
          {!props.selected && <button className="grid-tool" onClick={()=>props.onTool('grid')}>Grid</button>}
        </div>
      )}
    </>
  )
}
