const asked = new Set()
const loaded = new Set()

/** Loads an image early, once, so it is ready when its card comes up, or known to be broken. */
export function preload(url, onError) {
  if (asked.has(url)) return
  asked.add(url)
  const image = new Image()
  image.onload = () => loaded.add(url)
  image.onerror = () => {
    asked.delete(url) // it can be tried again
    onError()
  }
  image.referrerPolicy = 'no-referrer'
  image.src = url
}

/** Whether an image has been loaded, so it can be shown without a blank moment. */
export const isLoaded = (url) => loaded.has(url)
