import { useEffect, useState } from 'react'
import { getSummary } from './summary.js'
import { makeSummaryImage } from './summaryImage.js'

/** Resolves once the image can be shown without a blank moment. */
async function makeImage(summary) {
  const file = await makeSummaryImage(summary)
  const url = URL.createObjectURL(file)
  const preview = Object.assign(new Image(), { src: url })
  await preview.decode().catch(() => {}) // only makes the swap smoother
  return { status: 'ready', file, url, preview }
}

/**
 * { status: 'making' | 'ready' | 'failed', file, url }. Made again if one of its posters
 * arrives late; until that is finished, the complete earlier image stays up and can be saved.
 * `stats` may be null while `enabled` is false.
 */
export function useSummaryImage(stats, enabled) {
  const [image, setImage] = useState({ status: 'making' })
  // Compared as text: stats change with every batch of posters, the summary rarely does.
  const summary = stats && JSON.stringify(getSummary(stats))

  useEffect(() => {
    if (!enabled) return
    let current = true
    makeImage(JSON.parse(summary)).then(
      (made) => (current ? setImage(made) : URL.revokeObjectURL(made.url)),
      () => current && setImage((now) => (now.file ? now : { status: 'failed' })),
    )
    return () => {
      current = false
    }
  }, [summary, enabled])

  // Runs when a newer image takes over, and when the story closes.
  useEffect(() => () => image.url && URL.revokeObjectURL(image.url), [image.url])
  return image
}
