import { CreateInstancePayload, CreateInstanceService } from './create-instance'
import { CreateInstanceFromOvfService } from './create-instance-from-ovf'

jest.mock('uuid', () => ({ v4: jest.fn(() => 'generated-uuid') }))
jest.mock('@/base/action-service', () => ({ ActionService: class ActionService {} }))
jest.mock('@/api/zstack/base/action-advance', () => ({ ActionAdvance: class ActionAdvance {} }))
jest.mock('@/api/zstack/base/query-advance', () => ({ QueryAdvance: class QueryAdvance {} }))
jest.mock('@/api/zstack/base/zstack-api-base', () => ({ ZStackApiBase: class ZStackApiBase {} }))
jest.mock('@/common/long-job/long-job.service', () => ({ LongJobService: class LongJobService {} }))
jest.mock('cron', () => ({
  CronJob: class {
    constructor(
      _schedule: string,
      private readonly tick: () => void
    ) {}

    start() {
      this.tick()
    }
  }
}))

describe('CreateInstanceFromOvfService', () => {
  it('retains NIC system tags in the serialized job submitted to the management node', async () => {
    const service = new CreateInstanceFromOvfService()
    const submit = jest.fn().mockResolvedValue({ inventory: { apiId: 'job-api', uuid: 'job-1' } })
    Object.assign(service, {
      _context: { req: { headers: { 'x-session-id': 'session-1' } } },
      _zsSession: { findOne: jest.fn().mockResolvedValue({ userId: 'user-1' }) },
      zsLongJob: { create: jest.fn().mockResolvedValue({}) },
      recordActionService: {
        recordActionStart: jest.fn().mockResolvedValue(undefined),
        recordTaskStart: jest.fn().mockResolvedValue(undefined)
      },
      submitLongJobAction: { call: submit },
      schedulerRegistry: {
        addCronJob: jest.fn(),
        deleteCronJob: jest.fn(),
        getCronJob: () => ({ stop: jest.fn() })
      },
      queryLongJobAction: {
        call: jest.fn().mockResolvedValue({
          inventories: [
            {
              name: 'APICreateVmInstanceFromOvfMsg',
              uuid: 'job-1',
              state: 'Running',
              jobResult: '{"stage":"imageUploadRequired"}'
            }
          ]
        })
      },
      createVmInstanceService: new CreateInstanceService()
    })
    const vmNics = [
      { l3NetworkUuid: 'zns-l3', driverType: 'virtio' },
      { l3NetworkUuid: 'flat-l3', driverType: 'SR-IOV' }
    ]
    const jsonCreateVmParam = Object.assign(new CreateInstancePayload(), {
      name: 'ovf-vm',
      count: 1,
      cdromList: [],
      rootPrimaryStorageUuid: 'storage-1',
      rootPoolName: 'root-pool',
      defaultL3NetworkUuid: 'zns-l3',
      vmNicParams: JSON.stringify(vmNics),
      vmNicConfig: [
        {
          l3NetworkUuid: 'zns-l3',
          enableSRIOV: false,
          systemTags: ['ZnsNicMode::kernel', 'ipv4Netmask::zns-l3::255.255.255.0']
        },
        {
          l3NetworkUuid: 'flat-l3',
          enableSRIOV: true,
          securityGroupList: ['flat-sg']
        }
      ]
    })

    await service.createInstanceFromOvf({
      action: { actionId: 'action-1', name: 'Import OVF', total: 1 },
      payload: { jsonCreateVmParam, xmlBase64: 'b3Zm', backupStorageUuid: 'backup-1' }
    })

    expect(submit).toHaveBeenCalledTimes(1)
    const [params, info] = submit.mock.calls[0]
    expect(params.jobName).toBe('APICreateVmInstanceFromOvfMsg')
    expect(info).toEqual({ actionId: 'action-1', taskId: 'action-1' })
    const job = JSON.parse(params.jobData)
    expect(job).toMatchObject({ backupStorageUuid: 'backup-1', xmlBase64: 'b3Zm' })
    const vm = JSON.parse(job.jsonCreateVmParam)
    expect(vm).toMatchObject({
      name: 'ovf-vm',
      defaultL3NetworkUuid: 'zns-l3',
      l3NetworkUuids: ['zns-l3', 'flat-l3'],
      rootVolumeSystemTags: ['ceph::rootPoolName::root-pool'],
      systemTags: [
        'createWithoutCdRom::true',
        'primaryStorageUuidForDataVolume::storage-1',
        'ZnsNicMode::kernel',
        'ipv4Netmask::zns-l3::255.255.255.0',
        'enableSRIOV::flat-l3',
        'l3::flat-l3::SecurityGroupUuids::flat-sg',
        'vmPriority::Normal',
        'cleanTraffic::false'
      ]
    })
    expect(JSON.parse(vm.vmNicParams)).toEqual(vmNics)
    expect(vm).not.toHaveProperty('vmNicConfig')
  })
})
