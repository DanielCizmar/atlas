import { moonAt } from '../../domain/astronomy/moon'
import { compassPoint, formatElevation } from '../../domain/coordinates/format'
import { sightingOf, type Observer, type Sighting } from '../../domain/coordinates/observer'
import type { Pass } from '../../domain/moments/passes'
import type { Elements } from '../../domain/orbit/elements'
import { stateAt } from '../../domain/orbit/orbit'

const radius = 84
const radians = Math.PI / 180

/** The sky as seen lying on your back with your head to the north, so east is on the left. */
function project({ azimuth, elevation }: Pick<Sighting, 'azimuth' | 'elevation'>) {
  const out = ((90 - elevation) / 90) * radius
  return {
    x: -Math.sin(azimuth * radians) * out,
    y: -Math.cos(azimuth * radians) * out,
  }
}

interface Props {
  observer: Observer
  /** The pass to draw. Without it the chart shows only the Moon. */
  flight?: { pass: Pass; elements: Elements }
  utc: number
}

/** The whole sky with the horizon as its edge, the path of a pass, the ISS and the Moon. */
export function SkyChart({ observer, flight, utc }: Props) {
  const sight = (at: number) => {
    const state = flight && stateAt(flight.elements, at)
    return state && sightingOf(observer, state.position)
  }
  const pass = flight?.pass
  const path = Array.from({ length: pass ? 41 : 0 }, (_, i) =>
    sight(pass!.rise.utc + (pass!.duration * i) / 40),
  )
    .filter((sighting) => sighting !== undefined)
    .map(project)
    .map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join('')
  const now = sight(utc)
  const iss = now && now.elevation >= 0 ? project(now) : undefined
  const moonNow = moonAt(observer, utc)
  const moon = moonNow && moonNow.elevation >= 0 ? project(moonNow) : undefined
  // The label stands towards the middle of the chart, where the edge letters are not in the way.
  const out = moon ? Math.hypot(moon.x, moon.y) : 0
  const high = out < 30
  const inward = high ? 1 : 1 - 24 / out
  const label = pass
    ? `The ISS rises in the ${compassPoint(pass.rise.azimuth)}, climbs to ${formatElevation(pass.culmination.elevation)} in the ${compassPoint(pass.culmination.azimuth)} and sets in the ${compassPoint(pass.set.azimuth)}.`
    : moonNow &&
      `The Moon is ${formatElevation(moonNow.elevation)} high in the ${compassPoint(moonNow.azimuth)}.`
  return (
    <svg
      className="sky-chart"
      viewBox="-104 -104 208 208"
      role="img"
      aria-label={`Sky chart. ${label}`}
    >
      <circle className="horizon" r={radius} />
      <circle className="ring" r={(radius * 2) / 3} />
      <circle className="ring" r={radius / 3} />
      <text y={-94}>N</text>
      <text x={-94}>E</text>
      <text y={95}>S</text>
      <text x={95}>W</text>
      {moon && <circle className="moon" cx={moon.x} cy={moon.y} r={5} />}
      {moon && (
        <text x={moon.x * inward} y={high ? moon.y + 15 : moon.y * inward}>
          Moon
        </text>
      )}
      {pass && <path className="path" d={path} />}
      {iss && <circle className="iss" cx={iss.x} cy={iss.y} r={6} />}
    </svg>
  )
}
