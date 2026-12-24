jest.mock('@/api/zstack/QueryHostAction', () => ({ QueryHostAction: class QueryHostAction {} }))
jest.mock('@/utils', () => ({ execCommand: jest.fn() }))
jest.mock('./cube-config.service', () => ({ CubeConfigService: class CubeConfigService {} }))

import { execCommand } from '@/utils'

import { CubeService } from './cube.service'

const command = execCommand as jest.MockedFunction<typeof execCommand>

describe('Cube environment selection', () => {
  let now = 0

  const createService = (getForceCube = async () => false) => {
    const service = new CubeService()
    Object.assign(service, { cubeConfigService: { getForceCube } })
    return service
  }

  beforeEach(() => {
    command.mockReset()
    // Expire the worker-level cache between tests without adding a test-only reset API.
    now += 60_001
    jest.spyOn(Date, 'now').mockImplementation(() => now)
  })

  afterEach(() => jest.restoreAllMocks())

  it('selects Cube for an ISO deployment when the persisted override is enabled', async () => {
    command.mockResolvedValue({ stdout: 'false', stderr: '' })
    const service = new CubeService()
    Object.assign(service, {
      cubeConfigService: { getForceCube: async () => true }
    })

    await expect(service.isCube()).resolves.toBe(true)
    expect(command).not.toHaveBeenCalled()
  })

  it.each([true, false])(
    'uses actual deployment detection when the override is disabled (%s)',
    async deployed => {
      command.mockResolvedValue({ stdout: JSON.stringify(deployed), stderr: '' })
      const service = new CubeService()
      Object.assign(service, {
        cubeConfigService: { getForceCube: async () => false }
      })

      await expect(service.isCube()).resolves.toBe(deployed)
    }
  )

  it('does not disguise a configuration read failure as a non-Cube environment', async () => {
    command.mockResolvedValue({ stdout: 'false', stderr: '' })
    const service = new CubeService()
    Object.assign(service, {
      cubeConfigService: {
        getForceCube: async () => {
          throw new Error('configuration database unavailable')
        }
      }
    })

    await expect(service.isCube()).rejects.toThrow('configuration database unavailable')
    expect(command).not.toHaveBeenCalled()
  })

  it('shares an in-flight deployment probe across request-scoped instances', async () => {
    let finishProbe!: (value: { stdout: string; stderr: string }) => void
    command.mockReturnValueOnce(
      new Promise(resolve => {
        finishProbe = resolve
      })
    )
    const first = createService().isCube()
    await Promise.resolve()
    now += 120_000
    const second = createService().isCube()
    await Promise.resolve()

    expect(command).toHaveBeenCalledTimes(1)
    finishProbe({ stdout: 'false', stderr: '' })
    await expect(Promise.all([first, second])).resolves.toEqual([false, false])

    // The cache lifetime starts when the slow probe completes, not when it starts.
    now += 59_999
    await expect(createService().isCube()).resolves.toBe(false)
    expect(command).toHaveBeenCalledTimes(1)
  })

  it.each([true, false])(
    'reuses cached physical deployment state across requests (%s)',
    async deployed => {
      command.mockResolvedValue({ stdout: JSON.stringify(deployed), stderr: '' })

      await expect(createService().isCube()).resolves.toBe(deployed)
      await expect(createService().isCube()).resolves.toBe(deployed)
      expect(command).toHaveBeenCalledTimes(1)
    }
  )

  it('refreshes physical deployment state when the cache expires', async () => {
    command
      .mockResolvedValueOnce({ stdout: 'false', stderr: '' })
      .mockResolvedValue({ stdout: 'true', stderr: '' })

    await expect(createService().isCube()).resolves.toBe(false)
    now += 59_999
    await expect(createService().isCube()).resolves.toBe(false)
    expect(command).toHaveBeenCalledTimes(1)

    now += 1
    await expect(createService().isCube()).resolves.toBe(true)
    expect(command).toHaveBeenCalledTimes(2)
  })

  it('observes override changes immediately without caching them with physical state', async () => {
    let forceCube = false
    const getForceCube = async () => forceCube
    const first = createService(getForceCube)
    const second = createService(getForceCube)
    command.mockResolvedValue({ stdout: 'false', stderr: '' })

    await expect(first.isCube()).resolves.toBe(false)
    forceCube = true
    await expect(second.getCubeState()).resolves.toEqual({
      configured: { forceCube: true },
      effective: { isCube: true, source: 'database-override' }
    })
    forceCube = false
    await expect(first.getCubeState()).resolves.toEqual({
      configured: { forceCube: false },
      effective: { isCube: false, source: 'auto-detection' }
    })
    expect(command).toHaveBeenCalledTimes(1)
  })

  it('propagates a configuration failure even while physical state is cached', async () => {
    command.mockResolvedValue({ stdout: 'false', stderr: '' })
    await expect(createService().isCube()).resolves.toBe(false)
    const service = createService(async () => {
      throw new Error('configuration database unavailable')
    })

    await expect(service.isCube()).rejects.toThrow('configuration database unavailable')
    expect(command).toHaveBeenCalledTimes(1)
  })
})
