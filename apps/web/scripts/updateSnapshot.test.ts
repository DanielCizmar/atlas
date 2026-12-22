import { describe, expect, it, vi } from 'vitest'
import fixture from '../src/domain/orbit/iss.fixture.json'
import { parseSnapshot } from '../src/domain/orbit/snapshot'
import { updateSnapshot } from './updateSnapshot'

const hour = 3_600_000
const now = Date.parse('2026-12-22T18:00:00Z')
const answer = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>(() =>
    Promise.resolve(
      new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
    ),
  )
const published = await updateSnapshot(undefined, now, answer([fixture.elements]))

describe('updateSnapshot', () => {
  it('writes a snapshot that the app can read, with separate fetch time and epoch', () => {
    const snapshot = parseSnapshot(JSON.parse(published!))
    expect(snapshot.fetchedAt).toBe(now)
    expect(snapshot.source).toBe('CelesTrak')
    expect(snapshot.satellites[0]).toMatchObject({
      id: 'satellite:25544',
      epoch: Date.parse('2026-12-22T09:56:42.432Z'),
    })
  })

  it('does not ask again within two hours, but does after', async () => {
    const request = answer([fixture.elements])
    expect(await updateSnapshot(published, now + 2 * hour - 1, request)).toBeUndefined()
    expect(request).not.toHaveBeenCalled()
    expect(await updateSnapshot(published, now + 2 * hour, request)).toBeDefined()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('replaces a damaged file', async () => {
    expect(await updateSnapshot('{', now, answer([fixture.elements]))).toBe(published)
  })

  it.each([
    ['a block', 'GP data has not updated since your last successful download', 403, '403'],
    ['a redirect', '', 301, '301'],
    ['an outage', '', 503, '503'],
    ['text instead of JSON', 'No GP data found', 200, 'JSON'],
    ['an empty list', [], 200, 'no record'],
    ['another satellite', [{ ...fixture.elements, NORAD_CAT_ID: 48274 }], 200, 'no record'],
    ['a broken record', [{ ...fixture.elements, INCLINATION: 'x' }], 200, 'INCLINATION'],
    ['expired elements', [{ ...fixture.elements, EPOCH: '2026-12-01T00:00:00' }], 200, 'week'],
    ['older elements', [{ ...fixture.elements, EPOCH: '2026-12-21T00:00:00' }], 200, 'older'],
  ])('rejects %s after one request', async (_name, body, status, message) => {
    const request = answer(body, status)
    await expect(updateSnapshot(published, now + 6 * hour, request)).rejects.toThrow(message)
    expect(request).toHaveBeenCalledTimes(1)
  })
})

describe('parseSnapshot', () => {
  it.each([null, [], {}, { data: [] }, { data: {}, meta: { source: 'x', fetchedAt: '2026' } }])(
    'rejects %j',
    (value) => expect(() => parseSnapshot(value)).toThrow('malformed'),
  )
})
