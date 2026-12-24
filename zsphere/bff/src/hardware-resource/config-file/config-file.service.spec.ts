import type { ScanVmInstanceMetadataFromPrimaryStorageAction } from '@/api/zstack/ScanVmInstanceMetadataFromPrimaryStorageAction'

jest.mock('@/api/zstack/base/query-base', () => ({
  Op: { eq: 'eq' },
  extractAndRemoveExtraCondition: (conditions: Array<{ key: string; value: unknown }>) => [
    [],
    Object.fromEntries(conditions.map(condition => [condition.key, condition]))
  ]
}))
jest.mock('@/api/zstack/ScanVmInstanceMetadataFromPrimaryStorageAction', () => ({
  ScanVmInstanceMetadataFromPrimaryStorageAction: class {}
}))
jest.mock('@/zsphere-resource/vm-instance/vm-instance-query/vm-instance-query.service', () => ({
  VmInstanceQueryService: class {}
}))

import { ConfigFileService } from './config-file.service'

describe('ConfigFileService', () => {
  it('只返回可注册的完整元数据，并把 UUID 冲突映射为重置 UUID', async () => {
    const service = new ConfigFileService()
    const scanAction = {
      call: jest.fn().mockResolvedValue({
        vmInstanceMetadata: [
          {
            vmUuid: 'unregistered-vm',
            vmName: 'unregistered',
            metadataPath: '/metadata/unregistered.vmmeta',
            incomplete: false,
            registrationStatus: 'UNREGISTERED'
          },
          {
            vmUuid: 'registered-vm',
            vmName: 'registered',
            metadataPath: '/metadata/registered.vmmeta',
            incomplete: false,
            registrationStatus: 'REGISTERED'
          },
          {
            vmUuid: 'conflicted-vm',
            vmName: 'conflicted',
            metadataPath: '/metadata/conflicted.vmmeta',
            incomplete: false,
            registrationStatus: 'UUID_CONFLICT'
          },
          {
            vmUuid: 'incomplete-vm',
            vmName: 'incomplete',
            metadataPath: '/metadata/incomplete.vmmeta',
            incomplete: true,
            registrationStatus: 'UNREGISTERED'
          },
          {
            vmUuid: 'unknown-vm',
            vmName: 'unknown',
            metadataPath: '/metadata/unknown.vmmeta',
            incomplete: false,
            registrationStatus: 'UNKNOWN'
          },
          {
            vmUuid: 'missing-status-vm',
            vmName: 'missing-status',
            metadataPath: '/metadata/missing-status.vmmeta',
            incomplete: false
          },
          null,
          'invalid-metadata'
        ]
      })
    }
    service.scanVmInstanceMetadataFromPrimaryStorageAction =
      scanAction as unknown as ScanVmInstanceMetadataFromPrimaryStorageAction

    const result = await service.getConfigFileList({
      conditions: [{ key: 'PrimaryStorageUuid', op: '=', value: 'primary-storage-uuid' }]
    })

    expect(scanAction.call).toHaveBeenCalledWith({ uuid: 'primary-storage-uuid' })
    expect(result).toEqual({
      list: [
        expect.objectContaining({
          uuid: 'unregistered-vm',
          regenerateUuidRequired: false
        }),
        expect.objectContaining({
          uuid: 'conflicted-vm',
          regenerateUuidRequired: true
        })
      ],
      total: 2
    })
  })
})
