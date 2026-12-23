import { MapPin } from 'lucide-react'
import { Link } from 'react-router'
import type { Globe } from '../../scenes/globe/createGlobe'
import { Popover } from '../viewer/Popover'
import { places } from './places'

/** The places by name, also for those on the far side of Earth and for keyboards. */
export function PlacesMenu({ globe, current }: { globe: Globe | null; current?: string }) {
  return (
    <Popover label="Places" icon={<MapPin />}>
      <ul className="place-list" aria-label="Places">
        {places.map(({ id, name }) => (
          <li key={id}>
            <Link
              to={`/earth/${id}`}
              aria-current={id === current ? 'page' : undefined}
              onPointerEnter={() => globe?.hintPlace(id)}
              onPointerLeave={() => globe?.hintPlace(null)}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </Popover>
  )
}
