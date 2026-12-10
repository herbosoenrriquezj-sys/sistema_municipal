import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { Portal } from './components/sigem/Portal'
import { BarraCarga } from './components/sigem/Carga'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BarraCarga />
    {window.location.pathname.startsWith('/transparencia') ? <Portal /> : <App />}
  </React.StrictMode>,
)

