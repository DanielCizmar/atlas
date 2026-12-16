import {
  ArrowUpRight,
  Clapperboard,
  Earth,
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

export function Menu() {
  return (
    <section className="menu">
      <p className="micro eyebrow">Digital observatory</p>
      <h1>
        Explore<span>.</span>
      </h1>
      <nav aria-label="Modules">
        <Link className="earth-link" to="/earth">
          <Earth size={26} />
          <span>Earth</span>
          <ArrowUpRight className="ml-auto" size={24} />
        </Link>
        <p className="micro planned">In development</p>
        <ul className="grid grid-cols-2 gap-x-6">
          {planned.map(([label, Icon]) => (
            <li key={label} className="flex items-center gap-3">
              <Icon size={18} />
              {label}
            </li>
          ))}
        </ul>
      </nav>
    </section>
  )
}
