import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { AppSettings, DocumentTab } from '../types'
import { capturePlace, restorePlace, motion, visibleBlock } from '../lib/reader'
import { enhanceMarkdown, renderMarkdown } from '../lib/markdown'
import { activateReaderFindMatch, clearReaderFind, highlightReaderFind } from '../lib/readerFind'
import { applyAnnotations, applyCollapsedSections, captureTextAnchor, type ReadingRecord, type TextAnchor } from '../lib/readingState'
import type { NoteIndex } from '../lib/noteIndex'
import { enhanceNotes } from '../lib/noteRendering'
import type { ReaderImage } from './ReaderOverlays'

interface MarkdownPreviewProps {
  tab: DocumentTab
  active: boolean
  settings: AppSettings
  findQuery?: string
  findNavigation?: { sequence: number; direction: 1 | -1 }
  onFindStatus?: (current: number, total: number) => void
  onOpenLink?: (documentPath: string | null, href: string) => void
  onToggleTask?: (id: string, sourceLine: number, checked: boolean) => void
  onScroll?: (id: string, scrollTop: number) => void
  onCopyCode?: (code: string) => void
  onReady?: (id: string) => void
  restoreScroll?: boolean
  notes?: NoteIndex
  relativePath?: string
  assetDocumentPath?: (path: string) => string | null
  reading?: ReadingRecord | null
  onOpenNote?: (target: string, origin: string, wiki: boolean) => void
  onAddAnnotation?: (anchor: TextAnchor, color: 'yellow' | 'green' | 'pink') => void
  onSelectAnnotation?: (id: string) => void
  onCollapsed?: (ids: string[]) => void
  onImage?: (images: ReaderImage[], initial: number) => void
  onPlace?: (id:string, place:ReadingRecord['place'])=>void
  onProgress?: (id: string, top: number, progress: number) => void
  onAskAgent?: (text: string) => void
}

export const MarkdownPreview = memo(function MarkdownPreview({
  tab, active, settings, findQuery = '', findNavigation, onFindStatus, onOpenLink,
  onToggleTask, onScroll, onCopyCode, onReady, restoreScroll = true,
  notes, relativePath = '', assetDocumentPath, reading, onOpenNote, onAddAnnotation, onSelectAnnotation, onCollapsed, onImage, onProgress, onPlace, onAskAgent,
}: MarkdownPreviewProps) {
  const paneRef = useRef<HTMLElement>(null)
  const containerRef = useRef<HTMLElement>(null)
  const findQueryRef = useRef(findQuery)
  const findMatchesRef = useRef<HTMLElement[]>([])
  const findIndexRef = useRef(-1)
  const restoringRef = useRef(false)
  const cancelRestore = () => { restoringRef.current = false }
  const enhancementGenerationRef = useRef(0)
  const readingRef = useRef(reading)
  readingRef.current = reading
  const [selection, setSelection] = useState<{ anchor: TextAnchor; x: number; y: number } | null>(null)
  const [previewSource, setPreviewSource] = useState(() => ({ tabId: tab.id, content: tab.content }))
  const renderedContent = previewSource.tabId === tab.id ? previewSource.content : tab.content
  const previewIsStale = renderedContent !== tab.content
  const locked=tab.mode==='read' && !settings.interactiveTasks
  const html = useMemo(() => renderMarkdown(renderedContent), [renderedContent])
  const relevantNotes = useMemo(()=>/<a\s|data-margin-(?:note|embed)/i.test(html)?notes:undefined,[html,notes])
  const renderedMarkup = useMemo(() => ({ __html: html }), [html])
  findQueryRef.current = findQuery

  useEffect(() => {
    const updateSource = () => setPreviewSource((current) => (
      current.tabId === tab.id && current.content === tab.content
        ? current
        : { tabId: tab.id, content: tab.content }
    ))
    if (tab.mode !== 'split' || previewSource.tabId !== tab.id) {
      updateSource()
      return
    }
    const timer = window.setTimeout(updateSource, 280)
    return () => window.clearTimeout(timer)
  }, [previewSource.tabId, tab.content, tab.id, tab.mode])

  useEffect(() => {
    containerRef.current?.querySelectorAll<HTMLInputElement>('input[data-margin-task-line]').forEach((checkbox) => {
      checkbox.disabled = previewIsStale || locked
    })
  }, [html, previewIsStale, locked])

  const refreshFind = (query: string, requestedIndex = 0) => {
    const container = containerRef.current
    if (!container) return
    findMatchesRef.current = highlightReaderFind(container, query)
    findIndexRef.current = activateReaderFindMatch(findMatchesRef.current, requestedIndex)
    onFindStatus?.(findIndexRef.current + 1, findMatchesRef.current.length)
  }

  useEffect(() => {
    if (!active || !containerRef.current) return
    let cancelled = false
    const generation = ++enhancementGenerationRef.current
    const container = containerRef.current
    container.innerHTML = html
    if (relevantNotes) enhanceNotes(container, relevantNotes, relativePath)
    container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(link=>{
      const id=link.getAttribute('href')!.slice(1)
      if (!link.dataset.marginNote && id && typeof window.CSS?.escape==='function') {
        const hint=container.querySelector('#'+CSS.escape(id))?.textContent?.slice(0,320)
        if(hint) link.title=hint
      }
    })
    applyCollapsedSections(container, readingRef.current?.collapsed || [])
    applyAnnotations(container, readingRef.current?.annotations || [])
    container.querySelectorAll<HTMLInputElement>('input[data-margin-task-line]').forEach(box=>{box.disabled=locked||previewIsStale})
    const savedPlace=readingRef.current?.place
    // Chromium also marks scroll events caused by scrollTop and layout changes
    // as trusted. Keep the original anchor through async embeds until the user
    // navigates; otherwise an intermediate layout can overwrite their place.
    restoringRef.current = restoreScroll && (!!savedPlace || tab.readerScrollTop > 0)
    const frame = window.requestAnimationFrame(() => {
      if (restoringRef.current && paneRef.current) paneRef.current.scrollTop = tab.readerScrollTop
    })
    const timer = window.setTimeout(async () => {
      if (cancelled) return
      const isCurrent = () => !cancelled
        && generation === enhancementGenerationRef.current
        && containerRef.current === container
        && container.isConnected
      await enhanceMarkdown(container, tab.path, settings, { isCurrent, assetDocumentPath })
      if (!cancelled) {
        if (restoringRef.current && paneRef.current) restorePlace(container,paneRef.current,savedPlace,tab.readerScrollTop)
        restoringRef.current = false
        onReady?.(tab.id)
        refreshFind(findQueryRef.current)
      }
    }, 30)
    return () => {
      cancelled = true
      restoringRef.current = false
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [active, html, onReady, restoreScroll, settings.readerTheme, settings.uiTheme, settings.interactiveTasks, tab.id, tab.path, relevantNotes, relativePath, assetDocumentPath])

  useEffect(() => {
    if (!containerRef.current) return
    applyAnnotations(containerRef.current, reading?.annotations || [])
    applyCollapsedSections(containerRef.current, reading?.collapsed || [])
    if (findQueryRef.current) refreshFind(findQueryRef.current, findIndexRef.current)
  }, [reading?.annotations, reading?.collapsed, html])

  useEffect(() => { setSelection(null) }, [tab.id])

  useEffect(() => {
    if (!active || !containerRef.current) return
    const timer = window.setTimeout(() => refreshFind(findQuery), 45)
    return () => window.clearTimeout(timer)
  }, [active, findQuery, html, tab.id])

  useEffect(() => {
    const container = containerRef.current
    if (!active || !container) return
    const update = () => { if (findQueryRef.current) refreshFind(findQueryRef.current, findIndexRef.current) }
    // details.toggle does not bubble; capture it so opening/closing a callout
    // updates visible search matches without requiring the query to change.
    container.addEventListener('toggle', update, true)
    return () => container.removeEventListener('toggle', update, true)
  }, [active, tab.id])

  useEffect(() => {
    if (!active || !findNavigation || !findQuery) return
    refreshFind(findQuery, findIndexRef.current + findNavigation.direction)
  }, [active, findNavigation?.sequence])

  useEffect(() => () => {
    if (containerRef.current) clearReaderFind(containerRef.current)
  }, [])

  const handleClick = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement
    const fold = target.closest<HTMLButtonElement>('[data-margin-fold]')
    if (fold) {
      const ids = new Set(reading?.collapsed || [])
      const id = fold.dataset.marginFold!
      if (ids.has(id)) ids.delete(id); else ids.add(id)
      onCollapsed?.([...ids])
      return
    }
    const image = target.closest<HTMLImageElement>('img[src]')
    if (image && containerRef.current) {
      event.preventDefault()
      const all = Array.from(containerRef.current.querySelectorAll<HTMLImageElement>('img[src]'))
      onImage?.(all.map((img) => ({ src: img.src, alt: img.alt })), all.indexOf(image))
      return
    }
    const highlight = target.closest<HTMLElement>('[data-margin-annotation]')
    if (highlight && !window.getSelection()?.toString()) onSelectAnnotation?.(highlight.dataset.marginAnnotation!)
    const checkbox = (event.target as HTMLElement).closest<HTMLInputElement>('input[data-margin-task-line]')
    if (checkbox) {
      if (previewIsStale || locked) {
        event.preventDefault()
        checkbox.checked = !checkbox.checked
        return
      }
      const sourceLine = Number(checkbox.dataset.marginTaskLine)
      if (Number.isSafeInteger(sourceLine)) onToggleTask?.(tab.id, sourceLine, checkbox.checked)
      return
    }
    const copyButton = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-margin-copy-code]')
    if (copyButton) {
      event.preventDefault()
      const code = copyButton.parentElement?.querySelector('code')?.textContent ?? ''
      if (code) onCopyCode?.(code)
      return
    }
    const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]')
    if (!anchor) return
    if (anchor.dataset.marginNote != null) {
      event.preventDefault()
      onOpenNote?.(anchor.dataset.marginNote, anchor.dataset.marginNoteOrigin || relativePath, anchor.dataset.marginNoteKind !== 'markdown')
      return
    }
    const href = anchor.getAttribute('href') || ''
    if (href.startsWith('#')) {
      event.preventDefault()
      let headingId = href.slice(1)
      try { headingId = decodeURIComponent(headingId) } catch { /* keep the literal fragment */ }
      if (headingId) containerRef.current?.querySelector<HTMLElement>(`#${CSS.escape(headingId)}`)?.scrollIntoView({ behavior: motion(), block: 'start' })
    } else if (/^(?:https?:\/\/|mailto:)/i.test(href)) {
      event.preventDefault()
      void window.margin.openExternal(href)
    } else {
      event.preventDefault()
      if (!/^[a-z][a-z\d+.-]*:/i.test(href)) onOpenLink?.(tab.path, href)
    }
  }

  const style = {
    '--reader-size': `${settings.fontSize}px`,
    '--reader-leading': settings.lineHeight,
    '--reader-width': `${settings.contentWidth}px`,
    '--custom-bg': settings.customBackground,
    '--custom-text': settings.customText,
    '--custom-accent': settings.customAccent,
  } as React.CSSProperties

  const captureSelection = () => {
    if (tab.mode !== 'read' || !containerRef.current) return
    const chosen = window.getSelection()
    const anchor = captureTextAnchor(containerRef.current, chosen)
    if (!anchor || !chosen?.rangeCount) { setSelection(null); return }
    const bounds = chosen.getRangeAt(0).getBoundingClientRect()
    setSelection({ anchor, x: Math.max(12, Math.min(window.innerWidth - 345, bounds.left)), y: Math.max(12, Math.min(window.innerHeight - 54, bounds.top - 44)) })
  }

  return (
    <section
      ref={paneRef}
      className={`preview-pane reader-theme-${settings.readerTheme} ${active ? 'is-active' : ''}`}
      role="region"
      aria-label="Rendered preview"
      aria-hidden={!active}
      aria-busy={previewIsStale}
      style={style}
      data-preview-id={tab.id}
      tabIndex={0}
      onWheelCapture={cancelRestore}
      onPointerDownCapture={cancelRestore}
      onTouchStartCapture={cancelRestore}
      onKeyDown={event=>{
        if (['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key)) cancelRestore()
        if(event.key==='Escape' && selection){event.stopPropagation();setSelection(null);paneRef.current?.focus()}
        if(event.key==='F7'){
          event.preventDefault()
          const article=containerRef.current
          if (!article)return
          const range=document.createRange()
          const start=visibleBlock(article,event.currentTarget)||article.querySelector('p')||article
          range.selectNodeContents(start)
          const selected=window.getSelection()
          selected?.removeAllRanges();selected?.addRange(range)
          captureSelection()
          requestAnimationFrame(()=>paneRef.current?.querySelector<HTMLButtonElement>('.selection-tools button')?.focus({preventScroll:true}))
        }
      }}
      onScroll={(event) => {
        setSelection(null)
        if (restoringRef.current) return
        onScroll?.(tab.id, event.currentTarget.scrollTop)
        const pane = event.currentTarget
        if (onPlace && containerRef.current && restoreScroll) onPlace(tab.id,capturePlace(containerRef.current,pane))
        const top = pane.scrollTop
        const max = pane.scrollHeight - pane.clientHeight
        onProgress?.(tab.id, top, max > 0 ? Math.min(1, top / max) : 1)
      }}
    >
      <article
        ref={containerRef}
        className={`markdown-body reader-font-${settings.readerFont}`}
        dangerouslySetInnerHTML={renderedMarkup}
        onClick={handleClick}
        onKeyDown={event=>{
          if ((event.key==='Enter'||event.key===' ') && (event.target as HTMLElement).matches('mark[data-margin-annotation]')) {
            event.preventDefault();(event.target as HTMLElement).click()
          }
        }}
        onMouseUp={() => requestAnimationFrame(captureSelection)}
        onKeyUp={(event) => { if (event.shiftKey) captureSelection() }}
      />
      {selection && <div className="selection-tools" role="toolbar" aria-label="Annotate selection" style={{ left: selection.x, top: selection.y }} onMouseDown={(event) => event.preventDefault()}>
        <button onClick={() => { onAddAnnotation?.(selection.anchor, 'yellow'); setSelection(null); window.getSelection()?.removeAllRanges() }}>Highlight</button>
        <button onClick={() => { onAddAnnotation?.(selection.anchor, 'green'); setSelection(null); window.getSelection()?.removeAllRanges() }}>Add note</button>
        {onAskAgent && <button onClick={() => { onAskAgent(selection.anchor.quote); setSelection(null); window.getSelection()?.removeAllRanges() }}>Ask agent</button>}
        <button onClick={() => { void window.margin.copyText(selection.anchor.quote); setSelection(null) }}>Copy</button>
        <button aria-label="Dismiss selection tools" onClick={() => setSelection(null)}>×</button>
      </div>}
    </section>
  )
})
