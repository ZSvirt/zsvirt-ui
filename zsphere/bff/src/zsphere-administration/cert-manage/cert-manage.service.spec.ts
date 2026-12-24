import { CertManageService } from './cert-manage.service'
import { Config } from './utils/config'

describe('CertManageService certificate queries', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('returns HTTP state when privileged certificate configuration is unavailable', async () => {
    const config = new Config()
    jest.spyOn(config, 'isHttps').mockReturnValue(false)
    jest.spyOn(config, 'getCertPath').mockImplementation(() => new Promise<string>(() => {}))
    const service = new CertManageService(config)

    await expect(service.getCertInfo()).resolves.toEqual({ https: false })
  })

  it('reports HTTPS configuration failures instead of reading a default certificate', async () => {
    const config = new Config()
    jest.spyOn(config, 'isHttps').mockReturnValue(true)
    jest.spyOn(config, 'getCertPath').mockRejectedValue(new Error('certificate configuration denied'))
    const service = new CertManageService(config)

    await expect(service.getCertInfo()).rejects.toThrow('certificate configuration denied')
  })
})
