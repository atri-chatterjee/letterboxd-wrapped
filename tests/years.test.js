import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import SummaryActions from '../src/story/designs/SummaryActions.jsx'
import YearScreen from '../src/ui/YearScreen.jsx'

/** Every button in what a component returns, with its label and handlers. */
function getButtons(node) {
  if (Array.isArray(node)) return node.flatMap(getButtons)
  if (!node?.props) return []
  if (typeof node.type === 'function') return getButtons(node.type(node.props))
  return [...(['button', 'option'].includes(node.type) ? [node.props] : []), ...getButtons(node.props.children)]
}
const labels = (buttons) => buttons.map(({ children }) => String(children))

describe('the start page', () => {
  it('shows only the name and the start button', () => {
    const html = renderToStaticMarkup(createElement(YearScreen, { onStart: () => {} }))
    expect(html.match(/<button/g)).toHaveLength(1)
    expect(html).not.toContain('<input')
    expect(html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).join(' ')).toBe('Wrapped Start the movie')
  })
})

describe('the end of the movie', () => {
  const render = (props) => getButtons(SummaryActions({ image: { status: 'ready' }, years: [], ...props }))

  const markup = (years) => renderToStaticMarkup(createElement(SummaryActions, { image: { status: 'ready' }, years }))
  /** The dropdown's own props. */
  const dropdown = (years, onYear) => {
    const find = (node) => [node].flat().flatMap((child) => {
      if (!child?.props) return []
      if (typeof child.type === 'function') return find(child.type(child.props))
      return child.type === 'select' ? [child.props] : find(child.props.children)
    })
    return find(SummaryActions({ image: { status: 'ready' }, years, onYear }))[0]
  }

  it('lists the other years in a dropdown, in the order given, before the file button', () => {
    expect(labels(render({ years: [2026, 2024, 2023] })))
      .toEqual(['Share', 'Play again', 'Select a different year', '2026', '2024', '2023', 'Use a different file'])
    expect(markup([2024])).toContain('aria-label="Select a different year"')
  })
  it('has no dropdown when the diary has one year', () => {
    expect(labels(render())).toEqual(['Share', 'Play again', 'Use a different file'])
    expect(markup([])).not.toContain('<select')
  })
  it('starts the year that was chosen', () => {
    const onYear = vi.fn()
    dropdown([2026, 2024], onYear).onChange({ currentTarget: { value: '2024', dataset: {} } })
    expect(onYear.mock.calls).toEqual([[2024]])
  })
  it('waits for Enter when the keys are stepping through years', () => {
    const onYear = vi.fn()
    const { onKeyDown, onChange } = dropdown([2026, 2024], onYear)
    const select = { value: '2026', dataset: {} }
    onKeyDown({ key: 'ArrowDown', currentTarget: select })
    onChange({ currentTarget: select })
    expect(onYear).not.toHaveBeenCalled()
    onKeyDown({ key: 'Enter', currentTarget: select })
    expect(onYear.mock.calls).toEqual([[2026]])
  })
  it('keeps the years when the image fails, and waits to save until it is ready', () => {
    expect(labels(render({ image: { status: 'failed' }, years: [2025] }))).toEqual(['Play again', 'Select a different year', '2025', 'Use a different file'])
    expect(render({ image: { status: 'making' } })[0].disabled).toBe(true)
  })
})
