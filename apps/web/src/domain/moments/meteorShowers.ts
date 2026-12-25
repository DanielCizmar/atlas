export interface MeteorShower {
  readonly name: string
  /** Longitude of the Sun at the maximum, ecliptic J2000 degrees. */
  readonly longitude: number
  /** Meteors an hour under a perfectly dark sky with the radiant overhead. */
  readonly rate: number
  /** Where the meteors seem to come from, J2000 degrees. */
  readonly radiant: { readonly ra: number; readonly dec: number }
}

/**
 * The better known night-time showers with 5 or more meteors an hour. Values from Table 5, "Working
 * List of Visual Meteor Showers", in the International Meteor Organization's 2027 Meteor Shower
 * Calendar, IMO INFO(3-26), June 2026: https://www.imo.net/files/meteor-shower/cal2027.pdf
 * Most maxima are not known better than to about a degree, which is a day.
 */
export const meteorShowers: readonly MeteorShower[] = [
  { name: 'Quadrantids', longitude: 283.15, rate: 80, radiant: { ra: 230, dec: 49 } },
  { name: 'Lyrids', longitude: 32.32, rate: 18, radiant: { ra: 271, dec: 34 } },
  { name: 'Eta Aquariids', longitude: 45.5, rate: 50, radiant: { ra: 338, dec: -1 } },
  { name: 'Southern Delta Aquariids', longitude: 128, rate: 25, radiant: { ra: 340, dec: -16 } },
  { name: 'Perseids', longitude: 140, rate: 110, radiant: { ra: 48, dec: 58 } },
  { name: 'Draconids', longitude: 195.4, rate: 5, radiant: { ra: 263, dec: 56 } },
  { name: 'Orionids', longitude: 208, rate: 20, radiant: { ra: 95, dec: 16 } },
  { name: 'Southern Taurids', longitude: 223, rate: 7, radiant: { ra: 52, dec: 15 } },
  { name: 'Northern Taurids', longitude: 230, rate: 5, radiant: { ra: 58, dec: 22 } },
  { name: 'Leonids', longitude: 235.27, rate: 15, radiant: { ra: 152, dec: 22 } },
  { name: 'Geminids', longitude: 262.2, rate: 150, radiant: { ra: 112, dec: 33 } },
  { name: 'Ursids', longitude: 270.7, rate: 10, radiant: { ra: 217, dec: 76 } },
]
