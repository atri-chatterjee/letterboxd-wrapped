import { useState } from 'react'
import './Poster.css'

/**
 * A film's poster, or its title and year on a plain card when there is no image.
 * Set the size with a width, through `className` or `style`; the height follows.
 * Pass aria-hidden when the title is already in text beside it.
 */
export default function Poster({ film, className = '', ...rest }) {
  const { title, year, poster } = film
  const [loaded, setLoaded] = useState(null) // the URL that has loaded, so a new film starts again
  return (
    <div className={`poster ${className}`} {...rest}>
      <p className="poster-title">{title}</p>
      {year && <p className="poster-year">{year}</p>}
      {poster && (
        <img
          src={poster}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          data-loaded={loaded === poster}
          onLoad={() => setLoaded(poster)}
        />
      )}
    </div>
  )
}
