import { ArrowRight, CalendarClock, Clapperboard, Globe2, Satellite, Sparkles } from 'lucide-react'
import { Link } from 'react-router'

export function Menu({ visible }: { visible: boolean }) {
  return (
    <section className="menu" inert={!visible} aria-hidden={!visible}>
      <h1>Explore</h1>
      <nav aria-label="Modules">
        <ul>
          <li>
            <Link className="row module-link" to="/earth">
              <Globe2 aria-hidden="true" />
              <span>Earth</span>
              <ArrowRight className="end" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link className="row module-link" to="/orbital">
              <Satellite aria-hidden="true" />
              <span>Orbital</span>
              <ArrowRight className="end" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link className="row module-link" to="/moments">
              <CalendarClock aria-hidden="true" />
              <span>Moments</span>
              <ArrowRight className="end" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link className="row module-link" to="/director">
              <Clapperboard aria-hidden="true" />
              <span>Director</span>
              <ArrowRight className="end" aria-hidden="true" />
            </Link>
          </li>
          <li className="row">
            <Sparkles aria-hidden="true" />
            <span>Sky</span>
            <span className="status">Coming next</span>
          </li>
        </ul>
      </nav>
    </section>
  )
}
