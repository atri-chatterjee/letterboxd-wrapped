import logo from './tmdb.svg'
import './Poster.css'

/** TMDB's terms require its logo and this exact sentence wherever its data is used. */
export default function TmdbCredit() {
  return (
    <p className="tmdb-credit">
      <img src={logo} alt="TMDB" width="273" height="36" />
      <span>This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
    </p>
  )
}
