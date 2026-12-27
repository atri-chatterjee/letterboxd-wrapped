import { afterEach, describe, expect, it, vi } from 'vitest'
import { inject } from '@vercel/analytics'
import { cleanEvent, countVisits } from '../src/analytics.js'
import vercel from '../vercel.json'
import config from '../vite.config.js'

vi.mock('@vercel/analytics', () => ({ inject: vi.fn() }))
afterEach(() => vi.clearAllMocks())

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
