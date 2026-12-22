import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { clock } from '../../app/clock'
import { MAX_UTC, MIN_UTC } from '../../domain/time/clock'
import { formatLongDate, utcParts } from '../../domain/time/format'
import { DAY, rulerTicks, spanOf, stepOf, type RulerScale } from '../../domain/time/scale'

const ink = ['#ffffff40', '#ffffff8c', '#ffffffd9'] as const
const heights = [6, 11, 16] as const

/** A UTC scale that scrolls with the clock. Drag or use the arrow keys to move in time. */
export function TimeRuler({ scale, utc }: { scale: RulerScale; utc: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; utc: number } | null>(null)

  useEffect(() => {
    const element = canvas.current!
    const context = element.getContext('2d')!
    let frame = 0
    let drawn = ''
    function draw() {
      frame = requestAnimationFrame(draw)
      const width = element.clientWidth
      const height = element.clientHeight
      // The ruler is hidden while the panel is collapsed on small screens.
      if (!width) return
      const ratio = Math.min(2, window.devicePixelRatio)
      const now = clock.now()
      // Redraw only when the scale moves by a device pixel.
      const offset = Math.round((now / spanOf(scale)) * width * ratio)
      const key = `${offset}:${width}:${height}:${ratio}`
      if (key === drawn) return
      drawn = key
      if (element.width !== Math.round(width * ratio)) element.width = Math.round(width * ratio)
      if (element.height !== Math.round(height * ratio)) element.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, width, height)
      context.font = '500 11px "Instrument Sans Variable", sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'top'
      for (const tick of rulerTicks(now, width, scale)) {
        const x = Math.round(tick.x) + 0.5
        context.fillStyle = ink[tick.level]
        context.fillRect(x - 0.5, height - heights[tick.level], 1, heights[tick.level])
        if (tick.label) {
          context.fillStyle = tick.level === 2 ? '#dbe7f3' : '#8fa3b8'
          context.fillText(tick.label, x, 2)
        }
      }
    }
    draw()
    // Labels drawn before the font loads would keep the fallback face.
    document.fonts.ready.then(() => (drawn = ''))
    return () => cancelAnimationFrame(frame)
  }, [scale])

  const span = spanOf(scale)
  const step = stepOf(scale)
  function move(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return
    const perPixel = span / event.currentTarget.clientWidth
    clock.seek(drag.current.utc - (event.clientX - drag.current.x) * perPixel)
  }
  function key(event: KeyboardEvent<HTMLDivElement>) {
    const week = scale === 'day' ? DAY : 7 * DAY
    const jump = new Map([
      ['ArrowLeft', -step],
      ['ArrowRight', step],
      ['PageDown', -week],
      ['PageUp', week],
    ]).get(event.key)
    if (jump === undefined) return
    event.preventDefault()
    clock.seek(clock.now() + jump)
  }

  const { time } = utcParts(utc)
  return (
    <div
      className="ruler"
      role="slider"
      tabIndex={0}
      aria-label="Scrub through time"
      aria-valuemin={Math.round(MIN_UTC / 60000)}
      aria-valuemax={Math.round(MAX_UTC / 60000)}
      aria-valuenow={Math.round(utc / 60000)}
      aria-valuetext={`${formatLongDate(utc)}, ${time.slice(0, 5)} UTC`}
      onKeyDown={key}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, utc: clock.now() }
      }}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}
