import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import UploadScreen from '../src/ui/UploadScreen.jsx'

const render = () => renderToStaticMarkup(createElement(UploadScreen, { onEntries: () => {} }))
const link = (html) => html.match(/<a [^>]*>/)[0]
const expectExportInNewTab = (html, url = 'https://letterboxd.com/data/export/') => {
  expect(link(html)).toContain(`href="${url}"`)
  expect(link(html)).toContain('target="_blank"')
  expect(link(html)).toContain('rel="noopener noreferrer"')
}

describe('the import page', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('starts with "Get my Wrapped" alone, and a way past it', () => {
    const html = render()
    expectExportInNewTab(html)
    expect(html).toContain('>Get my Wrapped</a>')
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
    expect(html).not.toContain('Export your data')
  })

  const device = (userAgent, maxTouchPoints = 0, touch = false) => {
    vi.stubGlobal('navigator', { userAgent, maxTouchPoints })
    vi.stubGlobal('matchMedia', () => ({ matches: touch }))
  }
  const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15'

  it.each([
    ['an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 5, true],
    ['an iPad', 'Mozilla/5.0 (iPad; CPU OS 19_0 like Mac OS X)', 5, true],
    ['an iPad that says it is a Mac, with a trackpad', MAC, 5, false],
    ['an Android phone', 'Mozilla/5.0 (Linux; Android 15) Mobile', 5, true],
    ['an Android tablet asking for desktop sites', 'Mozilla/5.0 (X11; Linux x86_64)', 5, true],
  ])('sends %s to the settings page, which the app leaves alone', (_, userAgent, touches, touch) => {
    device(userAgent, touches, touch)
    expectExportInNewTab(render(), 'https://letterboxd.com/settings/data/')
  })

  it.each([
    ['a Mac', MAC, 0],
    ['a Windows laptop with a touch screen', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10],
  ])('sends %s straight to the download, with no line about a button', (_, userAgent, touches) => {
    device(userAgent, touches)
    const html = render()
    expectExportInNewTab(html)
    expect(html).not.toContain('Export your data')
  })

  it('shows the line about the button only after "Get my Wrapped" on a phone', () => {
    device('Mozilla/5.0 (iPhone)', 5, true)
    for (const [step, shown] of [[null, false], ['yes', false], ['site', true]]) {
      vi.stubGlobal('sessionStorage', { getItem: () => step })
      expect(render(), String(step)).toContain(`class="site-hint" data-shown="${shown}">On Letterboxd, tap “Export your data”.`)
    }
  })
})
