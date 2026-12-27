import { createRoot } from 'react-dom/client'
import './fonts.css'
import '@fontsource-variable/libre-franklin'
import './styles.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App />)

// Page visits, on Vercel only. Its own file, asked for after the page, and nothing waits for it or minds if it fails.
if (import.meta.env.COUNT_VISITS) import('./analytics.js').then(({ countVisits }) => countVisits()).catch(() => {})
