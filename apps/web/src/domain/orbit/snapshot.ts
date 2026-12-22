// The explicit extension lets Node run the snapshot job without a build.
import { parseElements, type Elements } from './elements.ts'

export interface OrbitSnapshot {
  /** When the provider was asked, UTC milliseconds. Each record has its own, older epoch. */
  readonly fetchedAt: number
  readonly source: string
  readonly satellites: readonly Elements[]
}

/** Reads the `{ data, meta }` file that the snapshot job writes. Throws when it is not usable. */
export function parseSnapshot(value: unknown): OrbitSnapshot {
  const { data, meta } = (value ?? {}) as { data?: unknown; meta?: Record<string, unknown> }
  const fetchedAt = typeof meta?.fetchedAt === 'string' ? Date.parse(meta.fetchedAt) : NaN
  if (!Array.isArray(data) || !Number.isFinite(fetchedAt) || typeof meta?.source !== 'string')
    throw new Error('Orbit snapshot is malformed')
  return { fetchedAt, source: meta.source, satellites: data.map(parseElements) }
}
