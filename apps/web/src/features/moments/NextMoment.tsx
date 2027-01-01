import { useMemo } from 'react'
import { ArrowRight, CalendarClock } from 'lucide-react'
import { Link } from 'react-router'
import { useObserver } from '../../app/observer'
import { useTimeZone } from '../../app/settings'
import { mergeEvents } from '../../domain/moments/calendar'
import { findPasses } from '../../domain/moments/passes'
import { skyEvents } from '../../domain/moments/skyEvents'
import type { Elements } from '../../domain/orbit/elements'
import { zonedTime } from '../../domain/time/zone'
import { clockTime, lastShown, listed } from './listing'

const day = 86_400_000

/** The way to the calendar, with the first thing in it that the user can look forward to. */
export function NextMoment({ elements, utc }: { elements: Elements; utc: number }) {
  const observer = useObserver()
  const chosenZone = useTimeZone()
  const zone = chosenZone === 'local' ? undefined : chosenZone
  const today = Math.floor(utc / day) * day
  const events = useMemo(() => {
    const passes = observer ? findPasses(elements, observer, today, today + 7 * day) : []
    return mergeEvents(
      passes.filter(({ visible }) => visible),
      skyEvents(today, today + 60 * day),
    ).sort((a, b) => listed(a) - listed(b))
  }, [elements, observer, today])
  const next = events.find((event) =>
    event.kind === 'pass' ? event.pass.visible!.end > utc : lastShown(event) >= utc,
  )
  return (
    <Link className="next-moment" to="/orbital/moments">
      <CalendarClock aria-hidden="true" />
      <span>
        <strong>Moments in the sky</strong>
        {next && (
          <span className="teaser">
            {zonedTime(listed(next), zone).day.slice(5, -5)}
            {(next.kind === 'pass' || next.precision === 'minute') &&
              ` ${clockTime(listed(next), zone)}`}
            , {next.kind === 'pass' ? 'ISS visible' : next.title}
          </span>
        )}
      </span>
      <ArrowRight className="end" aria-hidden="true" />
    </Link>
  )
}
