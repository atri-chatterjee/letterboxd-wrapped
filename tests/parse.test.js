import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { parseDay } from '../src/data/dates.js'
import { parseDiary } from '../src/data/parseDiary.js'
import { findDiaryPath, MAX_FILE_BYTES, parseExport, parseUpload } from '../src/data/parseExport.js'
import { diary, diaryCsv } from './helpers.js'

const zipOf = (files) => {
  const zip = new JSZip()
  for (const [path, text] of Object.entries(files)) zip.file(path, text)
  return zip.generateAsync({ type: 'uint8array' })
}

describe('parseDay', () => {
  it('keeps the calendar day in any time zone', () => {
    expect(parseDay('2026-01-01')).toMatchObject({ year: 2026, month: 0, day: 1, weekday: 4 })
    expect(parseDay('2025-12-31')).toMatchObject({ year: 2025, month: 11, day: 31, weekday: 3 })
  })
  it('counts one day across daylight saving changes and leap days', () => {
    const gap = (a, b) => parseDay(b).dayNumber - parseDay(a).dayNumber
    expect(gap('2026-03-08', '2026-03-09')).toBe(1)
    expect(gap('2026-11-01', '2026-11-02')).toBe(1)
    expect(gap('2024-02-28', '2024-03-01')).toBe(2)
  })
  it.each(['', undefined, '2026-02-30', '2026-13-01', '03/14/2026'])('rejects %s', (text) => {
    expect(parseDay(text)).toBeNull()
  })
})

describe('parseDiary', () => {
  it('uses Watched Date, not the logged Date', () => {
    expect(diary([['2026-05-04', 'A']])[0].watchedDate).toBe('2026-05-04')
  })
  it('handles commas, quotes and accents in titles', () => {
    const titles = ['Planes, Trains and Automobiles', 'The "Best", Film', 'Amélie', 'Dìdi (弟弟)']
    expect(diary(titles.map((title) => ['2026-01-01', title])).map((e) => e.title)).toEqual(titles)
  })
  it('turns missing or invalid ratings and years into null', () => {
    const [a, b, c] = diary([
      ['2026-01-01', 'A', '', ''],
      ['2026-01-02', 'B', 'n/a', '7'],
      ['2026-01-03', 'C', '1999', '3.5'],
    ])
    expect([a.year, a.rating, b.year, b.rating]).toEqual([null, null, null, null])
    expect([c.year, c.rating]).toEqual([1999, 3.5])
  })
  it('sorts by watched date and keeps file order within a day', () => {
    const rows = [['2026-02-02', 'C'], ['2026-01-01', 'A'], ['2026-02-02', 'D']]
    expect(diary(rows).map((e) => e.title)).toEqual(['A', 'C', 'D'])
  })
  it('counts rows it cannot place on a calendar', () => {
    const { entries, skipped } = parseDiary(diaryCsv([['', 'A'], ['2026-01-01', 'B']]))
    expect([entries.length, skipped]).toEqual([1, 1])
  })
  it('accepts a BOM and Windows line endings', () => {
    const csv = '\uFEFF' + diaryCsv([['2026-01-01', 'A']]).replaceAll('\n', '\r\n')
    expect(parseDiary(csv).entries).toHaveLength(1)
  })
  it('rejects a file without the needed columns', () => {
    expect(() => parseDiary('Foo,Bar\n1,2')).toThrow(/missing: Name, Watched Date/)
  })
})

describe('parseExport', () => {
  const main = diaryCsv([['2026-01-01', 'Main']])
  const other = diaryCsv([['2026-01-01', 'Wrong']])

  it('ignores deleted and orphaned diaries', async () => {
    const zip = await zipOf({ 'deleted/diary.csv': other, 'orphaned/diary.csv': other, 'diary.csv': main })
    expect((await parseExport(zip)).entries.map((e) => e.title)).toEqual(['Main'])
  })
  it('finds the diary inside a subfolder', async () => {
    const zip = await zipOf({
      '__MACOSX/export/diary.csv': other,
      'export/deleted/diary.csv': other,
      'export/diary.csv': main,
    })
    expect((await parseExport(zip)).entries.map((e) => e.title)).toEqual(['Main'])
  })
  it('does not fall back to a deleted diary', () => {
    expect(findDiaryPath(['deleted/diary.csv', 'watched.csv'])).toBeNull()
  })
  it('explains what is wrong with a bad upload', async () => {
    await expect(parseExport(new Uint8Array([1, 2, 3]))).rejects.toMatchObject({ code: 'not-a-zip' })
    await expect(parseExport(await zipOf({ 'a.csv': 'x' }))).rejects.toMatchObject({ code: 'no-diary' })
    await expect(parseExport(await zipOf({ 'diary.csv': diaryCsv([]) }))).rejects.toMatchObject({
      code: 'empty-diary',
    })
  })
})

describe('a file far bigger than any export', () => {
  const tooBig = { code: 'too-big', message: 'That file is too big to be a Letterboxd export.' }
  const long = 'x'.repeat(100_000)
  const rows = diaryCsv([['2026-01-01', 'Caf\u00e9 \u5f1f']])
  const zipped = (files) => {
    const zip = new JSZip()
    for (const [path, text] of Object.entries(files)) zip.file(path, text)
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  }

  it('is refused by its own size, without being read', async () => {
    const unread = () => { throw new Error('read') }
    for (const name of ['export.zip', 'diary.csv']) {
      const file = { name, size: MAX_FILE_BYTES + 1, text: unread, arrayBuffer: unread }
      await expect(parseUpload(file)).rejects.toMatchObject(tooBig)
    }
    await expect(parseExport(await zipped({ 'diary.csv': rows }), { maxFile: 10 })).rejects.toMatchObject(tooBig)
  })

  it('is refused when the diary or the reviews unzip past the limit', async () => {
    const limit = { maxUnpacked: 50_000 }
    for (const files of [{ 'diary.csv': rows + long }, { 'diary.csv': rows, 'reviews.csv': long }]) {
      const zip = await zipped(files)
      expect(zip.length).toBeLessThan(2000)
      await expect(parseExport(zip, limit)).rejects.toMatchObject(tooBig)
    }
  })

  it('is refused even when the ZIP understates the size', async () => {
    const zip = await zipped({ 'diary.csv': rows + long })
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
    // The unzipped size, in the file's own header and in the list at the end.
    for (let i = 0; i < zip.length - 28; i += 1) {
      const signature = view.getUint32(i, true)
      if (signature === 0x04034b50) view.setUint32(i + 22, 10, true)
      if (signature === 0x02014b50) view.setUint32(i + 24, 10, true)
    }
    await expect(parseExport(zip, { maxUnpacked: 50_000 })).rejects.toMatchObject(tooBig)
  })

  it('leaves a file within the limits as it was, accents and all', async () => {
    const zip = await zipped({ 'diary.csv': '\uFEFF' + rows })
    expect((await parseExport(zip)).entries.map((e) => e.title)).toEqual(['Caf\u00e9 \u5f1f'])
  })
})
