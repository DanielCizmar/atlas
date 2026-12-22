import { ArrowRight, Globe2, Satellite } from 'lucide-react'
import { Link } from 'react-router'

export function Menu({ visible }: { visible: boolean }) {
  return (
    <section className="menu" inert={!visible} aria-hidden={!visible}>
      <h1>Explore</h1>
      <nav aria-label="Modules">
        <ul>
          <li>
            <Link className="row earth-link" to="/earth">
              <Globe2 aria-hidden="true" />
              <span>Earth</span>
              <ArrowRight className="end" aria-hidden="true" />
            </Link>
          </li>
          <li className="row">
            <Satellite aria-hidden="true" />
            <span>Orbital</span>
            <span className="status">Coming next</span>
          </li>
        </ul>
      </nav>
    </section>
  )
}
