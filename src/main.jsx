import { createRoot } from 'react-dom/client'
import './fonts.css'
import '@fontsource-variable/libre-franklin'
import './styles.css'
import App from './App.jsx'
import { countVisit } from './visits.js'

createRoot(document.getElementById('root')).render(<App />)
countVisit() // on Vercel only
