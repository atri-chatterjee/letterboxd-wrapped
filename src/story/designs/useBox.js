import { useLayoutEffect, useRef, useState } from 'react'

/** Returns [ref, { width, height }] of an element, kept up to date. The size is null at first. */
export function useBox() {
  const ref = useRef(null)
  const [box, setBox] = useState(null)
  useLayoutEffect(() => {
    const measure = () => setBox({ width: ref.current.clientWidth, height: ref.current.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, box]
}
