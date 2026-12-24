import { LongJobState } from '@/common/enum'

export function normalizeLongJobState(state?: string): LongJobState | undefined {
  return Object.values(LongJobState).find(value => value.toLowerCase() === state?.toLowerCase())
}
