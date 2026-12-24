import Title from './Title.jsx'

export default function YearScreen({ year, onStart }) {
  return (
    <>
      <div className="bar" />
      <main className="picture year-screen">
        <div className="year-body">
          <Title as="h1" className="focus-in">{String(year)}</Title>
          <button className="button" onClick={onStart}>Start the movie</button>
        </div>
      </main>
      <div className="bar" />
    </>
  )
}
