jest.mock('@/common/zql/index', () => ({
  __esModule: true,
  default: {
    stringify: jest.fn(() => 'query systemTag')
  },
  ZOp: {
    like: 'like'
  }
}))

import {
  normalizeUploadPackageDetails,
  normalizeUploadPackageJobResult,
  resolveUploadPackageArtifactUuid,
  resolveUploadPackageUploadUrl
} from './upload-package-target'
import { UploadPackageTargetNotReadyError } from './upload-package-target-not-ready.error'

describe('upload-package-target', () => {
  it('does not treat installPath as an upload target', () => {
    const details = normalizeUploadPackageDetails({
      uuid: 'package-1',
      installPath: '/zmigrate/package/ZMigrate-12.tar.gz'
    })

    expect(resolveUploadPackageUploadUrl(details)).toBeUndefined()
    expect(details).not.toHaveProperty('softwarePackageUploadUrl')
    expect(details).not.toHaveProperty('uploadFileUrl')
    expect(details).not.toHaveProperty('uploadUrl')
    expect(resolveUploadPackageArtifactUuid(details)).toBe('package-1')
  })

  it('normalizes software package upload target aliases', () => {
    const details = normalizeUploadPackageDetails({
      artifactUuid: 'package-2',
      uploadFileUrl: 'http://example.com/package-upload'
    })

    expect(details).toMatchObject({
      softwarePackageUuid: 'package-2',
      artifactUuid: 'package-2',
      softwarePackageUploadUrl: 'http://example.com/package-upload',
      uploadFileUrl: 'http://example.com/package-upload',
      uploadUrl: 'http://example.com/package-upload'
    })
  })

  it('keeps the default common system-tag URL extraction compatible', async () => {
    const zqlService = {
      call: jest.fn().mockResolvedValue({
        results: [
          {
            inventories: [
              {
                tag: 'uploadUrl::http://example.com/package-upload::ignored'
              }
            ]
          }
        ]
      })
    }

    const result = await normalizeUploadPackageJobResult(
      {
        artifactUuid: 'package-system-tag',
        inventory: {}
      },
      zqlService as never
    )

    expect(result.uploadUrl).toBe('http://example.com/package-upload')
    expect(zqlService.call).toHaveBeenCalledTimes(1)
  })

  it('keeps the common artifact UUID precedence unchanged when feature aliases are present', () => {
    expect(
      resolveUploadPackageArtifactUuid({
        uuid: 'common-root-uuid',
        targetResourceUuid: 'platform-target-uuid',
        packageUuid: 'platform-package-uuid',
        inventory: {
          uuid: 'common-inventory-uuid',
          targetResourceUuid: 'platform-inventory-target-uuid'
        }
      })
    ).toBe('common-root-uuid')

    expect(
      resolveUploadPackageArtifactUuid({
        targetResourceUuid: 'platform-target-uuid',
        packageUuid: 'platform-package-uuid',
        inventory: {
          targetResourceUuid: 'platform-inventory-target-uuid'
        }
      })
    ).toBeUndefined()
  })

  it.each([
    [{ inventory: {} }, 'missing software package uuid'],
    [{ inventory: { uuid: 'package-1' } }, 'missing upload target']
  ])('marks an incomplete target as not ready', async (jobResult, message) => {
    const zqlService = {
      call: jest.fn().mockResolvedValue({ results: [] })
    }

    const error = await normalizeUploadPackageJobResult(jobResult, zqlService as never).catch(
      error => error
    )

    expect(error).toBeInstanceOf(UploadPackageTargetNotReadyError)
    expect(error.message).toContain(message)
  })

  it('does not convert a system-tag query failure into target-not-ready', async () => {
    const queryError = new Error('system tag query failed')
    const zqlService = {
      call: jest.fn().mockRejectedValue(queryError)
    }

    await expect(
      normalizeUploadPackageJobResult({ inventory: { uuid: 'package-1' } }, zqlService as never)
    ).rejects.toBe(queryError)
  })
})
