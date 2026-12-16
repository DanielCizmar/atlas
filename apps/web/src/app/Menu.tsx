import {
  ArrowRight,
  Clapperboard,
  Globe2,
  LockKeyhole,
  Orbit,
  Plane,
  Satellite,
  Ship,
  Stars,
  Telescope,
} from 'lucide-react'
import { Link } from 'react-router'

const planned = [
  ['Aviation', Plane],
  ['Maritime', Ship],
  ['Orbital', Satellite],
  ['Sky', Telescope],
  ['Solar System', Orbit],
  ['Moments', Stars],
  ['Director', Clapperboard],
] as const

export function Menu({ visible }: { visible: boolean }) {
  return (
    <section className="menu" inert={!visible} aria-hidden={!visible}>
      <h1>Explore</h1>
      <nav aria-label="Modules">
        <Link className="row earth-link" to="/earth">
          <Globe2 />
          <span>Earth</span>
          <ArrowRight className="end" />
        </Link>
        <ul aria-label="In development">
          {planned.map(([label, Icon]) => (
            <li key={label} className="row" title="In development">
              <Icon />
              {label}
              <LockKeyhole className="end" />
              <span className="sr-only">In development</span>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  )
}
