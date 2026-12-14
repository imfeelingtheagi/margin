import { resolveNote, type NoteIndex } from './noteIndex'
import { findMarkdownTableAt } from './markdownTable'

export interface Replacement { from: number; to: number; insert: string }
export interface Revision { path: string; before: string; after: string; count: number }

// Only replace targets identified by the inline parser. If a quote/list indent or
// another transform makes the source location uncertain, leave it for review.
export function renamePlan(index: NoteIndex, source: string, filename: string) {
  const dest = [...source.split('/').slice(0,-1), filename].join('/')
  const changes: Revision[] = []
  let skipped = 0
  for (const note of index.notes) {
    if (note.relativePath.startsWith('@open/')) continue
    let lines: string[] | undefined
    const edits = new Map<number, Replacement[]>()
    for (const link of note.links) {
      if (!link.target.split(/[?#]/)[0] || resolveNote(index, link.target, note.relativePath, link.wiki)?.note.relativePath !== source) continue
      if (!link.wiki || link.column == null) { skipped++; continue }
      lines ??= note.content.split('\n')
      const line = lines[link.line - 1] || ''
      const from = link.column
      const name = link.target.split(/[?#]/)[0]
      if (line.slice(from-2,from) !== '[[' || !line.startsWith(link.target,from)) { skipped++; continue }
      const list = edits.get(link.line - 1) || []
      list.push({from, to:from+name.length, insert:'/' + dest})
      edits.set(link.line - 1, list)
    }
    if (!lines || !edits.size) continue
    let count = 0
    for (const [row, replacements] of edits) {
      for (const {from,to,insert} of replacements.sort((a,b)=>b.from-a.from)) {
        lines[row] = lines[row].slice(0,from) + insert + lines[row].slice(to)
        count++
      }
    }
    changes.push({path:note.relativePath,before:note.content,after:lines.join('\n'),count})
  }
  return { dest, changes, skipped }
}

export function tableAt(text:string, cursor:number) {
  const table = findMarkdownTableAt(text, cursor)
  if (table && table.rows.length * table.columnCount > 2000) throw new Error('Edit tables above 2,000 cells in Source.')
  const rows = table?.rows.map(row => row.cells.map(cell => cell.text)) || [['Name','Value'],['---','---'],['','']]
  return { from:table?.from ?? cursor, to:table?.to ?? cursor, rows, indent: table?.indent ?? '', fresh: !table }
}

export function tableText(rows: string[][], indent: string) {
  return rows.map(row=>indent+'| '+row.map(value=>value.replace(/(\\*)\|/g, (pipe,slashes)=>slashes.length%2 ? pipe : '\\'+pipe)).join(' | ')+' |').join('\n')
}

export function diagramAt(text: string, cursor: number) {
  const fences = /^([`~]{3,})mermaid[ \t]*\n([\s\S]*?)^\1[ \t]*$/gm
  for (const match of text.matchAll(fences)) {
    if (cursor >= match.index && cursor <= match.index + match[0].length) return { from:match.index, to:match.index + match[0].length, body:match[2].trimEnd() }
  }
  return {from:cursor, to:cursor, body:'flowchart LR\n  Draft --> Review --> Publish'}
}

export function imageAt(text:string,cursor:number) {
  const start = text.lastIndexOf('\n',cursor-1)+1
  const line = text.slice(start).split('\n',1)[0]
  for (const m of line.matchAll(/!\[([^\]]*)\]\(([^)\n]+)\)/g)) {
    const from = start+m.index, to = from+m[0].length
    if (cursor < from || cursor > to) continue
    const parts = m[1].match(/^(.*?)(?:\|(\d{1,4}))?$/)!
    return {from,to,alt:parts[1],width:Number(parts[2] || 480),url:m[2]}
  }
  return null
}
