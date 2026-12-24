import logoUrl from '../assets/letterboxd-logo-h.svg?no-inline'

export const IMAGE = { width: 1080, height: 1920 }
const MARGIN = 72
const INNER = IMAGE.width - MARGIN * 2
const FOOTER = 132
const POSTER_GAP = 18
const POSTER = { width: (INNER - POSTER_GAP * 4) / 5, height: ((INNER - POSTER_GAP * 4) / 5) * 1.5 }
const GAP = 52
const FACT_HEIGHT = 160
// Letterboxd's logo is used as supplied, only scaled. Its file has empty space around the
// lettering, so these say where that starts, ends and sits, in the file's own units.
const LOGO = { width: 500, height: 110, left: 31, right: 469.73, baseline: 75.84, capHeight: 42, scale: 0.8 }

const serif = (size) => `400 ${size}px "Young Serif", serif`
const sans = (size) => `500 ${size}px "Libre Franklin Variable", sans-serif`

function getColors() {
  const style = getComputedStyle(document.documentElement)
  return Object.fromEntries(
    ['picture', 'seat', 'light', 'dim', 'green'].map((name) => [name, style.getPropertyValue(`--${name}`)]),
  )
}

/**
 * A poster that a canvas may use, or null. It is fetched again on purpose: TMDB only
 * allows reuse when asked, and the copy cached by the cards was loaded without asking.
 */
async function loadPoster(url) {
  if (!url) return null
  try {
    const response = await fetch(url, {
      cache: 'reload', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000),
    })
    return response.ok ? await createImageBitmap(await response.blob()) : null
  } catch {
    return null
  }
}

/** Letterboxd's logo, or null if it can't be loaded. */
function loadLogo() {
  return new Promise((resolve) => {
    const image = new Image(LOGO.width, LOGO.height)
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    setTimeout(resolve, 8000, null)
    image.src = logoUrl
  })
}

/** Shrinks text to fit a width, down to `min`, then shortens it. */
function fitText(ctx, text, font, max, min, width) {
  for (let size = max; size >= min; size -= 2) {
    ctx.font = font(size)
    if (ctx.measureText(text).width <= width) return text
  }
  const chars = [...text]
  while (chars.length && ctx.measureText(`${chars.join('')}…`).width > width) chars.pop()
  return `${chars.join('').trimEnd()}…`
}

function wrapText(ctx, text, width, maxLines) {
  const lines = ['']
  for (const word of text.split(/\s+/)) {
    const line = `${lines.at(-1)} ${word}`.trim()
    if (lines.at(-1) === '' || ctx.measureText(line).width <= width) lines[lines.length - 1] = line
    else lines.push(word)
  }
  return lines.slice(0, maxLines)
}

function drawPoster(ctx, colors, film, image, x, y) {
  const { width, height } = POSTER
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, width, height)
  ctx.clip()
  ctx.fillStyle = colors.seat
  ctx.fillRect(x, y, width, height)
  if (image) {
    const scale = Math.max(width / image.width, height / image.height)
    const [w, h] = [image.width * scale, image.height * scale]
    ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h)
  } else {
    ctx.fillStyle = colors.light
    ctx.textAlign = 'center'
    ctx.font = serif(24)
    const lines = wrapText(ctx, film.title, width - 24, 6)
    lines.forEach((line, i) => ctx.fillText(line, x + width / 2, y + height / 2 + (i - (lines.length - 1) / 2) * 28 + 8, width - 16))
  }
  ctx.restore()
}

/** The logo and "Wrapped" as one line, with capitals of the same height. Words alone if there is no logo. */
function drawName(ctx, colors, logo, x, base) {
  if (!logo) {
    ctx.font = sans(36)
    ctx.fillStyle = colors.dim
    ctx.fillText('Letterboxd Wrapped', x, base)
    return
  }
  const { width, height, left, right, baseline, capHeight, scale } = LOGO
  ctx.drawImage(logo, x - left * scale, base - baseline * scale, width * scale, height * scale)
  ctx.font = serif(100)
  const size = (100 * capHeight * scale) / ctx.measureText('W').actualBoundingBoxAscent
  ctx.font = serif(size)
  ctx.fillStyle = colors.light
  ctx.fillText('Wrapped', x + (right - left) * scale + size * 0.28, base)
}

/**
 * Where the ink of `string` lies around the point it is drawn at, read from the pixels.
 * measureText can't be asked: WebKit draws the lining digits but gives the old-style ones' bounds.
 */
function measureInk(string, font) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1600, height: 800 })
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const [x, y] = [200, 550]
  ctx.font = font
  ctx.fillText(string, x, y)
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  let [left, right, top, bottom] = [canvas.width, 0, canvas.height, 0]
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 128) continue
    const [px, py] = [(i >> 2) % canvas.width, Math.floor((i >> 2) / canvas.width)]
    ;[left, right, top, bottom] = [Math.min(left, px), Math.max(right, px + 1), Math.min(top, py), Math.max(bottom, py + 1)]
  }
  return { left: x - left, right: right - x, ascent: y - top, descent: bottom - y }
}

/** Draws from the bottom up; the green field with the year takes whatever height is left. */
function draw(ctx, { year, films, facts, type }, images, logo) {
  const colors = getColors()
  const { width, height } = IMAGE
  const text = (string, x, y, color) => {
    ctx.fillStyle = color
    ctx.fillText(string, x, y)
  }
  const hasPosters = images.some(Boolean)
  const lineHeight = hasPosters ? 78 : 100
  const factRows = Math.ceil(facts.length / 2)

  ctx.fillStyle = colors.picture
  ctx.fillRect(0, 0, width, height)
  ctx.textBaseline = 'alphabetic'

  drawName(ctx, colors, logo, MARGIN, height - MARGIN)

  let y = height - FOOTER - GAP
  if (type) {
    const name = fitText(ctx, type, serif, 92, 48, INNER) // 48 leaves room for every name in full
    text(name, MARGIN, y - 14, colors.light)
    y -= 92 + GAP
  }

  facts.forEach(({ value, label }, i) => {
    const x = MARGIN + (i % 2) * (INNER / 2)
    const base = y - (factRows - 1 - Math.floor(i / 2)) * FACT_HEIGHT
    ctx.font = sans(36)
    text(label, x, base, colors.dim)
    text(fitText(ctx, value, serif, 84, 48, INNER / 2 - 24), x, base - 58, colors.light)
  })
  y -= factRows * FACT_HEIGHT - 16 + GAP

  if (films.length) {
    films.forEach((film, i) => {
      const base = y - (films.length - 1 - i) * lineHeight - 14
      text(fitText(ctx, film.title, serif, hasPosters ? 52 : 72, 48, INNER), MARGIN, base, colors.light)
    })
    y -= films.length * lineHeight + GAP / 2
  }

  const edge = hasPosters ? y - POSTER.height / 2 - 20 : y - 12
  ctx.fillStyle = colors.green
  ctx.fillRect(0, 0, width, edge)
  if (hasPosters) {
    films.forEach((film, i) =>
      drawPoster(ctx, colors, film, images[i], MARGIN + i * (POSTER.width + POSTER_GAP), edge - POSTER.height / 2))
  }

  // The year fills the width, measured by its ink so it lines up with the margin.
  const wide = measureInk(String(year), serif(400))
  const size = (400 * INNER) / (wide.left + wide.right)
  const ink = measureInk(String(year), serif(size))
  ctx.font = sans(46)
  const label = ctx.measureText('My year in film').actualBoundingBoxAscent
  // Label and year together sit halfway down the green that is clear of the posters.
  const clear = hasPosters ? edge - POSTER.height / 2 : edge
  const space = (clear - label - 36 - ink.ascent - ink.descent) / 2
  const base = clear - space - ink.descent
  text('My year in film', MARGIN, base - ink.ascent - 36, '#fff')
  ctx.font = serif(size)
  text(String(year), MARGIN + ink.left, base, '#fff')
}

/** Makes the 9:16 summary, from getSummary, as a PNG, without anything leaving the browser. */
export async function makeSummaryImage(summary) {
  const words = `${JSON.stringify(summary)} Letterboxd Wrapped`
  const [images, logo] = await Promise.all([
    Promise.all(summary.films.map((film) => loadPoster(film.poster))),
    loadLogo(),
    document.fonts.load(serif(40), words),
    document.fonts.load(sans(40), words),
  ])
  const canvas = Object.assign(document.createElement('canvas'), IMAGE)
  draw(canvas.getContext('2d'), summary, images, logo)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('The browser could not make the image')
  return new File([blob], `letterboxd-wrapped-${summary.year}.png`, { type: 'image/png' })
}

/** Opens the share sheet on a phone, which is where "save to photos" is; downloads elsewhere. */
export async function saveImage({ file, url }) {
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (problem) {
      if (problem.name === 'AbortError') return // closed without choosing anything
    }
  }
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
}
