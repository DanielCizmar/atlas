import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { GlobeView } from '../scenes/globe/GlobeView'
import type { Globe } from '../scenes/globe/createGlobe'
import { EarthControls } from '../features/earth/EarthControls'
import { Menu } from './Menu'

export function App() {
  const { pathname } = useLocation()
  const preview = pathname !== '/earth'
  const [globe, setGlobe] = useState<Globe | null>(null)
  const [position, setPosition] = useState('')
  useEffect(() => {
    document.title = preview ? 'ATLAS · Digital Observatory' : 'Earth · ATLAS'
    globe?.setPreview(preview)
  }, [globe, preview])
  return (
    <main className={preview ? 'home' : 'viewer'}>
      <GlobeView preview={preview} onReady={setGlobe} onPosition={setPosition} />
      <header className="flex items-center justify-between">
        <Link to="/" className="brand flex items-center gap-3">
          <img src="/atlas.svg" alt="" width="40" height="40" />
          ATLAS
        </Link>
        <a className="micro flex items-center gap-2" href="https://github.com/DanielCizmar/atlas">
          GitHub <ArrowUpRight size={16} />
        </a>
      </header>
      <Routes>
        <Route path="/" element={<Menu />} />
        <Route path="/earth" element={<EarthControls globe={globe} position={position} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <footer className="micro flex justify-between gap-4">
        <span>{preview ? '01 / 08 modules' : 'Drag to rotate · Scroll or pinch to zoom'}</span>
        <a href="https://commons.wikimedia.org/wiki/File:Land_shallow_topo_2048.jpg">
          NASA Blue Marble · Static
        </a>
      </footer>
    </main>
  )
}
