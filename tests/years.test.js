import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import SummaryActions from '../src/story/designs/SummaryActions.jsx'
import YearScreen from '../src/ui/YearScreen.jsx'

/** Every button in what a component returns, with its label and handlers. */
function getButtons(node) {
  if (Array.isArray(node)) return node.flatMap(getButtons)
  if (!node?.props) return []
  return [...(node.type === 'button' ? [node.props] : []), ...getButtons(node.props.children)]
}
const labels = (buttons) => buttons.map(({ children }) => String(children))

describe('the start page', () => {
  it('shows only the year and the start button', () => {
    const html = renderToStaticMarkup(createElement(YearScreen, { year: 2026, onStart: () => {} }))
    expect(html.match(/<button/g)).toHaveLength(1)
    expect(html).not.toContain('<input')
    expect(html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).join(' ')).toBe('2026 Start the movie')
  })
})

describe('the end of the movie', () => {
  const render = (props) => getButtons(SummaryActions({ image: { status: 'ready' }, years: [], ...props }))

  it('lists the other years in the order given, and the file button last', () => {
    expect(labels(render({ years: [2026, 2024, 2023] })))
      .toEqual(['Save image', 'Play again', '2026', '2024', '2023', 'Use a different file'])
  })
  it('has no list when the diary has one year', () => {
    expect(labels(render())).toEqual(['Save image', 'Play again', 'Use a different file'])
    expect(renderToStaticMarkup(createElement(SummaryActions, { image: { status: 'ready' }, years: [] }))).not.toContain('Other years')
  })
  it('starts the year that was chosen', () => {
    const onYear = vi.fn()
    render({ years: [2026, 2024], onYear }).find(({ children }) => children === 2024).onClick()
    expect(onYear.mock.calls).toEqual([[2024]])
  })
  it('keeps the years when the image fails, and waits to save until it is ready', () => {
    expect(labels(render({ image: { status: 'failed' }, years: [2025] }))).toEqual(['Play again', '2025', 'Use a different file'])
    expect(render({ image: { status: 'making' } })[0].disabled).toBe(true)
  })
})
