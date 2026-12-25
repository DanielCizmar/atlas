import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { GlobeView } from '../scenes/globe/GlobeView'
import type { Globe } from '../scenes/globe/createGlobe'
import { DirectorControls } from '../features/director/DirectorControls'
import { MomentsControls } from '../features/moments/MomentsControls'
import { OrbitalControls } from '../features/orbital/OrbitalControls'
import { useStation } from '../features/orbital/useStation'
import { EarthControls } from '../features/earth/EarthControls'
import { places } from '../features/earth/places'
import { Menu } from './Menu'
import { Header } from './Header'
import { clock, useClockState } from './clock'
import { countries, groundTrackLine, orbitLine, useQuality, useSwitch } from './settings'
import { useEarthLink } from './link'

export function App() {
  const { pathname } = useLocation()
  const closeUp = pathname === '/orbital/iss'
  const orbital = pathname === '/orbital' || closeUp
  const moments = pathname === '/orbital/moments'
  const director = pathname === '/director'
  /** Modules that show the ISS above the globe. */
  const withStation = orbital || moments || director
  const place = places.find(({ id }) => pathname === `/earth/${id}`)
  const preview = pathname !== '/earth' && !place && !withStation
  const [globe, setGlobe] = useState<Globe | null>(null)
  const [position, setPosition] = useState('')
  const quality = useQuality()
  const shown = withStation ? countries.orbital : countries.earth
  const names = useSwitch(shown.names)
  const outlines = useSwitch(shown.outlines)
  const orbit = useSwitch(orbitLine)
  const track = useSwitch(groundTrackLine)
  // Before the preview effect, so a shared view frames the first entrance.
  const notice = useEarthLink(globe)
  const { station, failed, retry } = useStation(withStation)
  const { rate, paused } = useClockState()
  const satellite = (withStation && station?.elements) || null
  const fast = rate === 86_400 && !paused
  useEffect(() => globe?.showSatellite(satellite, fast), [globe, satellite, fast])
  useEffect(
    () => globe?.showLines({ orbit, track: track && !director }),
    [globe, orbit, track, director],
  )
  useEffect(() => globe?.setQuality(quality), [globe, quality])
  useEffect(() => globe?.showCountries({ names, outlines }), [globe, names, outlines])
  useEffect(() => {
    document.title = preview
      ? 'ATLAS · Digital Observatory'
      : `${closeUp ? 'ISS' : orbital ? 'Orbital' : moments ? 'Moments' : director ? 'Director' : (place?.name ?? 'Earth')} · ATLAS`
    globe?.setPreview(preview)
  }, [globe, preview, orbital, moments, director, closeUp, place])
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
        <Route
          path="/earth/:place"
          element={
            place ? (
              <EarthControls globe={globe} place={place} position={position} notice={notice} />
            ) : (
              <Navigate to="/earth" replace />
            )
          }
        />
        <Route
          path="/orbital"
          element={
            <OrbitalControls globe={globe} station={station} failed={failed} onRetry={retry} />
          }
        />
        <Route
          path="/orbital/iss"
          element={
            <OrbitalControls
              closeUp
              globe={globe}
              station={station}
              failed={failed}
              onRetry={retry}
            />
          }
        />
        <Route
          path="/director"
          element={
            <DirectorControls globe={globe} station={station} failed={failed} onRetry={retry} />
          }
        />
        <Route
          path="/orbital/moments"
          element={
            <MomentsControls globe={globe} station={station} failed={failed} onRetry={retry} />
          }
        />
        <Route path="/moments" element={<Navigate to="/orbital/moments" replace />} />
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
