import { L3NetworkResolver } from './l3-network.resolver'

describe('L3NetworkResolver detail visibility', () => {
  const buildResolver = () => {
    const resolver = new L3NetworkResolver()
    const query = jest.fn()
    Object.assign(resolver, { queryL3NetworkService: { query } })
    return { resolver, query }
  }

  it('returns null when the session can no longer query the resource', async () => {
    const { resolver, query } = buildResolver()
    query.mockResolvedValue({ list: [], total: 0 })

    await expect(resolver.l3Network('revoked-network')).resolves.toBeNull()
  })

  it('does not turn upstream failures into missing-resource results', async () => {
    const { resolver, query } = buildResolver()
    const error = new Error('Network query failed')
    query.mockRejectedValue(error)

    await expect(resolver.l3Network('shared-network')).rejects.toBe(error)
  })
})
