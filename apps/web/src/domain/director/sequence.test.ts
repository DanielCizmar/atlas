import { describe, expect, it } from 'vitest'
import { earthToStation, playShots, type CameraAction, type Outcome } from './sequence'

const noon = { latitude: -23, longitude: -90 }
const shots = earthToStation(noon, { latitude: 10, longitude: 40 })
const all = ['day', 'dusk', 'satellite', 'approach', 'station']

/** Performs every action at once, except the one that `outcomes` names by its index. */
async function play(outcomes: Record<number, Outcome> = {}) {
  const seen: string[] = []
  const performed: CameraAction[] = []
  const ending = await playShots(
    shots,
    (action) => {
      performed.push(action)
      return Promise.resolve(outcomes[performed.length - 1] ?? 'done')
    },
    ({ id }) => seen.push(id),
  )
  expect(performed).toHaveLength(seen.length)
  return { seen, ending }
}

describe('playShots', () => {
  it('performs every shot in order', async () => {
    expect(await play()).toEqual({ seen: all, ending: { interrupted: false, incomplete: false } })
  })

  it.each(all.map((id, i) => [id, i] as const))('stops for good in %s', async (_, i) => {
    expect(await play({ [i]: 'interrupted' })).toEqual({
      seen: all.slice(0, i + 1),
      ending: { interrupted: true, incomplete: false },
    })
  })

  it('skips the rest of a target that is missing', async () => {
    for (const i of [2, 3, 4])
      expect(await play({ [i]: 'lost' })).toEqual({
        seen: all.slice(0, i + 1),
        ending: { interrupted: false, incomplete: true },
      })
  })
})

describe('earthToStation', () => {
  const dusk = (longitude?: number) => {
    const [, shot] = earthToStation(
      { latitude: 0, longitude: 170 },
      longitude === undefined ? undefined : { latitude: 0, longitude },
    )
    const { action } = shot!
    return action.kind === 'travel' && action.to !== 'satellite' ? action.to.longitude : NaN
  }

  it('crosses into night on the side of the satellite, also over the antimeridian', () => {
    expect(dusk(-120)).toBe(-105)
    expect(dusk(100)).toBe(85)
    expect(dusk()).toBe(-105)
  })
})
