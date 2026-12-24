// Rough widths in average characters: Chinese, Japanese and Korean count double.
const charWidth = (char) => (char.codePointAt(0) > 0x2e80 ? 2 : /[MWmw]/.test(char) ? 1.5 : 1)
const widthOf = (text) => [...text].reduce((sum, char) => sum + charWidth(char), 0)

/** Line lengths, in characters, that a title needs on wide and narrow screens. */
export function getTitleFit(text) {
  const total = widthOf(text)
  const longestWord = Math.max(...text.split(/\s+/).map(widthOf))
  const oneLine = total <= 16
  return {
    oneLine,
    wide: Math.max(4, oneLine ? total : Math.max(longestWord, Math.ceil(total * 0.6))),
    narrow: Math.max(4, longestWord, Math.ceil(total * 0.4)),
  }
}

/** A title card, as large as its own words allow. */
export default function Title({ as: Tag = 'h2', className = '', children }) {
  const { oneLine, wide, narrow } = getTitleFit(children)
  return (
    <Tag className={`title ${className}`} data-one-line={oneLine} style={{ '--wide': wide, '--narrow': narrow }}>
      {children}
    </Tag>
  )
}
