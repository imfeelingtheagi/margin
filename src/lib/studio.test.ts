import { renderHook, act } from '@testing-library/react'
import { emptyReadingRecord } from './readingState'
import { mergeBackup, notesMarkdown, contrast, tabSession } from './library'
import { createDocument, normalizeSettings } from './document'
import { buildNoteIndex } from './noteIndex'
import { renamePlan, imageAt, diagramAt, tableAt, tableText } from './revisions'
import { useLocalSpeech } from './reader'

describe('Margin 1.1',()=>{
  it('preserves private notes on import and exports multiline quotes',()=>{
    const record=emptyReadingRecord({id:'1',path:'/a.md',name:'a.md'})
    record.annotations.push({id:'a',offset:0,prefix:'',suffix:'',quote:'one\ntwo',note:'keep',createdAt:1,color:'pink'})
    const backup=JSON.stringify({format:'margin-reading-1',records:{'/a.md':record}})
    record.annotations[0].note='newer'
    const merged=mergeBackup({'/a.md':record},backup)
    expect(merged['/a.md'].annotations).toHaveLength(1)
    expect(notesMarkdown(Object.values(merged))).toContain('> one\n> two\n\nnewer')
    expect(()=>mergeBackup({},'{}')).toThrow()
    expect(()=>mergeBackup({},backup.replace('"/a.md":','"/b.md":'))).toThrow()
  })
  it('keeps draft and discarded text out of normal session metadata',()=>{
    const doc={...createDocument('private'),path:'/one.md',pinned:true}
    const saved=tabSession([doc,createDocument('draft')],doc.id)
    expect(JSON.parse(saved)).toEqual([{path:'/one.md',mode:'edit',pinned:true,active:true}])
  })
  it('edits only parsed, resolved wiki links and preserves code, aliases and fragments',()=>{
    const source='`[[Guide]]` [[Guide#A|label]]\n![[Guide]]\n\n```\n[[Guide]]\n```\n\n[manual](Guide.md)'
    const plan=renamePlan(buildNoteIndex([{relativePath:'Guide.md',content:'hello'},{relativePath:'Other.md',content:source}]),'Guide.md','New name.md')
    expect(plan.changes[0].after).toBe(source.replace('[[Guide#','[[/New name.md#').replace('![[Guide]]','![[/New name.md]]'))
    expect(plan.skipped).toBe(1)
  })
  it('retains alignment and escapes new pipes in grids',()=>{
    const grid=tableAt('| A | B |\n| :--- | ---: |\n| one | two |',4)
    grid.rows[2][0]='1|2'
    expect(tableText(grid.rows,'')).toContain('| :--- | ---: |\n| 1\\|2 | two |')
  })
  it('recognizes existing diagram and image source ranges',()=>{
    expect(imageAt('![sample|50](a.png)',3)).toMatchObject({alt:'sample',width:50})
    expect(diagramAt('```mermaid\npie\n```',5).body).toBe('pie')
  })
  it('uses readable default status colors and bounds interface scale',()=>{
    expect(contrast('#5b635d','#f5f3ee')).toBeGreaterThan(4.5)
    expect(contrast('#bac3bd','#202321')).toBeGreaterThan(4.5)
    expect(normalizeSettings({uiScale:1000,history:'yes'})).toMatchObject({uiScale:140,history:false,interactiveTasks:false})
  })
  it('never hands document text to a remote-only speech service',()=>{
    const speak=vi.fn(), notify=vi.fn()
    vi.stubGlobal('speechSynthesis',{getVoices:()=>[{localService:false}],speak,cancel:vi.fn()})
    try {
      const hook=renderHook(()=>useLocalSpeech('doc',notify))
      act(()=>hook.result.current.toggle())
      expect(notify).toHaveBeenCalled()
      expect(speak).not.toHaveBeenCalled()
      hook.unmount()
    } finally {vi.unstubAllGlobals()}
  })
})
