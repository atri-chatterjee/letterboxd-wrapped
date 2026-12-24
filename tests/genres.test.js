import { describe, expect, it } from 'vitest'
import { genreNames } from '../server/genres.js'

describe('genreNames', () => {
  it('names known genres and ignores anything else', () => {
    expect(genreNames([878, 53, 1])).toEqual(['Science Fiction', 'Thriller'])
    expect(genreNames(undefined)).toEqual([])
  })
})
