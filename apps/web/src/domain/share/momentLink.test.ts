import { describe, expect, it } from 'vitest'
import { skyEvents } from '../moments/skyEvents'
import { encodeMomentLink, findLinkedEvent, parseMomentLink } from './momentLink'

const pass = {
  kind: 'iss-pass',
  utc: Date.UTC(2026, 11, 23, 17, 20, 5),
  epoch: Date.UTC(2026, 11, 22, 9, 56, 42),
} as const

describe('moment links', () => {
  it('leave the place out unless it is given', () => {
    const query = encodeMomentLink(pass)
    expect(query).toBe('v=1&event=iss-pass&t=2026-12-23T17:20:05Z&epoch=2026-12-22T09:56:42Z')
    expect(parseMomentLink(query)).toEqual({ link: pass, ignored: [] })
  })

  it('carry a given place to 0.01° without its height', () => {
    const query = encodeMomentLink({
      ...pass,
      place: { latitude: -33.8688, longitude: 151.2093, height: 58 },
    })
    expect(query).toContain('&from=-33.87,151.21')
    expect(parseMomentLink(query).link?.place).toEqual({
      latitude: -33.87,
      longitude: 151.21,
      height: 0,
    })
  })

  it('open without the parts that are invalid', () => {
    for (const from of ['91,0', '1', '1,2,3', 'x,2', '1e1,2', '0,181'])
      expect(parseMomentLink(`event=iss-pass&t=2026-12-23T17:20:05Z&from=${from}`)).toEqual({
        link: { kind: 'iss-pass', utc: pass.utc },
        ignored: ['from'],
      })
    expect(
      parseMomentLink('event=iss-pass&t=2026-12-23T17:20:05Z&epoch=yesterday').ignored,
    ).toEqual(['epoch'])
  })

  it('open nothing without a known event, a time or a known version', () => {
    expect(parseMomentLink('event=toString&t=2026-12-23T17:20:05Z')).toEqual({ ignored: ['event'] })
    expect(parseMomentLink('event=full-moon&t=2026-12-23T17:20')).toEqual({ ignored: ['t'] })
    expect(parseMomentLink('event=full-moon')).toEqual({ ignored: ['t'] })
    expect(parseMomentLink('v=2&event=full-moon&t=2026-12-23T17:20:05Z')).toEqual({
      ignored: ['v'],
    })
    expect(parseMomentLink('?utm_source=x')).toEqual({ ignored: [] })
  })

  it('find every event of a year again', () => {
    const year = skyEvents(Date.UTC(2027, 0, 1), Date.UTC(2028, 0, 1))
    expect(year.length).toBeGreaterThan(40)
    for (const event of year) {
      const { link } = parseMomentLink(encodeMomentLink({ kind: event.kind, utc: event.utc }))
      const found = findLinkedEvent(link!)
      expect(found?.title, event.title).toBe(event.title)
      expect(Math.abs(found!.utc - event.utc)).toBeLessThan(60_000)
    }
    expect(findLinkedEvent({ kind: 'full-moon', utc: Date.UTC(2027, 0, 8) })).toBeUndefined()
  })
})
