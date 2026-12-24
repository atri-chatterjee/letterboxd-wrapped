import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import UploadScreen from '../src/ui/UploadScreen.jsx'

const render = () => renderToStaticMarkup(createElement(UploadScreen, { onEntries: () => {} }))
const link = (html) => html.match(/<a [^>]*>/)[0]
const expectExportInNewTab = (html) => {
  expect(link(html)).toContain('href="https://letterboxd.com/data/export/"')
  expect(link(html)).toContain('target="_blank"')
  expect(link(html)).toContain('rel="noopener noreferrer"')
}

describe('the import page', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('starts with "Get my data" alone, and a way past it', () => {
    const html = render()
    expectExportInNewTab(html)
    expect(html).toContain('>Get my data</a>')
    expect(html).toContain('>I already have my data</button>')
    expect(html).not.toContain('>Import<')
    expect(html).toContain('data-box="false"')
  })

  it('shows "Import" in a tab that has moved on, with the download still offered', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => 'yes' })
    const html = render()
    expectExportInNewTab(html)
    expect(html).toContain('>Import</button>')
    expect(html).toContain('>Get my data again</a>')
    expect(html).not.toContain('I already have my data')
    expect(html).toContain('data-box="true"')
    expect(html).toContain('or drop your ZIP here')
  })
})
