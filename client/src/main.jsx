import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/jost/300.css'
import '@fontsource/jost/400.css'
import '@fontsource/jost/500.css'
import '@fontsource/libre-caslon-text/400.css'
import '@fontsource/noto-serif-kr/400.css'
import App from './App'
import { ExhibitionProvider } from './data/useExhibition'
import { SkyProvider } from './sky/SkyProvider'
import './index.css'

if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'

function Root() {
  return (
    <BrowserRouter>
      <ExhibitionProvider>
        <SkyProvider>
          <App />
        </SkyProvider>
      </ExhibitionProvider>
    </BrowserRouter>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)

// Tab 키로 옮겨 다닐 때만 테두리를 보이고, 마우스나 손가락으로 누르면 다시 숨긴다
window.addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.classList.add('kbd') }, true)
window.addEventListener('pointerdown', () => document.documentElement.classList.remove('kbd'), true)
