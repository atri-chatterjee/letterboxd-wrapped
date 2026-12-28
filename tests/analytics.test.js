import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inject, pageview } from '@vercel/analytics'
import vercel from '../vercel.json'
import config from '../vite.config.js'

vi.mock('@vercel/analytics', () => ({ inject: vi.fn(), pageview: vi.fn() }))

let cleanEvent, countVisits, countMovie, countDemo, script
beforeEach(async () => {
  script = new EventTarget() // stands for the tag inject() adds
  vi.stubGlobal('document', { head: { querySelector: () => script } })
  vi.resetModules() // a new page load
  ;({ cleanEvent, countVisits, countMovie, countDemo } = await import('../src/analytics.js'))
})
afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})
const scriptRuns = () => script.dispatchEvent(new Event('load'))

describe('counting visits', () => {
  it('sends an address without anything after ? or #', () => {
    for (const url of ['https://a.example/?name=someone', 'https://a.example/#diary', 'https://a.example/?a=1#b', 'https://a.example/']) {
      expect(cleanEvent({ type: 'pageview', url })).toEqual({ type: 'pageview', url: 'https://a.example/' })
    }
  })
  it('stays off on an address of this computer', () => {
    for (const host of ['localhost', '127.0.0.1', '[::1]']) countVisits(host)
    expect(inject).not.toHaveBeenCalled()
  })
  it('starts elsewhere, never in debug mode, with the address cleaned', () => {
    countVisits('a.example')
    expect(inject).toHaveBeenCalledExactlyOnceWith({ mode: 'production', beforeSend: cleanEvent })
  })
  it('is built in only by the build command in vercel.json', () => {
    const on = (command) => config({ command, mode: 'production' }).define['import.meta.env.COUNT_VISITS']
    expect(on('build')).toBe('false')
    vi.stubEnv('COUNT_VISITS', '1')
    expect([on('build'), on('serve')]).toEqual(['true', 'false'])
    vi.unstubAllEnvs()
    expect(vercel.buildCommand).toContain('COUNT_VISITS=1')
  })
})

describe('counting movies started', () => {
  it('sends one view of the fixed path per page load, once the script has run', async () => {
    countVisits('a.example')
    const sent = countMovie()
    countMovie() // another year
    expect(pageview).not.toHaveBeenCalled()
    scriptRuns()
    await sent
    countMovie()
    expect(pageview).toHaveBeenCalledExactlyOnceWith({ route: '/movie', path: '/movie' })
  })
  it('counts an example apart from a movie, each once', async () => {
    countVisits('a.example')
    const sent = countDemo()
    expect(countDemo()).toBeUndefined()
    scriptRuns()
    await sent
    expect(pageview).toHaveBeenCalledExactlyOnceWith({ route: '/demo', path: '/demo' })
    await countMovie()
    expect(pageview).toHaveBeenLastCalledWith({ route: '/movie', path: '/movie' })
  })
  it('sends nothing where visits are not counted', () => {
    countVisits('localhost')
    expect(countDemo()).toBeUndefined()
    expect(countMovie()).toBeUndefined()
    expect(pageview).not.toHaveBeenCalled()
  })
  it('keeps the made-up path through beforeSend', () => {
    expect(cleanEvent({ type: 'pageview', url: 'https://a.example/movie#x' }).url).toBe('https://a.example/movie')
  })
})
