import letterboxdLogo from '../assets/letterboxd-logo-h.svg?no-inline'

const LOADING = {
  waiting: 'Loading the movie.',
  failed: "The movie couldn't be loaded. Check your connection, then start it again.",
}

/** `loading` is set while the movie's code is on its way, or when it wouldn't come. */
export default function YearScreen({ onStart, loading }) {
  return (
    <>
      <div className="bar" />
      <main className="picture year-screen">
        <div className="year-body">
          <h1 className="lobby-title">
            <span>
              <img src={letterboxdLogo} alt="Letterboxd" width="500" height="110" draggable={false} />
            </span>{' '}
            <span className="focus-in">Wrapped</span>
          </h1>
          <button className="button" onClick={onStart}>Start the movie</button>
        </div>
        <p className="subtitle" role="status">
          <span>{LOADING[loading]}</span>
        </p>
      </main>
      <div className="bar" />
    </>
  )
}
