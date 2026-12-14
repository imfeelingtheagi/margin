import { loadReadingLibrary, type ReadingLibrary, type ReadingRecord } from './readingState'
import { limitOpenedDocuments, mergeOpenedDocuments, MAX_OPEN_TABS } from './document'
import type { DocumentTab, DocumentMode } from '../types'

export const SESSION = 'margin:resume:v1'
export function tabSession(tabs: DocumentTab[], activeId: string | null) {
  return JSON.stringify(tabs.filter(tab => tab.path).map(({path, mode, id, pinned}) => ({ path, mode, active: id === activeId, pinned: !!pinned })))
}

export async function resumeTabs(library: ReadingLibrary) {
  const entries = JSON.parse(localStorage.getItem(SESSION) || '[]')
  if (!Array.isArray(entries)) throw new Error('Invalid session')
  let tabs: DocumentTab[] = []
  let skipped = 0, selected = ''
  for (const entry of entries.slice(0, MAX_OPEN_TABS)) {
    if (typeof entry?.path !== 'string' || tabs.some(tab => tab.path === entry.path)) continue
    try {
      const result = await window.margin.reopenDocument(entry.path)
      const docs = limitOpenedDocuments(tabs, result.documents).documents
      if (!docs.length || docs[0].path !== entry.path) { skipped++; continue }
      const merged = mergeOpenedDocuments(tabs, docs)
      const mode: DocumentMode = ['read','live','edit','split'].includes(entry.mode) ? entry.mode : 'read'
      tabs = merged.tabs.map(t => t.id === merged.activeId ? { ...t, mode, pinned: entry.pinned === true, readerScrollTop: library[entry.path]?.scrollTop || 0 } : t)
      if (entry.active) selected = merged.activeId || ''
    } catch { skipped++ }
  }
  return { tabs, selected, skipped }
}

export function mergeBackup(current: ReadingLibrary, input: string) {
  const data = JSON.parse(input)
  if (data?.format !== 'margin-reading-1' || !data.records || Array.isArray(data.records) || typeof data.records !== 'object') throw new Error('Not a Margin reading backup.')
  const records = loadReadingLibrary(JSON.stringify(data.records))
  if (Object.keys(records).length !== Object.keys(data.records).length) throw new Error('Invalid or oversized backup.')
  const merged = { ...current }
  for (const [key, record] of Object.entries(records)) {
    if (key !== record.path && !(record.path == null && key.startsWith('draft:')) ||
        record.annotations.length !== data.records[key]?.annotations?.length || Object.hasOwn(Object.prototype,key)) throw new Error('Invalid reading record.')
    const existing = current[key]
    if (!existing) { merged[key] = record; continue }
    const annotations = [...existing.annotations, ...record.annotations.filter(a => !existing.annotations.some(b => b.id === a.id))]
    if (annotations.length > 200) throw new Error('Too many highlights for ' + existing.name)
    merged[key] = { ...existing, bookmarked: existing.bookmarked || record.bookmarked, annotations }
  }
  return merged
}

export function notesMarkdown(records: ReadingRecord[]) {
  return ['# Reading notes', ...records.filter(r => r.annotations.length || r.bookmarked).map(r =>
    ['## ' + r.name, ...r.annotations.flatMap(a => ['> ' + a.quote.replaceAll('\n','\n> '), a.note])].filter(Boolean).join('\n\n')
  )].join('\n\n')
}

export function contrast(a: string, b: string) {
  const lum = (hex: string) => [1,3,5].reduce((total, i, n) => {
    const x = parseInt(hex.slice(i,i+2),16)/255
    return total + [0.2126,0.7152,0.0722][n] * (x <= 0.04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
  }, .05)
  return Math.max(lum(a), lum(b)) / Math.min(lum(a), lum(b))
}
