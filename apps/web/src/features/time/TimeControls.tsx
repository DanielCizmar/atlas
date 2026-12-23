import { useState, useRef } from 'react'
import { ChevronUp, Pause, Play } from 'lucide-react'
import { clock, useClock } from '../../app/clock'
import { MAX_UTC, MIN_UTC, RATES, type Rate } from '../../domain/time/clock'
import {
  formatLocal,
  formatLongDate,
  fromUtcInputValue,
  toUtcInputValue,
  utcParts,
} from '../../domain/time/format'
import { scaleFor } from '../../domain/time/scale'
import { TimeRuler } from './TimeRuler'

const speeds: Record<(typeof RATES)[number], string> = {
  1: '1 s',
  60: '1 min',
  3600: '1 h',
  86400: '1 day',
}

export function TimeControls({ maxRate = 86_400 }: { maxRate?: Rate | undefined }) {
  const { state, utc } = useClock()
  const picker = useRef<HTMLInputElement>(null)
  const { date, time } = utcParts(utc)
  // Small screens start with the clock alone, so the panel does not cover the globe.
  const [open, setOpen] = useState(false)

  function choose() {
    const input = picker.current!
    input.value = toUtcInputValue(clock.now())
    try {
      input.showPicker()
    } catch {
      input.focus()
    }
  }

  return (
    <div className={open ? 'timebar open' : 'timebar'} role="group" aria-label="Simulation time">
      <div className="time-head">
        <button
          className="play"
          aria-label={state.paused ? 'Play' : 'Pause'}
          onClick={() => (state.paused ? clock.play() : clock.pause())}
        >
          {state.paused ? <Play /> : <Pause />}
        </button>
        <span className="when">
          <button onClick={choose} aria-label={`Change date and time, now ${date} ${time} UTC`}>
            <span className="day">{formatLongDate(utc)}</span>
            <span className="clock-face">
              {time}
              <small>UTC</small>
            </span>
          </button>
          <input
            ref={picker}
            type="datetime-local"
            tabIndex={-1}
            aria-hidden="true"
            min={toUtcInputValue(MIN_UTC)}
            max={toUtcInputValue(MAX_UTC)}
            onChange={(event) => {
              const next = fromUtcInputValue(event.target.value)
              if (next !== null) clock.seek(next)
            }}
          />
        </span>
        <button
          className="expand"
          aria-label="Time controls"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <ChevronUp />
        </button>
        <fieldset className="speed">
          <legend>Each second shows</legend>
          <div className="options">
            {RATES.map((rate) => (
              <label key={rate}>
                <input
                  type="radio"
                  name="speed"
                  value={rate}
                  checked={state.rate === rate}
                  disabled={rate > maxRate}
                  onChange={() => clock.setRate(rate)}
                />
                <span>{speeds[rate]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <TimeRuler scale={scaleFor(state.rate)} utc={utc} />
      <div className="time-foot">
        <p>
          <strong className={state.live ? 'live' : undefined}>
            {state.live ? 'Live' : state.paused ? 'Paused' : 'Simulated time'}
          </strong>
          Your time {formatLocal(utc)}
        </p>
        {!state.live && (
          <button className="now" onClick={() => clock.returnToNow()}>
            Return to now
          </button>
        )}
      </div>
    </div>
  )
}
