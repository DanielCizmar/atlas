/** WGS84 degrees. */
interface Point {
  readonly latitude: number
  readonly longitude: number
}

/** One camera move that the scene can perform. Times are in milliseconds. */
export type CameraAction =
  | {
      readonly kind: 'travel'
      /** A satellite is followed while it moves. */
      readonly to: Point | 'satellite'
      /** Kilometres above the ellipsoid. Without it the whole globe is in view. */
      readonly altitude?: number
      readonly move: number
      /** How long to stay afterwards. */
      readonly hold: number
    }
  /** Down from above the satellite to its model. */
  | { readonly kind: 'approach' }
  /** Part of a circle around the model. */
  | { readonly kind: 'circle'; readonly move: number }

/**
 * How an action ended. `lost` means that its target is missing, `interrupted` that someone took the
 * camera.
 */
export type Outcome = 'done' | 'lost' | 'interrupted'

export interface Shot {
  readonly id: 'day' | 'dusk' | 'satellite' | 'approach' | 'station'
  readonly action: CameraAction
}

const needsSatellite = ({ action }: Shot) => action.kind !== 'travel' || action.to === 'satellite'
const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180

/**
 * From the day side over the edge of night to the ISS. The edge is the one on the way to the
 * satellite, so the camera never turns back.
 */
export function earthToStation(subsolar: Point, satellite: Point | undefined): Shot[] {
  const side = satellite && wrap(satellite.longitude - subsolar.longitude) < 0 ? -1 : 1
  return [
    { id: 'day', action: { kind: 'travel', to: subsolar, move: 3000, hold: 2500 } },
    {
      id: 'dusk',
      action: {
        kind: 'travel',
        to: { latitude: 25, longitude: wrap(subsolar.longitude + side * 85) },
        altitude: 9000,
        move: 5000,
        hold: 1500,
      },
    },
    {
      id: 'satellite',
      action: { kind: 'travel', to: 'satellite', altitude: 5000, move: 4500, hold: 2500 },
    },
    { id: 'approach', action: { kind: 'approach' } },
    { id: 'station', action: { kind: 'circle', move: 11_000 } },
  ]
}

export interface Ending {
  readonly interrupted: boolean
  /** Shots of the satellite were left out, because its position or model was missing. */
  readonly incomplete: boolean
}

/** Performs shots one after another. After a lost target, the other shots of it are skipped. */
export async function playShots(
  shots: readonly Shot[],
  perform: (action: CameraAction) => Promise<Outcome>,
  onShot: (shot: Shot) => void,
): Promise<Ending> {
  let incomplete = false
  for (const shot of shots) {
    if (incomplete && needsSatellite(shot)) continue
    onShot(shot)
    const outcome = await perform(shot.action)
    if (outcome === 'interrupted') return { interrupted: true, incomplete }
    if (outcome === 'lost') incomplete = true
  }
  return { interrupted: false, incomplete }
}
