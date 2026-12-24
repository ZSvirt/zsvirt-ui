import type { ZsActionApi } from '@/model/zs-action-api.model'

export async function persistZnsApiAudit(
  record: ZsActionApi | null | undefined,
  status: 'Success' | 'Failed' | 'Unknown',
  response: object
): Promise<void> {
  if (!record) return
  // MySQL does not always return the generated id for this model.
  const model = record.constructor as typeof ZsActionApi
  const identity =
    record.id == null
      ? { apiId: record.apiId, actionId: record.actionId, taskId: record.taskId, name: record.name }
      : { id: record.id }
  // The model stores JSON via its TEXT accessor.
  const [updated] = await model.update(
    { status, resp: response as unknown as string, lastOpDate: new Date() },
    { where: { ...identity, status: 'Running' }, limit: 1 }
  )
  if (updated !== 1) throw new Error('Expected to finalize one ZNS API audit row')
}
