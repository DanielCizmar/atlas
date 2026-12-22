import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { GlobeView } from '../scenes/globe/GlobeView'
import type { Globe } from '../scenes/globe/createGlobe'
import { EarthControls } from '../features/earth/EarthControls'
import { Menu } from './Menu'
import { Header } from './Header'
import { clock } from './clock'
import { useCountryNames, useCountryOutlines, useQuality } from './settings'
import { useEarthLink } from './link'

export function App() {
  const { pathname } = useLocation()
  const preview = pathname !== '/earth'
  const [globe, setGlobe] = useState<Globe | null>(null)
  const [position, setPosition] = useState('')
  const quality = useQuality()
  const names = useCountryNames()
  const outlines = useCountryOutlines()
  // Before the preview effect, so a shared view frames the first entrance.
  const notice = useEarthLink(globe)
  useEffect(() => globe?.setQuality(quality), [globe, quality])
  useEffect(() => globe?.showCountries({ names, outlines }), [globe, names, outlines])
  useEffect(() => {
    document.title = preview ? 'ATLAS · Digital Observatory' : 'Earth · ATLAS'
    globe?.setPreview(preview)
  }, [globe, preview])
  return (
    <main className={preview ? 'home' : 'viewer'}>
      <div className="stars" aria-hidden="true" />
      <GlobeView preview={preview} now={clock.now} onReady={setGlobe} onPosition={setPosition} />
      <Header />
      <Menu visible={preview} />
      <Routes>
        <Route path="/" element={null} />
        <Route
          path="/earth"
          element={<EarthControls globe={globe} position={position} notice={notice} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <footer>
        <div id="credits" />
        {!preview && (
          <p className="hint">
            <span className="hint-fine">Drag to rotate · Scroll to zoom</span>
            <span className="hint-touch">Drag to rotate · Pinch to zoom</span>
          </p>
        )}
      </footer>
    </main>
  )
}
