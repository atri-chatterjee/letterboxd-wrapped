import Title from '../../ui/Title.jsx'
import { getCardText } from '../cardText.js'
import Subtitle from './Subtitle.jsx'

/** The curtain opens on the year. */
export function Opening({ stats }) {
  const { title, subtitle } = getCardText('opening', stats)
  return (
    <>
      <h2 className="title focus-in push-in">
        <span>{title.slice(0, 2)}</span><span>{title.slice(2)}</span>
      </h2>
      <Subtitle at={1.7}>{subtitle}</Subtitle>
    </>
  )
}

/** The curtain closes, and the viewer gets a star's billing on it. */
export function MoviegoerType({ stats }) {
  const { title, subtitle } = getCardText('type', stats)
  return (
    <>
      <div className="billing push-in">
        <p className="cut-in" style={{ '--at': '1s' }}>Starring you as</p>
        <Title className="focus-in">{title}</Title>
      </div>
      <Subtitle at={2.6}>{subtitle}</Subtitle>
    </>
  )
}
