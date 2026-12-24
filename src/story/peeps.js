// One character per moviegoer type, drawn from Open Peeps. Only the one a story needs is loaded.
const FILES = import.meta.glob('../assets/peeps/*.svg', { eager: true, query: '?url&no-inline', import: 'default' })

// Drawn to the chest, so they stand on a podium.
const BUSTS = ['year-end-crammer', 'holiday-special', 'long-intermission', 'never-dark', 'fence-sitter', 'sealed-envelope', 'consensus-builder', 'opening-nighter', 'new-waver', 'instant-replay', 'punctuator', 'final-girl', 'doc-head', 'left-bank']

export const isBust = (url) => BUSTS.some((id) => url === FILES[`../assets/peeps/${id}.svg`])

export const getPeep = (type) => FILES[`../assets/peeps/${type?.id}.svg`] ?? null
