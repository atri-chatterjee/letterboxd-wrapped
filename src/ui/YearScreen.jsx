import letterboxdLogo from '../assets/letterboxd-logo-h.svg?no-inline'

export default function YearScreen({ onStart }) {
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
      </main>
      <div className="bar" />
    </>
  )
}
