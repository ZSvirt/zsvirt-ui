import { LongJobState } from '@/common/enum'

import { normalizeLongJobState } from './long-job-state'

describe('normalizeLongJobState', () => {
  it.each([
    ['Running', LongJobState.Running],
    ['running', LongJobState.Running],
    ['RUNNING', LongJobState.Running],
    ['sUcCeEdEd', LongJobState.Succeeded]
  ])('normalizes %s to %s', (state, expected) => {
    expect(normalizeLongJobState(state)).toBe(expected)
  })

  it.each([undefined, '', 'unknown'])('returns undefined for %s', state => {
    expect(normalizeLongJobState(state)).toBeUndefined()
  })
})
