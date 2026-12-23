interface StationPart {
  /** Metres from the model's origin: forward along the flight path, to port, towards the zenith. */
  readonly at: readonly [forward: number, port: number, up: number]
  /**
   * Where the camera looks from to see it, in degrees. Heading 0 looks to port and 90 looks
   * forward. A negative pitch looks down.
   */
  readonly view: readonly [heading: number, pitch: number]
  /** Distance as a share of the one that fits the whole station. */
  readonly distance: number
}

const define = <T extends string>(parts: Record<T, StationPart>) => parts

export const stationParts = define({
  truss: { at: [0, 12, 2], view: [300, -30], distance: 0.9 },
  arrays: { at: [18.7, -49, 1], view: [320, -22], distance: 0.95 },
  radiators: { at: [-14, -15, 0.5], view: [55, -35], distance: 0.6 },
  cupola: { at: [-4.4, 6.7, -8.6], view: [140, 32], distance: 0.4 },
  columbus: { at: [12.1, -7, -4], view: [305, -12], distance: 0.45 },
  kibo: { at: [11, 11, -5], view: [235, -14], distance: 0.45 },
  destiny: { at: [3.5, 0, -4.5], view: [285, 35], distance: 0.45 },
  zvezda: { at: [-30, 0, -3], view: [125, -14], distance: 0.5 },
  zarya: { at: [-16.4, 0, -4], view: [150, 12], distance: 0.5 },
  canadarm: { at: [6.2, -2, -9.7], view: [300, 14], distance: 0.42 },
})
export type PartId = keyof typeof stationParts
