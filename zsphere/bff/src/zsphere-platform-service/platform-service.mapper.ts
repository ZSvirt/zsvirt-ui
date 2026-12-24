import type {
  PlatformServiceInstanceInventory as ZStackPlatformServiceInstanceInventory,
  PlatformServicePackageInventory as ZStackPlatformServicePackageInventory
} from '@/api/zstack/types'

import type {
  PlatformServiceCard,
  PlatformServiceCardStatus,
  PlatformServiceHealthStatus,
  PlatformServiceType,
  PlatformServiceVmInstance
} from './platform-service.model'

type UnknownRecord = Record<string, unknown>

type PlatformServicePackageStatus =
  | 'Uploading'
  | 'UploadFailed'
  | 'Uploaded'
  | 'Deleting'
  | 'Deleted'

type PlatformServiceInstanceState =
  | 'Deploying'
  | 'Deployed'
  | 'DeployFailed'
  | 'Undeploying'
  | 'Undeployed'

type NormalizedPlatformServicePackage = Pick<
  ZStackPlatformServicePackageInventory,
  | 'uuid'
  | 'name'
  | 'artifactType'
  | 'imageUuid'
  | 'version'
  | 'lastError'
  | 'uploadFileUrl'
  | 'operationState'
  | 'currentStage'
  | 'progress'
  | 'currentStep'
  | 'createDate'
  | 'lastOpDate'
> & {
  serviceType: PlatformServiceType
  status: PlatformServicePackageStatus
  backupStorageUuid?: string
  backupStorageType?: string
  backupStorageFsid?: string
}

type NormalizedPlatformServiceInstance = Pick<
  ZStackPlatformServiceInstanceInventory,
  | 'uuid'
  | 'name'
  | 'packageUuid'
  | 'lastHealthCheckTime'
  | 'lastError'
  | 'currentStage'
  | 'currentStageIndex'
  | 'totalStages'
  | 'progress'
  | 'currentStep'
> & {
  serviceType: PlatformServiceType
  state: PlatformServiceInstanceState
  healthStatus?: PlatformServiceHealthStatus
  managementAddress?: string
  version?: string
  deployTime?: string
}

interface PlatformServiceCardInput {
  packages: NormalizedPlatformServicePackage[]
  instances: NormalizedPlatformServiceInstance[]
}

interface PlatformServiceDefinition {
  serviceType: PlatformServiceType
  name: string
  description: string
  entryPath: string
  overviewPath: string
}

export interface VmResourceNameMaps {
  clusters: Record<string, string>
  hosts: Record<string, string>
  l3Networks: Record<string, string>
  primaryStorages: Record<string, string>
  zones: Record<string, string>
}

const SERVICE_DEFINITIONS: PlatformServiceDefinition[] = [
  {
    serviceType: 'ZCenter',
    name: 'ZCenter Service',
    description: 'Multi-data-center aggregation, global resource view, and centralized O&M.',
    entryPath: '/virtualization-platform-service/all-services?service=ZCenter',
    overviewPath: '/virtualization-platform-service/zcenter-service'
  },
  {
    serviceType: 'ZLR',
    name: 'ZLR Service',
    description: 'Business continuity, replication, switchover, and recovery drill service.',
    entryPath: '/virtualization-platform-service/all-services?service=ZLR',
    overviewPath: '/virtualization-platform-service/zlr-service'
  }
]

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function omitUndefined<T extends Record<string, unknown>>(record: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined)
  ) as Partial<T>
}

export function getString(record: UnknownRecord | undefined, key: string): string | undefined {
  const value = record?.[key]
  return typeof value === 'string' ? value : undefined
}

function getNumber(record: UnknownRecord | undefined, key: string): number | undefined {
  const value = record?.[key]
  return typeof value === 'number' ? value : undefined
}

export function getRecord(
  record: UnknownRecord | undefined,
  key: string
): UnknownRecord | undefined {
  const value = record?.[key]
  return isRecord(value) ? value : undefined
}

export function getRecordArray(record: UnknownRecord | undefined, key: string): UnknownRecord[] {
  const value = record?.[key]
  return Array.isArray(value) ? value.filter(isRecord) : []
}

export function createEmptyVmResourceNameMaps(): VmResourceNameMaps {
  return {
    clusters: {},
    hosts: {},
    l3Networks: {},
    primaryStorages: {},
    zones: {}
  }
}

export function buildNameMap(inventories: unknown[] = []): Record<string, string> {
  return Object.fromEntries(
    inventories.filter(isRecord).flatMap(item => {
      const uuid = getString(item, 'uuid')
      const name = getString(item, 'name')
      return uuid && name ? [[uuid, name]] : []
    })
  )
}

export function uniqueStrings(values: Array<string | undefined>): string[] {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))))
}

export function pickPrimaryNic(vm: UnknownRecord): UnknownRecord | undefined {
  const nics = getRecordArray(vm, 'vmNics')
  const defaultL3NetworkUuid = getString(vm, 'defaultL3NetworkUuid')
  return (
    nics.find(
      nic => getString(nic, 'l3NetworkUuid') === defaultL3NetworkUuid && getString(nic, 'ip')
    ) ??
    nics.find(nic => getString(nic, 'ip')) ??
    nics[0]
  )
}

function pickRootVolume(vm: UnknownRecord): UnknownRecord | undefined {
  const volumes = getRecordArray(vm, 'allVolumes')
  return (
    volumes.find(volume => getString(volume, 'type') === 'Root') ??
    volumes.find(volume => getString(volume, 'primaryStorageUuid')) ??
    volumes[0]
  )
}

export function getPrimaryStorageUuid(vm: UnknownRecord): string | undefined {
  return (
    getString(vm, 'primaryStorageUuid') ??
    getString(vm, 'primaryStorageUuidForRootVolume') ??
    getString(getRecord(vm, 'primaryStorage'), 'uuid') ??
    getString(pickRootVolume(vm), 'primaryStorageUuid')
  )
}

function getPreferredName(
  uuid: string | undefined,
  names: Record<string, string>,
  fallback?: string
): string | undefined {
  if (fallback) {
    return fallback
  }
  if (uuid && names[uuid]) {
    return names[uuid]
  }
  return uuid
}

function mapPackageStatus(status: PlatformServicePackageStatus): PlatformServiceCardStatus {
  switch (status) {
    case 'Uploading':
      return 'uploading'
    case 'UploadFailed':
      return 'upload-failed'
    case 'Uploaded':
      return 'package-uploaded'
    case 'Deleting':
      return 'undeploying'
    case 'Deleted':
      return 'not-installed'
  }
}

function mapInstanceStatus(state: PlatformServiceInstanceState): PlatformServiceCardStatus {
  switch (state) {
    case 'Deploying':
      return 'deploying'
    case 'Deployed':
      return 'deployed'
    case 'DeployFailed':
      return 'deploy-failed'
    case 'Undeploying':
      return 'undeploying'
    case 'Undeployed':
      return 'undeployed'
  }
}

function getLatestPackage(
  packages: NormalizedPlatformServicePackage[],
  serviceType: PlatformServiceType
): NormalizedPlatformServicePackage | undefined {
  return packages
    .filter(item => item.serviceType === serviceType && item.status !== 'Deleted')
    .sort((left, right) => (right.lastOpDate ?? '').localeCompare(left.lastOpDate ?? ''))[0]
}

function getLatestInstance(
  instances: NormalizedPlatformServiceInstance[],
  serviceType: PlatformServiceType
): NormalizedPlatformServiceInstance | undefined {
  return instances
    .filter(item => item.serviceType === serviceType)
    .sort((left, right) => (right.deployTime ?? '').localeCompare(left.deployTime ?? ''))[0]
}

export function buildPlatformServiceCards(input: PlatformServiceCardInput): PlatformServiceCard[] {
  return SERVICE_DEFINITIONS.map(definition => {
    const latestInstance = getLatestInstance(input.instances, definition.serviceType)
    const platformPackage = getLatestPackage(input.packages, definition.serviceType)
    const instance =
      latestInstance?.state === 'Undeployed' && platformPackage ? undefined : latestInstance
    const packageUuid =
      platformPackage?.uuid ??
      (instance?.state === 'Undeployed' ? undefined : instance?.packageUuid)

    const status = instance
      ? mapInstanceStatus(instance.state)
      : platformPackage
        ? mapPackageStatus(platformPackage.status)
        : 'not-installed'

    return {
      serviceType: definition.serviceType,
      name: definition.name,
      description: definition.description,
      status,
      healthStatus: instance?.healthStatus ?? 'Unknown',
      entryPath: definition.entryPath,
      overviewPath: definition.overviewPath,
      version: instance?.version ?? platformPackage?.version,
      packageUuid,
      packageName: platformPackage?.name,
      instanceUuid: instance?.uuid,
      instanceName: instance?.name,
      managementAddress: instance?.managementAddress,
      lastError: instance?.lastError ?? platformPackage?.lastError,
      operationState: platformPackage?.operationState,
      currentStage: instance?.currentStage ?? platformPackage?.currentStage,
      progress: instance?.progress ?? platformPackage?.progress,
      currentStep: instance?.currentStep ?? platformPackage?.currentStep,
      updatedAt:
        instance?.lastHealthCheckTime ?? instance?.deployTime ?? platformPackage?.lastOpDate
    }
  })
}

function normalizeServiceType(serviceType?: string): PlatformServiceType | undefined {
  switch (serviceType?.trim().toLowerCase()) {
    case 'zcenter':
      return 'ZCenter'
    case 'zlr':
      return 'ZLR'
    default:
      return undefined
  }
}

export function requirePlatformServiceType(serviceType: string): PlatformServiceType {
  const normalized = normalizeServiceType(serviceType)
  if (!normalized) {
    throw new Error(`Unsupported platform service type: ${serviceType}`)
  }
  return normalized
}

export function normalizePackages(
  inventories: unknown[] = [],
  fallbackServiceType?: PlatformServiceType
): NormalizedPlatformServicePackage[] {
  return inventories.filter(isRecord).flatMap(item => {
    const serviceType = normalizeServiceType(getString(item, 'serviceType')) ?? fallbackServiceType
    if (!serviceType) {
      return []
    }

    return [
      {
        uuid: getString(item, 'uuid'),
        name: getString(item, 'name'),
        serviceType,
        artifactType: getString(item, 'artifactType'),
        status:
          getString(item, 'status') === 'Uploading' ||
          getString(item, 'status') === 'UploadFailed' ||
          getString(item, 'status') === 'Deleting' ||
          getString(item, 'status') === 'Deleted'
            ? (getString(item, 'status') as PlatformServicePackageStatus)
            : 'Uploaded',
        imageUuid: getString(item, 'imageUuid'),
        backupStorageUuid: getString(item, 'backupStorageUuid'),
        backupStorageType: getString(item, 'backupStorageType'),
        backupStorageFsid: getString(item, 'backupStorageFsid'),
        version: getString(item, 'version'),
        lastError: getString(item, 'lastError'),
        uploadFileUrl: getString(item, 'uploadFileUrl'),
        operationState: getString(item, 'operationState'),
        currentStage: getString(item, 'currentStage'),
        progress: getNumber(item, 'progress'),
        currentStep: getString(item, 'currentStep'),
        createDate: getString(item, 'createDate'),
        lastOpDate: getString(item, 'lastOpDate')
      }
    ]
  })
}

export function normalizeInstances(
  inventories: unknown[] = [],
  fallbackServiceType?: PlatformServiceType
): NormalizedPlatformServiceInstance[] {
  return inventories.filter(isRecord).flatMap(item => {
    const serviceType = normalizeServiceType(getString(item, 'serviceType')) ?? fallbackServiceType
    if (!serviceType) {
      return []
    }

    return [
      {
        uuid: getString(item, 'uuid'),
        name: getString(item, 'name'),
        serviceType,
        packageUuid: getString(item, 'packageUuid'),
        state:
          getString(item, 'state') === 'Deploying' ||
          getString(item, 'state') === 'DeployFailed' ||
          getString(item, 'state') === 'Undeploying' ||
          getString(item, 'state') === 'Undeployed'
            ? (getString(item, 'state') as PlatformServiceInstanceState)
            : 'Deployed',
        healthStatus:
          getString(item, 'healthStatus') === 'Checking' ||
          getString(item, 'healthStatus') === 'Healthy' ||
          getString(item, 'healthStatus') === 'Unhealthy'
            ? (getString(item, 'healthStatus') as PlatformServiceHealthStatus)
            : 'Unknown',
        managementAddress: getString(item, 'managementAddress'),
        version: getString(item, 'version'),
        deployTime: getString(item, 'deployTime'),
        lastHealthCheckTime: getString(item, 'lastHealthCheckTime'),
        lastError: getString(item, 'lastError'),
        currentStage: getString(item, 'currentStage'),
        currentStageIndex: getNumber(item, 'currentStageIndex'),
        totalStages: getNumber(item, 'totalStages'),
        progress: getNumber(item, 'progress'),
        currentStep: getString(item, 'currentStep')
      }
    ]
  })
}

export function buildPlatformServiceCardFromInventory(
  serviceType: PlatformServiceType,
  input: { packages: unknown[]; instances: unknown[] }
): PlatformServiceCard | null {
  const packages = normalizePackages(input.packages, serviceType)
  const instances = normalizeInstances(input.instances, serviceType)

  if (!packages.length && !instances.length) {
    return null
  }

  return (
    buildPlatformServiceCards({ packages, instances }).find(
      card => card.serviceType === serviceType
    ) ?? null
  )
}

export function normalizeVmInstances(
  inventories: unknown[] = [],
  resourceNames: VmResourceNameMaps = createEmptyVmResourceNameMaps()
): PlatformServiceVmInstance[] {
  return inventories.filter(isRecord).map(item => {
    const primaryNic = pickPrimaryNic(item)
    const l3Network = getRecord(primaryNic, 'l3Network')
    const zone = getRecord(item, 'zone')
    const cluster = getRecord(item, 'cluster')
    const host = getRecord(item, 'host')
    const primaryStorage = getRecord(item, 'primaryStorage')
    const zoneUuid = getString(item, 'zoneUuid') ?? getString(zone, 'uuid')
    const clusterUuid = getString(item, 'clusterUuid') ?? getString(cluster, 'uuid')
    const hostUuid = getString(item, 'hostUuid') ?? getString(host, 'uuid')
    const primaryStorageUuid = getPrimaryStorageUuid(item)
    const l3NetworkUuid =
      getString(primaryNic, 'l3NetworkUuid') ??
      getString(item, 'defaultL3NetworkUuid') ??
      getString(l3Network, 'uuid')
    const ipAddress = getString(primaryNic, 'ip') ?? getString(item, 'defaultIp')

    return omitUndefined({
      uuid: getString(item, 'uuid'),
      name: getString(item, 'name'),
      state: getString(item, 'state'),
      type: getString(item, 'type'),
      hypervisorType: getString(item, 'hypervisorType'),
      platform: getString(item, 'platform'),
      hostUuid,
      defaultIp: ipAddress,
      ipAddress,
      netmask: getString(primaryNic, 'netmask'),
      gateway: getString(primaryNic, 'gateway'),
      dataCenter: getPreferredName(zoneUuid, resourceNames.zones, getString(zone, 'name')),
      runningLocation: getPreferredName(
        hostUuid ?? clusterUuid,
        hostUuid ? resourceNames.hosts : resourceNames.clusters,
        getString(host, 'name') ?? getString(cluster, 'name')
      ),
      storageLocation: getPreferredName(
        primaryStorageUuid,
        resourceNames.primaryStorages,
        getString(primaryStorage, 'name')
      ),
      distributedPortGroup: getPreferredName(
        l3NetworkUuid,
        resourceNames.l3Networks,
        getString(l3Network, 'name')
      ),
      cpuNum: getNumber(item, 'cpuNum'),
      memorySize: getNumber(item, 'memorySize')
    }) as PlatformServiceVmInstance
  })
}
