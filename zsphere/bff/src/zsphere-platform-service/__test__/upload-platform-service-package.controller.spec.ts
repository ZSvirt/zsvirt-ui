jest.mock('@/common/upload-package/base-upload-package.controller', () => ({
  BaseUploadPackageController: class BaseUploadPackageController {
    uploadProxyService = { proxyUpload: jest.fn() }
    fileSizeHeaderName = 'x-file-size'
    forwardHeaderNames = ['content-range']
  }
}))

jest.mock('../action/upload/upload-platform-service-package.executor', () => ({
  UploadPlatformServicePackageExecutor: class UploadPlatformServicePackageExecutor {}
}))

import { RequestMethod } from '@nestjs/common'
import { HTTP_CODE_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants'

import { UploadPlatformServicePackageController } from '../action/upload/upload-platform-service-package.controller'

describe('UploadPlatformServicePackageController', () => {
  function createController() {
    const executor = {
      acknowledgeChunk: jest.fn().mockResolvedValue(undefined),
      complete: jest.fn().mockResolvedValue(undefined)
    }
    const controller = new UploadPlatformServicePackageController(executor as never)
    return {
      controller: controller as any,
      executor
    }
  }

  it('keeps the upload proxy route contract and delegates chunk acknowledgement', async () => {
    const { controller, executor } = createController()
    controller.uploadProxyService.proxyUpload.mockImplementation(
      async ({ onBackendResponse }: { onBackendResponse: () => Promise<void> }) =>
        onBackendResponse()
    )
    const request = {
      headers: {
        'x-session-id': 'session-1',
        'job-id': 'long-job-1',
        'content-range': 'bytes 0-99/1000'
      }
    }
    const response = {}

    await controller.transition(request, response)

    expect(controller.uploadProxyService.proxyUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        request,
        response,
        uploadTypes: ['platformServicePackage'],
        fileSizeHeaderName: 'x-file-size',
        forwardHeaderNames: ['content-range']
      })
    )
    expect(executor.acknowledgeChunk).toHaveBeenCalledWith('session-1', 'long-job-1', {
      start: 0,
      end: 100
    })
  })

  it('uses the first string value from repeated upload headers', async () => {
    const { controller, executor } = createController()
    controller.uploadProxyService.proxyUpload.mockImplementation(
      async ({ onBackendResponse }: { onBackendResponse: () => Promise<void> }) =>
        onBackendResponse()
    )

    await controller.transition(
      {
        headers: {
          'x-session-id': ['session-1', 'session-2'],
          'job-id': ['long-job-1', 'long-job-2'],
          'content-range': 'bytes 0-99/1000'
        }
      },
      {}
    )

    expect(executor.acknowledgeChunk).toHaveBeenCalledWith('session-1', 'long-job-1', {
      start: 0,
      end: 100
    })
  })

  it.each([
    [{ 'job-id': 'long-job-1', 'content-range': 'bytes 0-99/1000' }],
    [{ 'x-session-id': 'session-1', 'content-range': 'bytes 0-99/1000' }],
    [{ 'x-session-id': 'session-1', 'job-id': 'long-job-1' }],
    [
      {
        'x-session-id': 1,
        'job-id': 'long-job-1',
        'content-range': 'bytes 0-99/1000'
      }
    ],
    [
      {
        'x-session-id': 'session-1',
        'job-id': 'long-job-1',
        'content-range': 'bytes 100-99/1000'
      }
    ],
    [
      {
        'x-session-id': 'session-1',
        'job-id': 'long-job-1',
        'content-range': 'bytes 0-1000/1000'
      }
    ]
  ])('silently skips invalid chunk acknowledgement metadata', async headers => {
    const { controller, executor } = createController()
    controller.uploadProxyService.proxyUpload.mockImplementation(
      async ({ onBackendResponse }: { onBackendResponse: () => Promise<void> }) =>
        onBackendResponse()
    )

    await controller.transition({ headers }, {})

    expect(executor.acknowledgeChunk).not.toHaveBeenCalled()
  })

  it('keeps the legacy hash-check response unchanged', async () => {
    const { controller } = createController()

    await expect(controller.platformServiceFileUploadCheck('hash-1')).resolves.toEqual({})
  })

  it('keeps the feature completion route as a void compatibility delegate', async () => {
    const { controller, executor } = createController()

    await expect(
      controller.complete('long-job-1', {
        headers: { 'x-session-id': 'session-1' }
      })
    ).resolves.toBeUndefined()

    expect(executor.complete).toHaveBeenCalledWith('session-1', 'long-job-1')
  })

  it.each([
    ['transition', 'uploadPlatformServicePackage', RequestMethod.POST],
    [
      'platformServiceFileUploadCheck',
      'uploadPlatformServicePackagehashcheck/:hash',
      RequestMethod.GET
    ],
    ['complete', 'uploadPlatformServicePackage/complete/:longJobUuid', RequestMethod.POST]
  ] as const)(
    'exposes %s on the existing REST path and method',
    (methodName, expectedPath, expectedMethod) => {
      const handler = UploadPlatformServicePackageController.prototype[methodName]

      expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(expectedPath)
      expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(expectedMethod)
      expect(Reflect.getMetadata(PATH_METADATA, UploadPlatformServicePackageController)).toBe('api')
    }
  )

  it('keeps complete on Nest default status handling', () => {
    const handler = UploadPlatformServicePackageController.prototype.complete

    expect(Reflect.getMetadata(HTTP_CODE_METADATA, handler)).toBeUndefined()
    expect(
      Reflect.getMetadata(
        'design:returntype',
        UploadPlatformServicePackageController.prototype,
        'complete'
      )
    ).toBe(Promise)
  })
})
