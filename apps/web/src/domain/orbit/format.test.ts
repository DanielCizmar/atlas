import { expect, it } from 'vitest'
import { describeDistance, formatEpoch } from './format'

const epoch = Date.UTC(2026, 11, 22, 13, 2, 23)
const hour = 3_600_000

it('formats an epoch in UTC', () => expect(formatEpoch(epoch)).toBe('22 Dec, 13:02 UTC'))

it.each([
  [0.5, 'less than an hour away'],
  [1.5, '1 hour earlier'],
  [47, '47 hours earlier'],
  [49, '2 days earlier'],
  [-3, '3 hours later'],
])('describes an epoch %s hours before the shown time', (hours, text) =>
  expect(describeDistance(epoch, epoch + hours * hour)).toBe(text),
)
