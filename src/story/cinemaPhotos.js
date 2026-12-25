// The photo for each cinema, stored with the app. Where each came from: ../assets/cinemas/SOURCES.md.
// They are 4:3 and cropped to fill their frame; `focus` is the part that has to stay.
import lateShow from '../assets/cinemas/late-show.webp'
import library from '../assets/cinemas/library.webp'
import observatory from '../assets/cinemas/observatory.webp'
import palace from '../assets/cinemas/palace.webp'
import rooftop from '../assets/cinemas/rooftop.webp'

export const CINEMA_PHOTOS = {
  palace: { src: palace, focus: '40% 25%' },
  observatory: { src: observatory, focus: '65% 70%' },
  'late-show': { src: lateShow, focus: '40% 50%' },
  library: { src: library, focus: '50% 50%' },
  rooftop: { src: rooftop, focus: '50% 40%' },
}
