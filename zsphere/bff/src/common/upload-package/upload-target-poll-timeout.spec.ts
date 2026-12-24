import {
  buildUploadTargetPollTimeoutQueryParams,
  resolveUploadTargetPollTimeoutMs
} from './upload-target-poll-timeout'

describe('buildUploadTargetPollTimeoutQueryParams', () => {
  it('builds the software package upload timeout query conditions', () => {
    expect(buildUploadTargetPollTimeoutQueryParams()).toEqual({
      conditions: [
        { key: 'category', op: 'eq', value: 'softwarePackage' },
        { key: 'name', op: 'eq', value: 'upload.max.idle.duration.in.seconds' }
      ]
    })
  })
})

describe('resolveUploadTargetPollTimeoutMs', () => {
  it.each([
    ['60', 48_000],
    ['30', 24_000],
    ['10', 8_000],
    ['5', 4_000],
    ['3', 3_000],
    ['2', 2_000],
    ['1', 1_000],
    ['1.5', 2_000],
    ['0', 0]
  ])('converts a %s second value to %dms', (value, expected) => {
    expect(resolveUploadTargetPollTimeoutMs([{ value }])).toBe(expected)
  })

  it('falls back from an invalid value to a valid defaultValue', () => {
    expect(resolveUploadTargetPollTimeoutMs([{ value: '-1', defaultValue: '30' }])).toBe(24_000)
  })

  it.each([
    undefined,
    null,
    [],
    [{}],
    [{ value: '' }],
    [{ value: 'NaN' }],
    [{ value: '-1' }],
    [{ value: Number.MAX_SAFE_INTEGER }],
    [{ value: {}, defaultValue: [] }]
  ])('uses the 60 second baseline for invalid inventories %#', inventories => {
    expect(resolveUploadTargetPollTimeoutMs(inventories)).toBe(48_000)
  })

  it('accepts numeric values from a narrowed external response', () => {
    expect(resolveUploadTargetPollTimeoutMs([{ value: 3 }])).toBe(3_000)
  })
})
