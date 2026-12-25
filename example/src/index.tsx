import './index.css'
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import PanelExample from './PanelExample'
import ControlledExample from './ControlledExample'

const rootElement = document.getElementById('root')

if (rootElement) {
  const example = new URLSearchParams(window.location.search).get('example')
  const Demo =
    example === 'panels'
      ? PanelExample
      : example === 'controlled'
        ? ControlledExample
        : App
  createRoot(rootElement).render(<Demo />)
}
