import { fireEvent, render, screen } from '@testing-library/react'
import { createDocument, DEFAULT_SETTINGS } from '../lib/document'
import { emptyReadingRecord } from '../lib/readingState'
import { MarkdownPreview } from './MarkdownPreview'

describe('MarkdownPreview', () => {
  it('reports a reading position before a document can unmount or close', () => {
    const tab = { ...createDocument('# Heading\n\nParagraph.'), mode: 'read' as const }
    const onProgress = vi.fn()
    const { unmount } = render(<MarkdownPreview tab={tab} active settings={DEFAULT_SETTINGS} onProgress={onProgress} />)
    const pane = screen.getByRole('region', { name: 'Rendered preview' })
    Object.defineProperties(pane, { scrollTop: { value: 300, configurable: true }, scrollHeight: { value: 1000, configurable: true }, clientHeight: { value: 400, configurable: true } })
    fireEvent.scroll(pane)
    unmount()
    expect(onProgress).toHaveBeenCalledWith(tab.id, 300, .5)
  })
  it.each([false, true])('keeps the saved passage through layout changes unless the reader intervenes (%s)', async (intervene) => {
    const tab = { ...createDocument('# Heading\n\nSaved passage'), mode: 'read' as const, readerScrollTop: 1200 }
    const reading = { ...emptyReadingRecord(tab), place: { index: 1, quote: 'Saved passage', fraction: 0 } }
    const onReady = vi.fn(), onProgress = vi.fn()
    render(<MarkdownPreview tab={tab} active settings={DEFAULT_SETTINGS} reading={reading} onReady={onReady} onProgress={onProgress} />)
    const pane = screen.getByRole('region', { name: 'Rendered preview' })
    const paragraph = screen.getByText('Saved passage')
    vi.spyOn(paragraph, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 1450 - pane.scrollTop, 500, 40))
    pane.scrollTop = 1200
    fireEvent.scroll(pane)
    expect(onProgress).not.toHaveBeenCalled()
    if (intervene) {
      fireEvent.wheel(pane)
      pane.scrollTop = 800
      fireEvent.scroll(pane)
      expect(onProgress).toHaveBeenCalledWith(tab.id, 800, 1)
    }
    await vi.waitFor(() => expect(onReady).toHaveBeenCalled())
    expect(pane.scrollTop).toEqual(intervene ? 800 : 1450)
  })
  it('enhances preview code blocks after rendering', async () => {
    const tab = {
      ...createDocument('```js\nconst local = true\n```'),
      mode: 'read' as const,
    }

    const { rerender } = render(<MarkdownPreview tab={tab} active settings={DEFAULT_SETTINGS} />)

    const copyButton = await screen.findByRole('button', { name: 'Copy code block' })
    expect(copyButton).toHaveTextContent('Copy')

    rerender(<MarkdownPreview tab={{ ...tab, readerScrollTop: 120 }} active settings={DEFAULT_SETTINGS} />)

    expect(screen.getByRole('button', { name: 'Copy code block' })).toBe(copyButton)
  })

  it('reports task clicks with their source line and checked state', () => {
    const tab = {
      ...createDocument('- [ ] Ship the preview'),
      mode: 'read' as const,
    }
    const onToggleTask = vi.fn()
    const {rerender}=render(<MarkdownPreview tab={tab} active settings={DEFAULT_SETTINGS} onToggleTask={onToggleTask} />)
    expect(screen.getByRole('checkbox', {name:'Ship the preview'})).toBeDisabled()
    rerender(<MarkdownPreview tab={tab} active settings={{...DEFAULT_SETTINGS, interactiveTasks:true}} onToggleTask={onToggleTask} />)

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ship the preview' }))

    expect(onToggleTask).toHaveBeenCalledWith(tab.id, 0, true)
  })

  it('disables stale split-preview tasks until the debounced source catches up', () => {
    const tab = {
      ...createDocument('- [ ] Ship the preview'),
      mode: 'split' as const,
    }
    const onToggleTask = vi.fn()
    const { rerender } = render(<MarkdownPreview tab={tab} active settings={DEFAULT_SETTINGS} onToggleTask={onToggleTask} />)

    rerender(<MarkdownPreview tab={{ ...tab, content: 'New first line\n- [ ] Ship the preview' }} active settings={DEFAULT_SETTINGS} onToggleTask={onToggleTask} />)

    const checkbox = screen.getByRole('checkbox', { name: 'Ship the preview' })
    expect(checkbox).toBeDisabled()
    fireEvent.click(checkbox)
    expect(onToggleTask).not.toHaveBeenCalled()
  })

  it('refreshes find results when a closed callout is opened', async () => {
    const tab = { ...createDocument('> [!note]- Details\n> Hidden needle.'), mode: 'read' as const }
    const onFindStatus = vi.fn()
    render(<MarkdownPreview tab={tab} active settings={DEFAULT_SETTINGS} findQuery="needle" onFindStatus={onFindStatus} />)
    await vi.waitFor(() => expect(onFindStatus).toHaveBeenLastCalledWith(0, 0))
    const callout = document.querySelector<HTMLDetailsElement>('details.markdown-callout')!
    callout.open = true
    fireEvent(callout, new Event('toggle'))
    expect(document.querySelector('mark[data-margin-reader-find]')).toHaveTextContent('needle')
    expect(onFindStatus).toHaveBeenLastCalledWith(1, 1)
  })
})
