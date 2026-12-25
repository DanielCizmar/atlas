import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, Info, Maximize, Minimize, X } from 'lucide-react'
import { useClock } from './clock'
import { modelCredits } from '../features/earth/models'
import { utcParts } from '../domain/time/format'

function UtcClock() {
  const { state, utc } = useClock()
  const { date, time } = utcParts(utc)
  return (
    <time
      className={state.live ? 'clock' : 'clock simulated'}
      dateTime={new Date(utc).toISOString()}
    >
      {!state.live && <span className="date">{date} </span>}
      {time} <span>UTC</span>
    </time>
  )
}

export function Header() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [full, setFull] = useState(false)
  useEffect(() => {
    const update = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  return (
    <header>
      <Link to="/" className="brand">
        <img src="/atlas.svg" alt="" width="42" height="42" />
        ATLAS
      </Link>
      <div className="tools">
        <UtcClock />
        <button aria-label="About Atlas" onClick={() => dialog.current?.showModal()}>
          <Info />
        </button>
        {document.fullscreenEnabled && (
          <button
            aria-label={full ? 'Exit full screen' : 'Enter full screen'}
            onClick={() =>
              full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
            }
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        )}
      </div>
      <dialog ref={dialog} aria-labelledby="about">
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <h2 id="about">About ATLAS</h2>
        <p>
          ATLAS is a 3D observatory for the web. Earth shows day and night and flies to famous
          places. Orbital shows where the ISS is, where it has been and where it goes next. Its
          Moments list eclipses, meteor showers, planets and the nights when you can see the ISS
          from where you are. Your place stays in this browser. Director plays a short flight from
          Earth to the ISS.
        </p>
        <p>
          Daylight follows the Sun's computed position for the selected time. Clouds and city lights
          are static images, except close to the ISS and to famous places, where clouds come from
          recent satellite pictures. Over a place they are thinned to keep the ground visible. The
          clock shows the selected time in UTC. The time panel can pause, speed up or change it.
        </p>
        <p>
          The ISS position is calculated, not measured live. It is usually within a few seconds of
          flight. Altitude is above the WGS84 ellipsoid. Speed leaves out Earth's rotation. The
          camera follows the ISS until you drag the globe. Up close, the station is a 3D model in
          its usual orientation. It leaves out visiting spacecraft, and the angles of its solar
          arrays are illustrative.
        </p>
        <p>
          Passes are predicted from the same orbital data for up to a week. They are geometric: they
          leave out refraction, hills, clouds and daylight. In the sky chart you look up, so east is
          on the left. A possible Moon transit means that the prediction error reaches the Moon's
          disk. The place that you set stays in this browser.
        </p>
        <p>
          Country names and disputed areas follow Natural Earth. Photos of places come from
          Wikimedia Commons, with the author and licence under each one. 3D models of landmarks are
          greatly enlarged. They are cropped or simplified, some with added colours and
          surroundings. Mountains and canyons are real terrain with exaggerated heights.
        </p>
        <p className="provenance">
          Terrain was produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus
          Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA;
          all rights reserved. The organisations in charge of the Copernicus programme by law or by
          delegation do not incur any liability for any use of the Copernicus WorldDEM-30. Its
          colours contain modified Copernicus Sentinel data 2018–2021, 2023. Grand Canyon heights:
          U.S. Geological Survey, National Geospatial Program.
        </p>
        <a href="https://commons.wikimedia.org/wiki/File:Land_shallow_topo_2048.jpg">
          NASA Blue Marble <ArrowUpRight />
        </a>
        <a href="https://www.solarsystemscope.com/textures/">
          Clouds and city lights · Solar System Scope <ArrowUpRight />
        </a>
        <a href="https://creativecommons.org/licenses/by/4.0/">
          CC BY 4.0 · Color and lighting adjusted <ArrowUpRight />
        </a>
        <a href="https://www.naturalearthdata.com/">
          Coastlines and country names · Natural Earth <ArrowUpRight />
        </a>
        <a href="https://celestrak.org/">
          ISS orbital data · CelesTrak <ArrowUpRight />
        </a>
        <a href="https://github.com/nasa/NASA-3D-Resources">
          ISS model · NASA, simplified <ArrowUpRight />
        </a>
        {modelCredits.map(({ name, author, page }) => (
          <a key={page} href={page}>
            {name} model · {author}, CC BY 4.0 <ArrowUpRight />
          </a>
        ))}
        <a href="https://earthdata.nasa.gov/gibs">
          Imagery close to Earth · NASA GIBS <ArrowUpRight />
        </a>
        <a href="https://github.com/DanielCizmar/atlas">
          Project on GitHub <ArrowUpRight />
        </a>
      </dialog>
    </header>
  )
}
