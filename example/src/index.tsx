import './index.css'
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import ControlledExample from './ControlledExample'

const rootElement = document.getElementById('root')

if (rootElement) {
  const controlled = new URLSearchParams(window.location.search).get('example')
  createRoot(rootElement).render(
    controlled === 'controlled' ? <ControlledExample /> : <App />
  )
}
