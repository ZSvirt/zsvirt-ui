import { Op } from 'sequelize'

import { OperationLogResolver } from './operation-log.resolver'
import { OperationLogService } from './operation-log.service'

describe('OperationLogResolver.operationLogList', () => {
  const params = {
    conditions: [
      { key: 'actionId', value: 'action-1' },
      { key: 'userId', value: 'user-1' }
    ]
  }

  const createResolver = () => {
    const findAndCountAll = jest.fn()
    const service = new OperationLogService()
    Object.assign(service, { zsAction: { findAndCountAll } })
    const resolver = new OperationLogResolver()
    resolver.operationLogService = service
    return { resolver, findAndCountAll }
  }

  it('rejects when reading the operation log fails', async () => {
    const { resolver, findAndCountAll } = createResolver()
    const error = new Error('Operation log database unavailable')
    findAndCountAll.mockRejectedValueOnce(error)

    await expect(resolver.operationLogList(params)).rejects.toBe(error)
  })

  it('returns an empty list when no record matches both conditions', async () => {
    const { resolver, findAndCountAll } = createResolver()
    findAndCountAll.mockResolvedValueOnce({ rows: [], count: 0 })

    await expect(resolver.operationLogList(params)).resolves.toEqual({ list: [], total: 0 })
    expect(findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          [Op.and]: [{ actionId: { [Op.eq]: 'action-1' } }, { userId: { [Op.eq]: 'user-1' } }]
        }
      })
    )
  })
})
