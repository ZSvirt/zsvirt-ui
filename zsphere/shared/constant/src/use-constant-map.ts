/**
 * 该文件为脚本自动生成文件，请勿随意修改。
 * */
import { useMemo } from 'react'

export enum ConstantEnum {
  alarm = 'alarm',
  combined = 'combined',
  event = 'event',
  Enabled = 'Enabled',
  Disabled = 'Disabled',
  Email = 'Email',
  DingTalk = 'DingTalk',
  SYSTEM_HTTP = 'SYSTEM_HTTP',
  AliyunSms = 'AliyunSms',
  MicrosoftTeams = 'MicrosoftTeams',
  HTTP = 'HTTP',
  SNMP = 'SNMP',
  Emergent = 'Emergent',
  Important = 'Important',
  Normal = 'Normal',
  OK = 'OK',
  Alarm = 'Alarm',
  InsufficientData = 'InsufficientData',
  Creating = 'Creating',
  Migrating = 'Migrating',
  Ready = 'Ready',
  NotInstantiated = 'NotInstantiated',
  Deleted = 'Deleted',
  Root = 'Root',
  Data = 'Data',
  Memory = 'Memory',
  BackupJob = 'BackupJob',
  OtherTasks = 'OtherTasks',
  AffinityVm = 'AffinityVm',
  AntiAffinityVm = 'AntiAffinityVm',
  VmAffinityHost = 'VmAffinityHost',
  VmAntiAffinityHost = 'VmAntiAffinityHost',
  Invalid = 'Invalid',
  Conflict = 'Conflict',
  Created = 'Created',
  Starting = 'Starting',
  Running = 'Running',
  Stopping = 'Stopping',
  Stopped = 'Stopped',
  Rebooting = 'Rebooting',
  Destroying = 'Destroying',
  Destroyed = 'Destroyed',
  Expunging = 'Expunging',
  Pausing = 'Pausing',
  Paused = 'Paused',
  Resuming = 'Resuming',
  VolumeMigrating = 'VolumeMigrating',
  Error = 'Error',
  Unknown = 'Unknown',
  NoState = 'NoState',
  Linux = 'Linux',
  Windows = 'Windows',
  WindowsVirtio = 'WindowsVirtio',
  Other = 'Other',
  Paravirtualization = 'Paravirtualization',
  Uninstall = 'Uninstall',
  IsRunning = 'IsRunning',
  Unsupport = 'Unsupport',
  Crashed = 'Crashed',
  VolumeRecovering = 'VolumeRecovering',
  Failed = 'Failed',
  DataMerging = 'DataMerging',
  null = 'null',
  Installed = 'Installed',
  BackupTask = 'BackupTask',
  CdpTask = 'CdpTask',
  Matched = 'Matched',
  Unmatched = 'Unmatched',
  Active = 'Active',
  Attached = 'Attached',
  Fault = 'Fault',
  Missing = 'Missing',
  Abnormal = 'Abnormal',
  Temperature = 'Temperature',
  Voltage = 'Voltage',
  Current = 'Current',
  Fan = 'Fan',
  Single = 'Single',
  Group = 'Group',
  Available = 'Available',
  Unable = 'Unable',
  Yes = 'Yes',
  No = 'No',
  fiberChannel = 'fiberChannel',
  iSCSI = 'iSCSI',
  NVMe = 'NVMe',
  Ingress = 'Ingress',
  Egress = 'Egress',
  TCP = 'TCP',
  UDP = 'UDP',
  ICMP = 'ICMP',
  ALL = 'ALL',
  running = 'running',
  failed = 'failed',
  Completed = 'Completed',
  rootVolumeBackup = 'rootVolumeBackup',
  vmBackup = 'vmBackup',
  volumeBackup = 'volumeBackup',
  BackingUp = 'BackingUp',
  databaseBackup = 'databaseBackup',
  Maintenance = 'Maintenance',
  Deleting = 'Deleting',
  Connecting = 'Connecting',
  Connected = 'Connected',
  Disconnected = 'Disconnected',
  LocalStorage = 'LocalStorage',
  VCenter = 'VCenter',
  NFS = 'NFS',
  Ceph = 'Ceph',
  SharedMountPoint = 'SharedMountPoint',
  SharedBlock = 'SharedBlock',
  MiniStorage = 'MiniStorage',
  AliyunEBS = 'AliyunEBS',
  AliyunNAS = 'AliyunNAS',
  BlockStorage = 'BlockStorage',
  Addon = 'Addon',
  Success = 'Success',
  Exception = 'Exception',
  Canceled = 'Canceled',
  Include = 'Include',
  NotInclude = 'NotInclude',
  Full = 'Full',
  Incremental = 'Incremental',
  L2NoVlanNetwork = 'L2NoVlanNetwork',
  L2VlanNetwork = 'L2VlanNetwork',
  VxlanNetwork = 'VxlanNetwork',
  HardwareVxlanNetwork = 'HardwareVxlanNetwork',
  VxlanNetworkPool = 'VxlanNetworkPool',
  HardwareVxlanNetworkPool = 'HardwareVxlanNetworkPool',
  virtualSwitch = 'virtualSwitch',
  portGroup = 'portGroup',
  true = 'true',
  false = 'false',
  NkpBackedUp = 'NkpBackedUp',
  NkpNotBackedUp = 'NkpNotBackedUp',
  KmsConnected = 'KmsConnected',
  KmsNotConnected = 'KmsNotConnected',
  KmsTrusted = 'KmsTrusted',
  KmsNotTrusted = 'KmsNotTrusted',
  KmsNotTrustedByKms = 'KmsNotTrustedByKms',
  KmsNotTrustedByMn = 'KmsNotTrustedByMn',
  RootVolumeTemplate = 'RootVolumeTemplate',
  DataVolumeTemplate = 'DataVolumeTemplate',
  ISO = 'ISO',
  qcow2 = 'qcow2',
  iso = 'iso',
  raw = 'raw',
  vmtx = 'vmtx',
  Downloading = 'Downloading',
  SLB = 'SLB',
  vrouter = 'vrouter',
  Uploading = 'Uploading',
  downloadingOrUploading = 'downloadingOrUploading',
  PreMaintenance = 'PreMaintenance',
  NoElectric = 'NoElectric',
  POWER_ON = 'POWER_ON',
  POWER_OFF = 'POWER_OFF',
  POWER_BOOTING = 'POWER_BOOTING',
  POWER_SHUTDOWN = 'POWER_SHUTDOWN',
  POWER_UNKNOWN = 'POWER_UNKNOWN',
  UN_CONFIGURED = 'UN_CONFIGURED',
  supported = 'supported',
  notSupport = 'notSupport',
  GPU_Video_Controller = 'GPU_Video_Controller',
  GPU_Audio_Controller = 'GPU_Audio_Controller',
  Ethernet_Controller = 'Ethernet_Controller',
  GPU_3D_Controller = 'GPU_3D_Controller',
  Moxa_Device = 'Moxa_Device',
  Generic = 'Generic',
  UNVIRTUALIZABLE = 'UNVIRTUALIZABLE',
  SRIOV_VIRTUALIZABLE = 'SRIOV_VIRTUALIZABLE',
  VFIO_MDEV_VIRTUALIZABLE = 'VFIO_MDEV_VIRTUALIZABLE',
  SRIOV_VIRTUALIZED = 'SRIOV_VIRTUALIZED',
  VFIO_MDEV_VIRTUALIZED = 'VFIO_MDEV_VIRTUALIZED',
  SRIOV_VIRTUAL = 'SRIOV_VIRTUAL',
  UNKNOWN = 'UNKNOWN',
  System = 'System',
  SystemDisk = 'SystemDisk',
  CacheDisk = 'CacheDisk',
  DataDisk = 'DataDisk',
  Rebuilding = 'Rebuilding',
  Offline = 'Offline',
  ImageCache = 'ImageCache',
  BackupStorage = 'BackupStorage',
  Unprovisioned = 'Unprovisioned',
  Provisioning = 'Provisioning',
  Provisioned = 'Provisioned',
  HWInfoUnknown = 'HWInfoUnknown',
  PxeBooting = 'PxeBooting',
  PxeBootFailed = 'PxeBootFailed',
  Allocated = 'Allocated',
  PowerOn = 'PowerOn',
  PowerOff = 'PowerOff',
  ImageStoreBackupStorage = 'ImageStoreBackupStorage',
  SftpBackupStorage = 'SftpBackupStorage',
  Read = 'Read',
  Unread = 'Unread',
  Local = 'Local',
  OpenLdap = 'OpenLdap',
  WindowsAD = 'WindowsAD',
  CAS = 'CAS',
  OAuth2 = 'OAuth2',
  REJECT = 'REJECT',
  ACCEPT = 'ACCEPT',
}

export enum ConstantType {
  ZwatchSNSTextTemplateAlarmType = 'ZwatchSNSTextTemplateAlarmType',
  EndpointState = 'EndpointState',
  EndpointType = 'EndpointType',
  EndPonitType = 'EndPonitType',
  EmergencyLevel = 'EmergencyLevel',
  AlarmState = 'AlarmState',
  AlarmStatus = 'AlarmStatus',
  ZoneState = 'ZoneState',
  VolumeState = 'VolumeState',
  VolumeStatus = 'VolumeStatus',
  VolumeType = 'VolumeType',
  VolumeBackupTaskType = 'VolumeBackupTaskType',
  VmSchedulingRuleType = 'VmSchedulingRuleType',
  VmSchedulingExcuteState = 'VmSchedulingExcuteState',
  VmInstanceState = 'VmInstanceState',
  ImagePlatform = 'ImagePlatform',
  GuestToolsState = 'GuestToolsState',
  VmCdpTaskStatus = 'VmCdpTaskStatus',
  VmBackupTaskType = 'VmBackupTaskType',
  VmSchedulingState = 'VmSchedulingState',
  VmQemuState = 'VmQemuState',
  BackupJobState = 'BackupJobState',
  VipNetworkState = 'VipNetworkState',
  PciDeviceState = 'PciDeviceState',
  PciDeviceStatus = 'PciDeviceStatus',
  UKeyStatus = 'UKeyStatus',
  SensorType = 'SensorType',
  SnapshotType = 'SnapshotType',
  RevertState = 'RevertState',
  MemorySnapshot = 'MemorySnapshot',
  LunSource = 'LunSource',
  SecurityGroupRuleType = 'SecurityGroupRuleType',
  SecurityGroupRuleState = 'SecurityGroupRuleState',
  SecurityGroupRuleProtocolType = 'SecurityGroupRuleProtocolType',
  SecurityGroupState = 'SecurityGroupState',
  MultiPathHealthState = 'MultiPathHealthState',
  SchedulerTriggerState = 'SchedulerTriggerState',
  SchedulerJobGroupType = 'SchedulerJobGroupType',
  SchedulerJobGroupStatus = 'SchedulerJobGroupStatus',
  PrimaryStorageState = 'PrimaryStorageState',
  PrimaryStorageStatus = 'PrimaryStorageStatus',
  PrimaryStorageType = 'PrimaryStorageType',
  PreconfigurationTemplateState = 'PreconfigurationTemplateState',
  PciePassthroughState = 'PciePassthroughState',
  OperationLogState = 'OperationLogState',
  BackupResourceVmBackupType = 'BackupResourceVmBackupType',
  BackupResourceFullBackupType = 'BackupResourceFullBackupType',
  BackupDataIsRemoteSynced = 'BackupDataIsRemoteSynced',
  BackupDataIsLocalSynced = 'BackupDataIsLocalSynced',
  L2NetworkType = 'L2NetworkType',
  L2NetworkIsolated = 'L2NetworkIsolated',
  NkpBackupStatus = 'NkpBackupStatus',
  KmsConnectionStatus = 'KmsConnectionStatus',
  KmsTrustStatus = 'KmsTrustStatus',
  IscsiServerState = 'IscsiServerState',
  IPsecState = 'IPsecState',
  IPSecStatus = 'IPSecStatus',
  ImageMediaType = 'ImageMediaType',
  ImageFormat = 'ImageFormat',
  ImageState = 'ImageState',
  ImageStatus = 'ImageStatus',
  ImageUseFor = 'ImageUseFor',
  imageStatus = 'imageStatus',
  HostState = 'HostState',
  HostStatus = 'HostStatus',
  HardwareState = 'HardwareState',
  HostQemuState = 'HostQemuState',
  HostIPMIPowerStatus = 'HostIPMIPowerStatus',
  CpuMemHotAdd = 'CpuMemHotAdd',
  PciDeviceType = 'PciDeviceType',
  PciDeviceVirtStatus = 'PciDeviceVirtStatus',
  SNSApplicationPlatformState = 'SNSApplicationPlatformState',
  DiskUsage = 'DiskUsage',
  DiskReadyState = 'DiskReadyState',
  ClusterState = 'ClusterState',
  CephPrimaryStoragePoolType = 'CephPrimaryStoragePoolType',
  BaremetalPxeServerStatus = 'BaremetalPxeServerStatus',
  BaremetalInstanceState = 'BaremetalInstanceState',
  BaremetalInstanceStatus = 'BaremetalInstanceStatus',
  BaremetalChassisStatus = 'BaremetalChassisStatus',
  BaremetalChassisPowerStatus = 'BaremetalChassisPowerStatus',
  BackupStorageType = 'BackupStorageType',
  BackupStorageState = 'BackupStorageState',
  BackupStorageStatus = 'BackupStorageStatus',
  AlarmMessageConfirmState = 'AlarmMessageConfirmState',
  AccountInformationSubAccountSource = 'AccountInformationSubAccountSource',
  AccessKeyState = 'AccessKeyState',
  AccessControlRuleType = 'AccessControlRuleType',
}

export const useConstantMap = (intl: any) => {
  const constantMap = useMemo(() => {
    const _map = new Map<string, any>()
    _map.set('alarm', {
      i18nKey:'resourceAlert', name: intl.formatMessage({ id: 'resourceAlert', defaultMessage: 'Resource Alarm' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('combined', {
      i18nKey:'combinedAlarm', name: intl.formatMessage({ id: 'combinedAlarm', defaultMessage: 'Resource Alarm/Event Alarm' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('event', {
      i18nKey:'eventAlert', name: intl.formatMessage({ id: 'eventAlert', defaultMessage: 'Event Alarm' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('Email', {
      i18nKey:'email', name: intl.formatMessage({ id: 'email', defaultMessage: 'Email' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('DingTalk', {
      i18nKey:'dingTalk', name: intl.formatMessage({ id: 'dingTalk', defaultMessage: 'DingTalk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SYSTEM_HTTP', {
      i18nKey:'system', name: intl.formatMessage({ id: 'system', defaultMessage: 'System' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AliyunSms', {
      i18nKey:'sms', name: intl.formatMessage({ id: 'sms', defaultMessage: 'SMS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('MicrosoftTeams', {
      i18nKey:'microsoftTeams', name: intl.formatMessage({ id: 'microsoftTeams', defaultMessage: 'Microsoft Teams' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('HTTP', {
      i18nKey:'HTTP', name: intl.formatMessage({ id: 'HTTP', defaultMessage: 'HTTP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SNMP', {
      i18nKey:'snmp.trap', name: intl.formatMessage({ id: 'snmp.trap', defaultMessage: 'SNMP Trap Receiver' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Emergent', {
      i18nKey:'emergencyLevel.emergent', name: intl.formatMessage({ id: 'emergencyLevel.emergent', defaultMessage: 'Emergent' }),icon:"alert-triangle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('Important', {
      i18nKey:'emergencyLevel.important', name: intl.formatMessage({ id: 'emergencyLevel.important', defaultMessage: 'Major' }),icon:"alert-triangle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('Normal', {
      i18nKey:'emergencyLevel.normal', name: intl.formatMessage({ id: 'emergencyLevel.normal', defaultMessage: 'Info' }),icon:"alert-triangle-fill",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('OK', {
      i18nKey:'monitoring', name: intl.formatMessage({ id: 'monitoring', defaultMessage: 'Monitoring' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('Alarm', {
      i18nKey:'triggered', name: intl.formatMessage({ id: 'triggered', defaultMessage: 'Triggered' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('InsufficientData', {
      i18nKey:'insufficientData', name: intl.formatMessage({ id: 'insufficientData', defaultMessage: 'Insufficient' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('Creating', {
      i18nKey:'creating', name: intl.formatMessage({ id: 'creating', defaultMessage: 'Creating' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('Migrating', {
      i18nKey:'migrating', name: intl.formatMessage({ id: 'migrating', defaultMessage: 'Migrating' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('Ready', {
      i18nKey:'ready', name: intl.formatMessage({ id: 'ready', defaultMessage: 'Ready' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('NotInstantiated', {
      i18nKey:'notInstantiated', name: intl.formatMessage({ id: 'notInstantiated', defaultMessage: 'Uninstantiated' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('Deleted', {
      i18nKey:'deleted', name: intl.formatMessage({ id: 'deleted', defaultMessage: 'Deleted' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('Root', {
      i18nKey:'root', name: intl.formatMessage({ id: 'root', defaultMessage: 'Disk 1' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Data', {
      i18nKey:'data', name: intl.formatMessage({ id: 'data', defaultMessage: 'Data Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Memory', {
      i18nKey:'memory', name: intl.formatMessage({ id: 'memory', defaultMessage: 'Memory' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupJob', {
      i18nKey:'backupJob', name: intl.formatMessage({ id: 'backupJob', defaultMessage: 'Backup Job' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('OtherTasks', {
      i18nKey:'otherTasks', name: intl.formatMessage({ id: 'otherTasks', defaultMessage: 'Other' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AffinityVm', {
      i18nKey:'vmSchedulingRuleType.affinityVm', name: intl.formatMessage({ id: 'vmSchedulingRuleType.affinityVm', defaultMessage: 'VM Affinitive to Each Other' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AntiAffinityVm', {
      i18nKey:'vmSchedulingRuleType.antiAffinityVm', name: intl.formatMessage({ id: 'vmSchedulingRuleType.antiAffinityVm', defaultMessage: 'VM Exclusive from Each Other' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmAffinityHost', {
      i18nKey:'vmSchedulingRuleType.vmAffinityHost', name: intl.formatMessage({ id: 'vmSchedulingRuleType.vmAffinityHost', defaultMessage: 'VMs Affinitive to Hosts' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmAntiAffinityHost', {
      i18nKey:'vmSchedulingRuleType.vmAntiAffinityHost', name: intl.formatMessage({ id: 'vmSchedulingRuleType.vmAntiAffinityHost', defaultMessage: 'VMs Exclusive from Hosts' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Invalid', {
      i18nKey:'vmSchedulingExcuteState.invalid', name: intl.formatMessage({ id: 'vmSchedulingExcuteState.invalid', defaultMessage: 'Inactive' }),color: { color: 'disabled', number: 500 },prefix:"dot",
    })
    _map.set('Conflict', {
      i18nKey:'vmSchedulingExcuteState.conflict', name: intl.formatMessage({ id: 'vmSchedulingExcuteState.conflict', defaultMessage: 'Conflicted' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('Created', {
      i18nKey:'created', name: intl.formatMessage({ id: 'created', defaultMessage: 'Created' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Starting', {
      i18nKey:'power.booting', name: intl.formatMessage({ id: 'power.booting', defaultMessage: 'Powering on' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Running', {
      i18nKey:'running', name: intl.formatMessage({ id: 'running', defaultMessage: 'Running' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('Stopping', {
      i18nKey:'power.shutdown', name: intl.formatMessage({ id: 'power.shutdown', defaultMessage: 'Powering off' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Stopped', {
      i18nKey:'power.stop', name: intl.formatMessage({ id: 'power.stop', defaultMessage: 'Shut Down' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('Rebooting', {
      i18nKey:'rebooting', name: intl.formatMessage({ id: 'rebooting', defaultMessage: 'Rebooting' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Destroying', {
      i18nKey:'destroying', name: intl.formatMessage({ id: 'destroying', defaultMessage: 'Deleting' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Destroyed', {
      i18nKey:'destroyed', name: intl.formatMessage({ id: 'destroyed', defaultMessage: 'Deleted' }),icon:"trash-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('Expunging', {
      i18nKey:'expunging', name: intl.formatMessage({ id: 'expunging', defaultMessage: 'Expunging' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Pausing', {
      i18nKey:'pausing', name: intl.formatMessage({ id: 'pausing', defaultMessage: 'Pausing' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Paused', {
      i18nKey:'paused', name: intl.formatMessage({ id: 'paused', defaultMessage: 'Paused' }),icon:"pause-circle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('Resuming', {
      i18nKey:'resuming', name: intl.formatMessage({ id: 'resuming', defaultMessage: 'Resuming' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VolumeMigrating', {
      i18nKey:'volumeMigrating', name: intl.formatMessage({ id: 'volumeMigrating', defaultMessage: 'Disk migrating' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Error', {
      i18nKey:'error', name: intl.formatMessage({ id: 'error', defaultMessage: 'Error' }),icon:"question-mark-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('Unknown', {
      i18nKey:'unknown', name: intl.formatMessage({ id: 'unknown', defaultMessage: 'Unknown' }),icon:"question-mark-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('NoState', {
      i18nKey:'noState', name: intl.formatMessage({ id: 'noState', defaultMessage: 'Fail to Obtain' }),icon:"question-mark-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('Linux', {
      i18nKey:'linux', name: intl.formatMessage({ id: 'linux', defaultMessage: 'Linux' }),icon:"linux",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('Windows', {
      i18nKey:'windows', name: intl.formatMessage({ id: 'windows', defaultMessage: 'Windows' }),icon:"windows",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('WindowsVirtio', {
      i18nKey:'windows.virtio', name: intl.formatMessage({ id: 'windows.virtio', defaultMessage: 'WindowsVirtio' }),icon:"windows",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('Other', {
      i18nKey:'Other', name: intl.formatMessage({ id: 'Other', defaultMessage: 'Other' }),icon:"file",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('Paravirtualization', {
      i18nKey:'paravirtualization', name: intl.formatMessage({ id: 'paravirtualization', defaultMessage: 'Paravirtualization' }),icon:"paravirtualization",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('Uninstall', {
      i18nKey:'uninstall', name: intl.formatMessage({ id: 'uninstall', defaultMessage: 'Not installed' }),icon:"wrench-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('IsRunning', {
      i18nKey:'vmRunning', name: intl.formatMessage({ id: 'vmRunning', defaultMessage: 'Running' }),icon:"wrench-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('Unsupport', {
      i18nKey:'unsupport', name: intl.formatMessage({ id: 'unsupport', defaultMessage: 'Not supported' }),icon:"wrench-circle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('Crashed', {
      i18nKey:'crashed', name: intl.formatMessage({ id: 'crashed', defaultMessage: 'Crashed' }),icon:"alert-triangle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('VolumeRecovering', {
      i18nKey:'cdpVolumeRecovering', name: intl.formatMessage({ id: 'cdpVolumeRecovering', defaultMessage: 'Restoring Data' }),icon:"hourglass",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('Failed', {
      i18nKey:'interrupt', name: intl.formatMessage({ id: 'interrupt', defaultMessage: 'Interrupted' }),icon:"shutter-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('DataMerging', {
      i18nKey:'underProtection', name: intl.formatMessage({ id: 'underProtection', defaultMessage: 'Protected' }),icon:"shutter-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('null', {
      i18nKey:'unprotected', name: intl.formatMessage({ id: 'unprotected', defaultMessage: 'Unprotected' }),icon:"shutter-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('Installed', {
      i18nKey:'installed', name: intl.formatMessage({ id: 'installed', defaultMessage: 'Installed' }),icon:"wrench-circle-fill",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('BackupTask', {
      i18nKey:'backupJob', name: intl.formatMessage({ id: 'backupJob', defaultMessage: 'Backup Job' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('CdpTask', {
      i18nKey:'cdpTask', name: intl.formatMessage({ id: 'cdpTask', defaultMessage: 'CDP Task' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Matched', {
      i18nKey:'vmQemuState.matched', name: intl.formatMessage({ id: 'vmQemuState.matched', defaultMessage: 'Normal' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('Unmatched', {
      i18nKey:'vmQemuState.unmatched', name: intl.formatMessage({ id: 'vmQemuState.unmatched', defaultMessage: 'Need Update' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('Active', {
      i18nKey:'constant.Active', name: intl.formatMessage({ id: 'constant.Active', defaultMessage: 'Unattached' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('Attached', {
      i18nKey:'constant.Attached', name: intl.formatMessage({ id: 'constant.Attached', defaultMessage: 'Attached' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })

    _map.set('Fault', {
      i18nKey:'usbKey.fault', name: intl.formatMessage({ id: 'usbKey.fault', defaultMessage: 'Fault' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('Missing', {
      i18nKey:'usbKey.missing', name: intl.formatMessage({ id: 'usbKey.missing', defaultMessage: 'Missing' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('Abnormal', {
      i18nKey:'usbKey.abnormal', name: intl.formatMessage({ id: 'usbKey.abnormal', defaultMessage: 'Abnormal' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('Temperature', {
      i18nKey:'temperature', name: intl.formatMessage({ id: 'temperature', defaultMessage: 'Temperature' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Voltage', {
      i18nKey:'voltage', name: intl.formatMessage({ id: 'voltage', defaultMessage: 'Voltage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Current', {
      i18nKey:'electric.current', name: intl.formatMessage({ id: 'electric.current', defaultMessage: 'Current' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Fan', {
      i18nKey:'fan', name: intl.formatMessage({ id: 'fan', defaultMessage: 'Fan' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Single', {
      i18nKey:'singleVolume', name: intl.formatMessage({ id: 'singleVolume', defaultMessage: 'Single Snapshot' }),icon:"camera-fill",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Group', {
      i18nKey:'snapshotGroup', name: intl.formatMessage({ id: 'snapshotGroup', defaultMessage: 'Snapshot Group' }),icon:"cameras-fill",color: { color: 'pending', number: 500 },prefix:"icon",
    })
    _map.set('Available', {
      i18nKey:'recoverable', name: intl.formatMessage({ id: 'recoverable', defaultMessage: 'Recoverable' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('Unable', {
      i18nKey:'unrecoverable', name: intl.formatMessage({ id: 'unrecoverable', defaultMessage: 'Single snapshot restorable' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('Yes', {
      i18nKey:'memorySnapshot.yes', name: intl.formatMessage({ id: 'memorySnapshot.yes', defaultMessage: 'Yes' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('No', {
      i18nKey:'memorySnapshot.no', name: intl.formatMessage({ id: 'memorySnapshot.no', defaultMessage: 'No' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('fiberChannel', {
      i18nKey:'fc.storage', name: intl.formatMessage({ id: 'fc.storage', defaultMessage: 'FC Storage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('iSCSI', {
      i18nKey:'iscsi.server.storage', name: intl.formatMessage({ id: 'iscsi.server.storage', defaultMessage: 'iSCSI Storage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('NVMe', {
      i18nKey:'nvme.storage', name: intl.formatMessage({ id: 'nvme.storage', defaultMessage: 'NVMe Storage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Ingress', {
      i18nKey:'constant.Ingress', name: intl.formatMessage({ id: 'constant.Ingress', defaultMessage: 'Ingress' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Egress', {
      i18nKey:'constant.Egress', name: intl.formatMessage({ id: 'constant.Egress', defaultMessage: 'Egress' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('TCP', {
      i18nKey:'constant.TCP', name: intl.formatMessage({ id: 'constant.TCP', defaultMessage: 'TCP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('UDP', {
      i18nKey:'constant.UDP', name: intl.formatMessage({ id: 'constant.UDP', defaultMessage: 'UDP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ICMP', {
      i18nKey:'constant.ICMP', name: intl.formatMessage({ id: 'constant.ICMP', defaultMessage: 'ICMP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ALL', {
      i18nKey:'constant.ALL', name: intl.formatMessage({ id: 'constant.ALL', defaultMessage: 'ALL' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('running', {
      i18nKey:'normal', name: intl.formatMessage({ id: 'normal', defaultMessage: 'Normal' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('failed', {
      i18nKey:'abnormal', name: intl.formatMessage({ id: 'abnormal', defaultMessage: 'Abnormal' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('Completed', {
      i18nKey:'completed', name: intl.formatMessage({ id: 'completed', defaultMessage: 'Completed' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('rootVolumeBackup', {
      i18nKey:'vm', name: intl.formatMessage({ id: 'vm', defaultMessage: 'Virtual Machine' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('vmBackup', {
      i18nKey:'vm', name: intl.formatMessage({ id: 'vm', defaultMessage: 'Virtual Machine' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('volumeBackup', {
      i18nKey:'volume', name: intl.formatMessage({ id: 'volume', defaultMessage: 'Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackingUp', {
      i18nKey:'backupInProgress', name: intl.formatMessage({ id: 'backupInProgress', defaultMessage: 'Backing up' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('databaseBackup', {
      i18nKey:'platform.database', name: intl.formatMessage({ id: 'platform.database', defaultMessage: 'Platform Database' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Maintenance', {
      i18nKey:'maintenance', name: intl.formatMessage({ id: 'maintenance', defaultMessage: 'Maintenance Mode' }),icon:"wrench-circle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('Deleting', {
      i18nKey:'deleting', name: intl.formatMessage({ id: 'deleting', defaultMessage: 'Deleting' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('Connecting', {
      i18nKey:'connecting', name: intl.formatMessage({ id: 'connecting', defaultMessage: 'Connecting' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('Connected', {
      i18nKey:'connected', name: intl.formatMessage({ id: 'connected', defaultMessage: 'Connected' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('Disconnected', {
      i18nKey:'disconnected', name: intl.formatMessage({ id: 'disconnected', defaultMessage: '未连接' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('LocalStorage', {
      i18nKey:'virtualization.LocalStorage', name: intl.formatMessage({ id: 'virtualization.LocalStorage', defaultMessage: 'LocalStorage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VCenter', {
      i18nKey:'PrimaryStorage.vCenter', name: intl.formatMessage({ id: 'PrimaryStorage.vCenter', defaultMessage: 'vCenter' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('NFS', {
      i18nKey:'PrimaryStorage.NFS', name: intl.formatMessage({ id: 'PrimaryStorage.NFS', defaultMessage: 'NFS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Ceph', {
      i18nKey:'distributed.storage', name: intl.formatMessage({ id: 'distributed.storage', defaultMessage: 'Ceph' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SharedMountPoint', {
      i18nKey:'PrimaryStorage.SharedMountPoint', name: intl.formatMessage({ id: 'PrimaryStorage.SharedMountPoint', defaultMessage: 'SharedMountPoint' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SharedBlock', {
      i18nKey:'virtualization.SAN.Storage', name: intl.formatMessage({ id: 'virtualization.SAN.Storage', defaultMessage: 'SharedBlock' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('MiniStorage', {
      i18nKey:'PrimaryStorage.MiniStorage', name: intl.formatMessage({ id: 'PrimaryStorage.MiniStorage', defaultMessage: 'Mini Storage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AliyunEBS', {
      i18nKey:'PrimaryStorage.AliyunEBS', name: intl.formatMessage({ id: 'PrimaryStorage.AliyunEBS', defaultMessage: 'AliyunEBS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AliyunNAS', {
      i18nKey:'PrimaryStorage.AliyunNAS', name: intl.formatMessage({ id: 'PrimaryStorage.AliyunNAS', defaultMessage: 'AliyunNAS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BlockStorage', {
      i18nKey:'PrimaryStorage.BlockStorage', name: intl.formatMessage({ id: 'PrimaryStorage.BlockStorage', defaultMessage: 'Block' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Addon', {
      i18nKey:'Addon', name: intl.formatMessage({ id: 'Addon', defaultMessage: 'Addon' }),color: { color: 'neutral', number: 500 },contentType:"text"
    })
    _map.set('Success', {
      i18nKey:'success', name: intl.formatMessage({ id: 'success', defaultMessage: 'Succeeded' }),icon:"checkmark-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('Exception', {
      i18nKey:'exception', name: intl.formatMessage({ id: 'exception', defaultMessage: 'Abnormal' }),icon:"alert-triangle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('Canceled', {
      i18nKey:'canceled', name: intl.formatMessage({ id: 'canceled', defaultMessage: 'Canceled' }),icon:"close-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('Include', {
      i18nKey:'Include', name: intl.formatMessage({ id: 'Include', defaultMessage: 'Included' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('NotInclude', {
      i18nKey:'NotInclude', name: intl.formatMessage({ id: 'NotInclude', defaultMessage: 'Not included' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Full', {
      i18nKey:'Full', name: intl.formatMessage({ id: 'Full', defaultMessage: 'Full' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Incremental', {
      i18nKey:'Incremental', name: intl.formatMessage({ id: 'Incremental', defaultMessage: 'Incremental' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NoVlanNetwork', {
      i18nKey:'L2NoVlanNetwork', name: intl.formatMessage({ id: 'L2NoVlanNetwork', defaultMessage: 'L2NoVlanNetwork' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2VlanNetwork', {
      i18nKey:'L2VlanNetwork', name: intl.formatMessage({ id: 'L2VlanNetwork', defaultMessage: 'L2VlanNetwork' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VxlanNetwork', {
      i18nKey:'VxlanNetwork', name: intl.formatMessage({ id: 'VxlanNetwork', defaultMessage: 'VxlanNetwork' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('HardwareVxlanNetwork', {
      i18nKey:'HardwareVxlanNetwork', name: intl.formatMessage({ id: 'HardwareVxlanNetwork', defaultMessage: 'HardwareVxlanNetwork' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VxlanNetworkPool', {
      i18nKey:'VxlanNetworkPool', name: intl.formatMessage({ id: 'VxlanNetworkPool', defaultMessage: 'VxlanNetworkPool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('HardwareVxlanNetworkPool', {
      i18nKey:'HardwareVxlanNetworkPool', name: intl.formatMessage({ id: 'HardwareVxlanNetworkPool', defaultMessage: 'HardwareVxlanNetworkPool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('virtualSwitch', {
      i18nKey:'virtualSwitch', name: intl.formatMessage({ id: 'virtualSwitch', defaultMessage: 'virtualSwitch' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('portGroup', {
      i18nKey:'portGroup', name: intl.formatMessage({ id: 'portGroup', defaultMessage: 'portGroup' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('true', {
      i18nKey:'l2NetworkIsolated.open', name: intl.formatMessage({ id: 'l2NetworkIsolated.open', defaultMessage: 'Enable' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('false', {
      i18nKey:'l2NetworkIsolated.close', name: intl.formatMessage({ id: 'l2NetworkIsolated.close', defaultMessage: 'Disable' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('NkpBackedUp', {
      i18nKey:'nkp.backed.up', name: intl.formatMessage({ id: 'nkp.backed.up', defaultMessage: 'Backed Up' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('NkpNotBackedUp', {
      i18nKey:'nkp.not.backed.up', name: intl.formatMessage({ id: 'nkp.not.backed.up', defaultMessage: 'Not Backed Up' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('KmsConnected', {
      i18nKey:'kms.connected', name: intl.formatMessage({ id: 'kms.connected', defaultMessage: 'Connected' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('KmsNotConnected', {
      i18nKey:'kms.not.connected', name: intl.formatMessage({ id: 'kms.not.connected', defaultMessage: 'Disconnected' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('KmsTrusted', {
      i18nKey:'kms.trusted', name: intl.formatMessage({ id: 'kms.trusted', defaultMessage: 'Trusted' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('KmsNotTrusted', {
      i18nKey:'kms.not.trusted', name: intl.formatMessage({ id: 'kms.not.trusted', defaultMessage: 'Not trusted' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('KmsNotTrustedByKms', {
      i18nKey:'kms.not.trusted.by.kms', name: intl.formatMessage({ id: 'kms.not.trusted.by.kms', defaultMessage: 'Not Trusted by KMS' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('KmsNotTrustedByMn', {
      i18nKey:'kms.not.trusted.by.mn', name: intl.formatMessage({ id: 'kms.not.trusted.by.mn', defaultMessage: 'KMS Untrusted' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('RootVolumeTemplate', {
      i18nKey:'system.image', name: intl.formatMessage({ id: 'system.image', defaultMessage: 'System Image' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('DataVolumeTemplate', {
      i18nKey:'volume.image', name: intl.formatMessage({ id: 'volume.image', defaultMessage: 'Disk Image' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ISO', {
      i18nKey:'iso', name: intl.formatMessage({ id: 'iso', defaultMessage: 'ISO' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('qcow2', {
      i18nKey:'qcow2', name: intl.formatMessage({ id: 'qcow2', defaultMessage: 'qcow2' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('iso', {
      i18nKey:'iso', name: intl.formatMessage({ id: 'iso', defaultMessage: 'iso' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('raw', {
      i18nKey:'raw', name: intl.formatMessage({ id: 'raw', defaultMessage: 'raw' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('vmtx', {
      i18nKey:'vmtx', name: intl.formatMessage({ id: 'vmtx', defaultMessage: 'vmtx' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Downloading', {
      i18nKey:'downloading', name: intl.formatMessage({ id: 'downloading', defaultMessage: 'Downloading' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('SLB', {
      i18nKey:'slb', name: intl.formatMessage({ id: 'slb', defaultMessage: 'Dedicated-Performance LB' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('vrouter', {
      i18nKey:'vpc.vRouter', name: intl.formatMessage({ id: 'vpc.vRouter', defaultMessage: 'VPC vRouter' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Uploading', {
      i18nKey:'uploading', name: intl.formatMessage({ id: 'uploading', defaultMessage: 'Uploading' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('downloadingOrUploading', {
      i18nKey:'downloading.uploading', name: intl.formatMessage({ id: 'downloading.uploading', defaultMessage: 'Downloading/Uploading' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PreMaintenance', {
      i18nKey:'pre.maintenance.mode', name: intl.formatMessage({ id: 'pre.maintenance.mode', defaultMessage: 'Pre Maintenance Mode' }),icon:"wrench-circle-fill",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('NoElectric', {
      i18nKey:'no.electric', name: intl.formatMessage({ id: 'no.electric', defaultMessage: 'Not Powered' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('POWER_ON', {
      i18nKey:'power.on', name: intl.formatMessage({ id: 'power.on', defaultMessage: 'Power On' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('POWER_OFF', {
      i18nKey:'power.off', name: intl.formatMessage({ id: 'power.off', defaultMessage: 'Power Off' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('POWER_BOOTING', {
      i18nKey:'power.booting', name: intl.formatMessage({ id: 'power.booting', defaultMessage: 'Powering on' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('POWER_SHUTDOWN', {
      i18nKey:'power.shutdown', name: intl.formatMessage({ id: 'power.shutdown', defaultMessage: 'Powering off' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('POWER_UNKNOWN', {
      i18nKey:'unknown', name: intl.formatMessage({ id: 'unknown', defaultMessage: 'Unknown' }),color: { color: 'disabled', number: 500 },prefix:"dot",
    })
    _map.set('UN_CONFIGURED', {
      i18nKey:'ipmi.not.managed', name: intl.formatMessage({ id: 'ipmi.not.managed', defaultMessage: 'IPMI Unmanaged' }),color: { color: 'disabled', number: 500 },prefix:"dot",
    })
    _map.set('supported', {
      i18nKey:'supported', name: intl.formatMessage({ id: 'supported', defaultMessage: 'Supported' }),icon:"checkmark-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('notSupport', {
      i18nKey:'not.support', name: intl.formatMessage({ id: 'not.support', defaultMessage: 'Unsupported' }),icon:"close-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('GPU_Video_Controller', {
      i18nKey:'constant.GPU_Video_Controller', name: intl.formatMessage({ id: 'constant.GPU_Video_Controller', defaultMessage: 'GPU Graphics Controller' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('GPU_Audio_Controller', {
      i18nKey:'constant.GPU_Audio_Controller', name: intl.formatMessage({ id: 'constant.GPU_Audio_Controller', defaultMessage: 'GPU Sound Card Controller' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Ethernet_Controller', {
      i18nKey:'constant.Ethernet_Controller', name: intl.formatMessage({ id: 'constant.Ethernet_Controller', defaultMessage: 'NIC' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('GPU_3D_Controller', {
      i18nKey:'constant.GPU_3D_Controller', name: intl.formatMessage({ id: 'constant.GPU_3D_Controller', defaultMessage: 'GPU 3D Controller' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Moxa_Device', {
      i18nKey:'constant.Moxa_Device', name: intl.formatMessage({ id: 'constant.Moxa_Device', defaultMessage: 'Moxa Card' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Generic', {
      i18nKey:'constant.Generic', name: intl.formatMessage({ id: 'constant.Generic', defaultMessage: 'Generic Device' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('UNVIRTUALIZABLE', {
      i18nKey:'constant.UNVIRTUALIZABLE', name: intl.formatMessage({ id: 'constant.UNVIRTUALIZABLE', defaultMessage: 'Not virtualizable' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SRIOV_VIRTUALIZABLE', {
      i18nKey:'constant.SRIOV_VIRTUALIZABLE', name: intl.formatMessage({ id: 'constant.SRIOV_VIRTUALIZABLE', defaultMessage: 'Supports SR-IOV virtualization' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VFIO_MDEV_VIRTUALIZABLE', {
      i18nKey:'constant.VFIO_MDEV_VIRTUALIZABLE', name: intl.formatMessage({ id: 'constant.VFIO_MDEV_VIRTUALIZABLE', defaultMessage: 'Supports VFIO MDEV virtualization' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SRIOV_VIRTUALIZED', {
      i18nKey:'constant.SRIOV_VIRTUALIZED', name: intl.formatMessage({ id: 'constant.SRIOV_VIRTUALIZED', defaultMessage: 'SR-IOV virtualized' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VFIO_MDEV_VIRTUALIZED', {
      i18nKey:'constant.VFIO_MDEV_VIRTUALIZED', name: intl.formatMessage({ id: 'constant.VFIO_MDEV_VIRTUALIZED', defaultMessage: 'VFIO_MDEV virtualized' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SRIOV_VIRTUAL', {
      i18nKey:'constant.SRIOV_VIRTUAL', name: intl.formatMessage({ id: 'constant.SRIOV_VIRTUAL', defaultMessage: 'SR-IOV VF Device' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('UNKNOWN', {
      i18nKey:'constant.UNKNOWN', name: intl.formatMessage({ id: 'constant.UNKNOWN', defaultMessage: 'Unknown' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('System', {
      i18nKey:'constant.System', name: intl.formatMessage({ id: 'constant.System', defaultMessage: 'System' }),color: { color: 'pending', number: 500 },prefix:"dot",
    })
    _map.set('SystemDisk', {
      i18nKey:'system.disk', name: intl.formatMessage({ id: 'system.disk', defaultMessage: 'System Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('CacheDisk', {
      i18nKey:'cache.disk', name: intl.formatMessage({ id: 'cache.disk', defaultMessage: 'Cache Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('DataDisk', {
      i18nKey:'data.disk', name: intl.formatMessage({ id: 'data.disk', defaultMessage: 'Data Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Rebuilding', {
      i18nKey:'rebuilding', name: intl.formatMessage({ id: 'rebuilding', defaultMessage: 'Rebuilding' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('Offline', {
      i18nKey:'offline', name: intl.formatMessage({ id: 'offline', defaultMessage: 'Offline' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('ImageCache', {
      i18nKey:'cephPrimaryStoragePoolType.imageCache', name: intl.formatMessage({ id: 'cephPrimaryStoragePoolType.imageCache', defaultMessage: 'Image Cache Pool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupStorage', {
      i18nKey:'cephPrimaryStoragePoolType.backupStorage', name: intl.formatMessage({ id: 'cephPrimaryStoragePoolType.backupStorage', defaultMessage: 'Image Storage Pool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })

    _map.set('Unprovisioned', {
      i18nKey:'unprovisioned', name: intl.formatMessage({ id: 'unprovisioned', defaultMessage: 'Unprovisioned' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('Provisioning', {
      i18nKey:'provisioning', name: intl.formatMessage({ id: 'provisioning', defaultMessage: 'Provisioning' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('Provisioned', {
      i18nKey:'provisioned', name: intl.formatMessage({ id: 'provisioned', defaultMessage: 'Deployed' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('HWInfoUnknown', {
      i18nKey:'hardware.info.unknown', name: intl.formatMessage({ id: 'hardware.info.unknown', defaultMessage: 'Unknown hardware info' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('PxeBooting', {
      i18nKey:'pxe.booting', name: intl.formatMessage({ id: 'pxe.booting', defaultMessage: 'PXE booting' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('PxeBootFailed', {
      i18nKey:'pxe.boot.failed', name: intl.formatMessage({ id: 'pxe.boot.failed', defaultMessage: 'PXE boot failed' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('Allocated', {
      i18nKey:'allocated', name: intl.formatMessage({ id: 'allocated', defaultMessage: 'Allocated' }),color: { color: 'pending', number: 500 },prefix:"dot",
    })
    _map.set('PowerOn', {
      i18nKey:'power.on', name: intl.formatMessage({ id: 'power.on', defaultMessage: 'Power On' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('PowerOff', {
      i18nKey:'power.off', name: intl.formatMessage({ id: 'power.off', defaultMessage: 'Power Off' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('ImageStoreBackupStorage', {
      i18nKey:'BackupStorage.ImageStore', name: intl.formatMessage({ id: 'BackupStorage.ImageStore', defaultMessage: 'ImageStore' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SftpBackupStorage', {
      i18nKey:'Sftp', name: intl.formatMessage({ id: 'Sftp', defaultMessage: 'Sftp' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('Read', {
      i18nKey:'alarm.message.comfirmed', name: intl.formatMessage({ id: 'alarm.message.comfirmed', defaultMessage: 'Yes' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('Unread', {
      i18nKey:'alarm.message.not.confirmed', name: intl.formatMessage({ id: 'alarm.message.not.confirmed', defaultMessage: 'No' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('Local', {
      i18nKey:'local', name: intl.formatMessage({ id: 'local', defaultMessage: '本地' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('OpenLdap', {
      i18nKey:'ldap', name: intl.formatMessage({ id: 'ldap', defaultMessage: 'LDAP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('WindowsAD', {
      i18nKey:'ad', name: intl.formatMessage({ id: 'ad', defaultMessage: 'AD' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('CAS', {
      i18nKey:'cas', name: intl.formatMessage({ id: 'cas', defaultMessage: 'CAS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('OAuth2', {
      i18nKey:'oauth2', name: intl.formatMessage({ id: 'oauth2', defaultMessage: 'OAuth2' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('REJECT', {
      i18nKey:'access.control.rule.type.reject', name: intl.formatMessage({ id: 'access.control.rule.type.reject', defaultMessage: 'BlockList' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ACCEPT', {
      i18nKey:'access.control.rule.type.accept', name: intl.formatMessage({ id: 'access.control.rule.type.accept', defaultMessage: 'Allowlist' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    return _map
  }, [intl])

  const constantGroupMap = useMemo(() => {
    const _map = new Map<string, any>()
    _map.set('ZwatchSNSTextTemplateAlarmType-alarm', {
      i18nKey:'resourceAlert', name: intl.formatMessage({ id: 'resourceAlert', defaultMessage: 'Resource Alarm' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ZwatchSNSTextTemplateAlarmType-combined', {
      i18nKey:'combinedAlarm', name: intl.formatMessage({ id: 'combinedAlarm', defaultMessage: 'Resource Alarm/Event Alarm' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ZwatchSNSTextTemplateAlarmType-event', {
      i18nKey:'eventAlert', name: intl.formatMessage({ id: 'eventAlert', defaultMessage: 'Event Alarm' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('EndpointState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('EndpointState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('EndpointType-Email', {
      i18nKey:'email', name: intl.formatMessage({ id: 'email', defaultMessage: 'Email' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('EndpointType-DingTalk', {
      i18nKey:'dingTalk', name: intl.formatMessage({ id: 'dingTalk', defaultMessage: 'DingTalk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('EndpointType-SYSTEM_HTTP', {
      i18nKey:'system', name: intl.formatMessage({ id: 'system', defaultMessage: 'System' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('EndpointType-AliyunSms', {
      i18nKey:'sms', name: intl.formatMessage({ id: 'sms', defaultMessage: 'SMS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('EndpointType-MicrosoftTeams', {
      i18nKey:'microsoftTeams', name: intl.formatMessage({ id: 'microsoftTeams', defaultMessage: 'Microsoft Teams' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('EndpointType-HTTP', {
      i18nKey:'HTTP', name: intl.formatMessage({ id: 'HTTP', defaultMessage: 'HTTP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('EndPonitType-SNMP', {
      i18nKey:'snmp.trap', name: intl.formatMessage({ id: 'snmp.trap', defaultMessage: 'SNMP Trap Receiver' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('EmergencyLevel-Emergent', {
      i18nKey:'emergencyLevel.emergent', name: intl.formatMessage({ id: 'emergencyLevel.emergent', defaultMessage: 'Emergent' }),icon:"alert-triangle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('EmergencyLevel-Important', {
      i18nKey:'emergencyLevel.important', name: intl.formatMessage({ id: 'emergencyLevel.important', defaultMessage: 'Major' }),icon:"alert-triangle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('EmergencyLevel-Normal', {
      i18nKey:'emergencyLevel.normal', name: intl.formatMessage({ id: 'emergencyLevel.normal', defaultMessage: 'Info' }),icon:"alert-triangle-fill",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('AlarmState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('AlarmState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('AlarmStatus-OK', {
      i18nKey:'monitoring', name: intl.formatMessage({ id: 'monitoring', defaultMessage: 'Monitoring' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('AlarmStatus-Alarm', {
      i18nKey:'triggered', name: intl.formatMessage({ id: 'triggered', defaultMessage: 'Triggered' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('AlarmStatus-InsufficientData', {
      i18nKey:'insufficientData', name: intl.formatMessage({ id: 'insufficientData', defaultMessage: 'Insufficient' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('ZoneState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('ZoneState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })

    _map.set('VolumeState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('VolumeState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('VolumeStatus-Creating', {
      i18nKey:'creating', name: intl.formatMessage({ id: 'creating', defaultMessage: 'Creating' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('VolumeStatus-Migrating', {
      i18nKey:'migrating', name: intl.formatMessage({ id: 'migrating', defaultMessage: 'Migrating' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('VolumeStatus-Ready', {
      i18nKey:'ready', name: intl.formatMessage({ id: 'ready', defaultMessage: 'Ready' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('VolumeStatus-NotInstantiated', {
      i18nKey:'notInstantiated', name: intl.formatMessage({ id: 'notInstantiated', defaultMessage: 'Uninstantiated' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('VolumeStatus-Deleted', {
      i18nKey:'deleted', name: intl.formatMessage({ id: 'deleted', defaultMessage: 'Deleted' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('VolumeType-Root', {
      i18nKey:'root', name: intl.formatMessage({ id: 'root', defaultMessage: 'Disk 1' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VolumeType-Data', {
      i18nKey:'data', name: intl.formatMessage({ id: 'data', defaultMessage: 'Data Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VolumeType-Memory', {
      i18nKey:'memory', name: intl.formatMessage({ id: 'memory', defaultMessage: 'Memory' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VolumeBackupTaskType-BackupJob', {
      i18nKey:'backupJob', name: intl.formatMessage({ id: 'backupJob', defaultMessage: 'Backup Job' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VolumeBackupTaskType-OtherTasks', {
      i18nKey:'otherTasks', name: intl.formatMessage({ id: 'otherTasks', defaultMessage: 'Other' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmSchedulingRuleType-AffinityVm', {
      i18nKey:'vmSchedulingRuleType.affinityVm', name: intl.formatMessage({ id: 'vmSchedulingRuleType.affinityVm', defaultMessage: 'VM Affinitive to Each Other' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmSchedulingRuleType-AntiAffinityVm', {
      i18nKey:'vmSchedulingRuleType.antiAffinityVm', name: intl.formatMessage({ id: 'vmSchedulingRuleType.antiAffinityVm', defaultMessage: 'VM Exclusive from Each Other' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmSchedulingRuleType-VmAffinityHost', {
      i18nKey:'vmSchedulingRuleType.vmAffinityHost', name: intl.formatMessage({ id: 'vmSchedulingRuleType.vmAffinityHost', defaultMessage: 'VMs Affinitive to Hosts' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmSchedulingRuleType-VmAntiAffinityHost', {
      i18nKey:'vmSchedulingRuleType.vmAntiAffinityHost', name: intl.formatMessage({ id: 'vmSchedulingRuleType.vmAntiAffinityHost', defaultMessage: 'VMs Exclusive from Hosts' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmSchedulingExcuteState-Normal', {
      i18nKey:'vmSchedulingExcuteState.normal', name: intl.formatMessage({ id: 'vmSchedulingExcuteState.normal', defaultMessage: 'Normal' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('VmSchedulingExcuteState-Invalid', {
      i18nKey:'vmSchedulingExcuteState.invalid', name: intl.formatMessage({ id: 'vmSchedulingExcuteState.invalid', defaultMessage: 'Inactive' }),color: { color: 'disabled', number: 500 },prefix:"dot",
    })
    _map.set('VmSchedulingExcuteState-Conflict', {
      i18nKey:'vmSchedulingExcuteState.conflict', name: intl.formatMessage({ id: 'vmSchedulingExcuteState.conflict', defaultMessage: 'Conflicted' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('VmInstanceState-Created', {
      i18nKey:'created', name: intl.formatMessage({ id: 'created', defaultMessage: 'Created' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Starting', {
      i18nKey:'power.booting', name: intl.formatMessage({ id: 'power.booting', defaultMessage: 'Powering on' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Running', {
      i18nKey:'running', name: intl.formatMessage({ id: 'running', defaultMessage: 'Running' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Stopping', {
      i18nKey:'power.shutdown', name: intl.formatMessage({ id: 'power.shutdown', defaultMessage: 'Powering off' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Stopped', {
      i18nKey:'power.stop', name: intl.formatMessage({ id: 'power.stop', defaultMessage: 'Shut Down' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Rebooting', {
      i18nKey:'rebooting', name: intl.formatMessage({ id: 'rebooting', defaultMessage: 'Rebooting' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Destroying', {
      i18nKey:'destroying', name: intl.formatMessage({ id: 'destroying', defaultMessage: 'Deleting' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Destroyed', {
      i18nKey:'destroyed', name: intl.formatMessage({ id: 'destroyed', defaultMessage: 'Deleted' }),icon:"trash-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Migrating', {
      i18nKey:'migrating', name: intl.formatMessage({ id: 'migrating', defaultMessage: 'Migrating' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Expunging', {
      i18nKey:'expunging', name: intl.formatMessage({ id: 'expunging', defaultMessage: 'Expunging' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Pausing', {
      i18nKey:'pausing', name: intl.formatMessage({ id: 'pausing', defaultMessage: 'Pausing' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Paused', {
      i18nKey:'paused', name: intl.formatMessage({ id: 'paused', defaultMessage: 'Paused' }),icon:"pause-circle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Resuming', {
      i18nKey:'resuming', name: intl.formatMessage({ id: 'resuming', defaultMessage: 'Resuming' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-VolumeMigrating', {
      i18nKey:'volumeMigrating', name: intl.formatMessage({ id: 'volumeMigrating', defaultMessage: 'Disk migrating' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Error', {
      i18nKey:'error', name: intl.formatMessage({ id: 'error', defaultMessage: 'Error' }),icon:"question-mark-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Unknown', {
      i18nKey:'unknown', name: intl.formatMessage({ id: 'unknown', defaultMessage: 'Unknown' }),icon:"question-mark-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-NoState', {
      i18nKey:'noState', name: intl.formatMessage({ id: 'noState', defaultMessage: 'Fail to Obtain' }),icon:"question-mark-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-Crashed', {
      i18nKey:'crashed', name: intl.formatMessage({ id: 'crashed', defaultMessage: 'Crashed' }),icon:"alert-triangle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('VmInstanceState-VolumeRecovering', {
      i18nKey:'cdpVolumeRecovering', name: intl.formatMessage({ id: 'cdpVolumeRecovering', defaultMessage: 'Restoring Data' }),icon:"hourglass",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('ImagePlatform-Linux', {
      i18nKey:'linux', name: intl.formatMessage({ id: 'linux', defaultMessage: 'Linux' }),icon:"linux",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('ImagePlatform-Windows', {
      i18nKey:'windows', name: intl.formatMessage({ id: 'windows', defaultMessage: 'Windows' }),icon:"windows",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('ImagePlatform-WindowsVirtio', {
      i18nKey:'windows.virtio', name: intl.formatMessage({ id: 'windows.virtio', defaultMessage: 'WindowsVirtio' }),icon:"windows",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('ImagePlatform-Other', {
      i18nKey:'Other', name: intl.formatMessage({ id: 'Other', defaultMessage: 'Other' }),icon:"file",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('ImagePlatform-Paravirtualization', {
      i18nKey:'paravirtualization', name: intl.formatMessage({ id: 'paravirtualization', defaultMessage: 'Paravirtualization' }),icon:"paravirtualization",color: { color: 'neutral', number: 600 },prefix:"icon",
    })
    _map.set('GuestToolsState-Uninstall', {
      i18nKey:'uninstall', name: intl.formatMessage({ id: 'uninstall', defaultMessage: 'Not installed' }),icon:"wrench-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('GuestToolsState-IsRunning', {
      i18nKey:'vmRunning', name: intl.formatMessage({ id: 'vmRunning', defaultMessage: 'Running' }),icon:"wrench-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('GuestToolsState-Unsupport', {
      i18nKey:'unsupport', name: intl.formatMessage({ id: 'unsupport', defaultMessage: 'Not supported' }),icon:"wrench-circle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('GuestToolsState-Stopped', {
      i18nKey:'stopped', name: intl.formatMessage({ id: 'stopped', defaultMessage: 'Stopped' }),icon:"wrench-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('GuestToolsState-Installed', {
      i18nKey:'installed', name: intl.formatMessage({ id: 'installed', defaultMessage: 'Installed' }),icon:"wrench-circle-fill",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmCdpTaskStatus-Starting', {
      i18nKey:'starting', name: intl.formatMessage({ id: 'starting', defaultMessage: 'Starting' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('VmCdpTaskStatus-Created', {
      i18nKey:'interrupt', name: intl.formatMessage({ id: 'interrupt', defaultMessage: 'Interrupted' }),icon:"shutter-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('VmCdpTaskStatus-Running', {
      i18nKey:'underProtection', name: intl.formatMessage({ id: 'underProtection', defaultMessage: 'Protected' }),icon:"shutter-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('VmCdpTaskStatus-Stopped', {
      i18nKey:'interrupt', name: intl.formatMessage({ id: 'interrupt', defaultMessage: 'Interrupted' }),icon:"shutter-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('VmCdpTaskStatus-Unknown', {
      i18nKey:'interrupt', name: intl.formatMessage({ id: 'interrupt', defaultMessage: 'Interrupted' }),icon:"shutter-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('VmCdpTaskStatus-Failed', {
      i18nKey:'interrupt', name: intl.formatMessage({ id: 'interrupt', defaultMessage: 'Interrupted' }),icon:"shutter-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('VmCdpTaskStatus-DataMerging', {
      i18nKey:'underProtection', name: intl.formatMessage({ id: 'underProtection', defaultMessage: 'Protected' }),icon:"shutter-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('VmCdpTaskStatus-null', {
      i18nKey:'unprotected', name: intl.formatMessage({ id: 'unprotected', defaultMessage: 'Unprotected' }),icon:"shutter-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('VmBackupTaskType-BackupTask', {
      i18nKey:'backupJob', name: intl.formatMessage({ id: 'backupJob', defaultMessage: 'Backup Job' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmBackupTaskType-CdpTask', {
      i18nKey:'cdpTask', name: intl.formatMessage({ id: 'cdpTask', defaultMessage: 'CDP Task' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VmSchedulingState-Normal', {
      i18nKey:'vmSchedulingState.noraml', name: intl.formatMessage({ id: 'vmSchedulingState.noraml', defaultMessage: 'Normal' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('VmSchedulingState-Invalid', {
      i18nKey:'vmSchedulingState.invalid', name: intl.formatMessage({ id: 'vmSchedulingState.invalid', defaultMessage: 'Inactive' }),color: { color: 'disabled', number: 500 },prefix:"dot",
    })
    _map.set('VmSchedulingState-Conflict', {
      i18nKey:'vmSchedulingState.conflict', name: intl.formatMessage({ id: 'vmSchedulingState.conflict', defaultMessage: 'Conflicted' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('VmQemuState-Matched', {
      i18nKey:'vmQemuState.matched', name: intl.formatMessage({ id: 'vmQemuState.matched', defaultMessage: 'Normal' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('VmQemuState-Unmatched', {
      i18nKey:'vmQemuState.unmatched', name: intl.formatMessage({ id: 'vmQemuState.unmatched', defaultMessage: 'Need Update' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('VmQemuState-Unknown', {
      i18nKey:'vmQemuState.unknown', name: intl.formatMessage({ id: 'vmQemuState.unknown', defaultMessage: 'Not Obtained' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('BackupJobState-Enabled', {
      i18nKey:'virtualization.enable.zsv', name: intl.formatMessage({ id: 'virtualization.enable.zsv', defaultMessage: 'Enable' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('BackupJobState-Disabled', {
      i18nKey:'virtualization.disable.zsv', name: intl.formatMessage({ id: 'virtualization.disable.zsv', defaultMessage: 'Disable' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })

    _map.set('VipNetworkState-Enabled', {
      i18nKey:'constant.Enabled', name: intl.formatMessage({ id: 'constant.Enabled', defaultMessage: 'Enabled' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('VipNetworkState-Running', {
      i18nKey:'constant.Running', name: intl.formatMessage({ id: 'constant.Running', defaultMessage: 'Preparing' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })

    _map.set('PciDeviceState-Enabled', {
      i18nKey:'constant.Enabled', name: intl.formatMessage({ id: 'constant.Enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('PciDeviceState-Disabled', {
      i18nKey:'constant.Disabled', name: intl.formatMessage({ id: 'constant.Disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('PciDeviceStatus-Active', {
      i18nKey:'constant.Active', name: intl.formatMessage({ id: 'constant.Active', defaultMessage: 'Unattached' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('PciDeviceStatus-Attached', {
      i18nKey:'constant.Attached', name: intl.formatMessage({ id: 'constant.Attached', defaultMessage: 'Attached' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('PciDeviceStatus-System', {
      i18nKey:'constant.System', name: intl.formatMessage({ id: 'constant.System', defaultMessage: 'System' }),color: { color: 'pending', number: 500 },prefix:"dot",
    })

    _map.set('UKeyStatus-Ready', {
      i18nKey:'usbKey.ready', name: intl.formatMessage({ id: 'usbKey.ready', defaultMessage: 'Ready' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('UKeyStatus-Fault', {
      i18nKey:'usbKey.fault', name: intl.formatMessage({ id: 'usbKey.fault', defaultMessage: 'Fault' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('UKeyStatus-Missing', {
      i18nKey:'usbKey.missing', name: intl.formatMessage({ id: 'usbKey.missing', defaultMessage: 'Missing' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('UKeyStatus-Abnormal', {
      i18nKey:'usbKey.abnormal', name: intl.formatMessage({ id: 'usbKey.abnormal', defaultMessage: 'Abnormal' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('SensorType-Temperature', {
      i18nKey:'temperature', name: intl.formatMessage({ id: 'temperature', defaultMessage: 'Temperature' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SensorType-Voltage', {
      i18nKey:'voltage', name: intl.formatMessage({ id: 'voltage', defaultMessage: 'Voltage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SensorType-Current', {
      i18nKey:'electric.current', name: intl.formatMessage({ id: 'electric.current', defaultMessage: 'Current' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SensorType-Fan', {
      i18nKey:'fan', name: intl.formatMessage({ id: 'fan', defaultMessage: 'Fan' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SnapshotType-Single', {
      i18nKey:'singleVolume', name: intl.formatMessage({ id: 'singleVolume', defaultMessage: 'Single Snapshot' }),icon:"camera-fill",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('SnapshotType-Group', {
      i18nKey:'snapshotGroup', name: intl.formatMessage({ id: 'snapshotGroup', defaultMessage: 'Snapshot Group' }),icon:"cameras-fill",color: { color: 'pending', number: 500 },prefix:"icon",
    })
    _map.set('RevertState-Available', {
      i18nKey:'recoverable', name: intl.formatMessage({ id: 'recoverable', defaultMessage: 'Recoverable' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('RevertState-Unable', {
      i18nKey:'unrecoverable', name: intl.formatMessage({ id: 'unrecoverable', defaultMessage: 'Single snapshot restorable' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('MemorySnapshot-Yes', {
      i18nKey:'memorySnapshot.yes', name: intl.formatMessage({ id: 'memorySnapshot.yes', defaultMessage: 'Yes' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('MemorySnapshot-No', {
      i18nKey:'memorySnapshot.no', name: intl.formatMessage({ id: 'memorySnapshot.no', defaultMessage: 'No' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('LunSource-fiberChannel', {
      i18nKey:'fc.storage', name: intl.formatMessage({ id: 'fc.storage', defaultMessage: 'FC Storage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('LunSource-iSCSI', {
      i18nKey:'iscsi.server.storage', name: intl.formatMessage({ id: 'iscsi.server.storage', defaultMessage: 'iSCSI Storage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('LunSource-NVMe', {
      i18nKey:'nvme.storage', name: intl.formatMessage({ id: 'nvme.storage', defaultMessage: 'NVMe Storage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })

    _map.set('SecurityGroupRuleType-Ingress', {
      i18nKey:'constant.Ingress', name: intl.formatMessage({ id: 'constant.Ingress', defaultMessage: 'Ingress' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SecurityGroupRuleType-Egress', {
      i18nKey:'constant.Egress', name: intl.formatMessage({ id: 'constant.Egress', defaultMessage: 'Egress' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SecurityGroupRuleState-Enabled', {
      i18nKey:'constant.Enabled', name: intl.formatMessage({ id: 'constant.Enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('SecurityGroupRuleState-Disabled', {
      i18nKey:'constant.Disabled', name: intl.formatMessage({ id: 'constant.Disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('SecurityGroupRuleProtocolType-TCP', {
      i18nKey:'constant.TCP', name: intl.formatMessage({ id: 'constant.TCP', defaultMessage: 'TCP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SecurityGroupRuleProtocolType-UDP', {
      i18nKey:'constant.UDP', name: intl.formatMessage({ id: 'constant.UDP', defaultMessage: 'UDP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SecurityGroupRuleProtocolType-ICMP', {
      i18nKey:'constant.ICMP', name: intl.formatMessage({ id: 'constant.ICMP', defaultMessage: 'ICMP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SecurityGroupRuleProtocolType-ALL', {
      i18nKey:'constant.ALL', name: intl.formatMessage({ id: 'constant.ALL', defaultMessage: 'ALL' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SecurityGroupState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('SecurityGroupState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('MultiPathHealthState-running', {
      i18nKey:'normal', name: intl.formatMessage({ id: 'normal', defaultMessage: 'Normal' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('MultiPathHealthState-failed', {
      i18nKey:'abnormal', name: intl.formatMessage({ id: 'abnormal', defaultMessage: 'Abnormal' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('SchedulerTriggerState-Running', {
      i18nKey:'running', name: intl.formatMessage({ id: 'running', defaultMessage: 'Running' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SchedulerTriggerState-Completed', {
      i18nKey:'completed', name: intl.formatMessage({ id: 'completed', defaultMessage: 'Completed' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SchedulerJobGroupType-rootVolumeBackup', {
      i18nKey:'vm', name: intl.formatMessage({ id: 'vm', defaultMessage: 'Virtual Machine' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SchedulerJobGroupType-vmBackup', {
      i18nKey:'vm', name: intl.formatMessage({ id: 'vm', defaultMessage: 'Virtual Machine' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SchedulerJobGroupType-volumeBackup', {
      i18nKey:'volume', name: intl.formatMessage({ id: 'volume', defaultMessage: 'Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SchedulerJobGroupType-databaseBackup', {
      i18nKey:'platform.database', name: intl.formatMessage({ id: 'platform.database', defaultMessage: 'Platform Database' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SchedulerJobGroupStatus-BackingUp', {
      i18nKey:'backupInProgress', name: intl.formatMessage({ id: 'backupInProgress', defaultMessage: 'Backing up' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })

    _map.set('PrimaryStorageState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('PrimaryStorageState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('PrimaryStorageState-Maintenance', {
      i18nKey:'maintenance', name: intl.formatMessage({ id: 'maintenance', defaultMessage: 'Maintenance Mode' }),icon:"wrench-circle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('PrimaryStorageState-Deleting', {
      i18nKey:'deleting', name: intl.formatMessage({ id: 'deleting', defaultMessage: 'Deleting' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('PrimaryStorageStatus-Connecting', {
      i18nKey:'connecting', name: intl.formatMessage({ id: 'connecting', defaultMessage: 'Connecting' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('PrimaryStorageStatus-Connected', {
      i18nKey:'connected', name: intl.formatMessage({ id: 'connected', defaultMessage: 'Connected' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('PrimaryStorageStatus-Disconnected', {
      i18nKey:'disconnected', name: intl.formatMessage({ id: 'disconnected', defaultMessage: 'Disconnected' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('PrimaryStorageType-LocalStorage', {
      i18nKey:'virtualization.LocalStorage', name: intl.formatMessage({ id: 'virtualization.LocalStorage', defaultMessage: 'LocalStorage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-VCenter', {
      i18nKey:'PrimaryStorage.vCenter', name: intl.formatMessage({ id: 'PrimaryStorage.vCenter', defaultMessage: 'vCenter' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-NFS', {
      i18nKey:'PrimaryStorage.NFS', name: intl.formatMessage({ id: 'PrimaryStorage.NFS', defaultMessage: 'NFS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-Ceph', {
      i18nKey:'distributed.storage', name: intl.formatMessage({ id: 'distributed.storage', defaultMessage: 'Ceph' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-SharedMountPoint', {
      i18nKey:'PrimaryStorage.SharedMountPoint', name: intl.formatMessage({ id: 'PrimaryStorage.SharedMountPoint', defaultMessage: 'SharedMountPoint' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-SharedBlock', {
      i18nKey:'virtualization.SAN.Storage', name: intl.formatMessage({ id: 'virtualization.SAN.Storage', defaultMessage: 'SharedBlock' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-MiniStorage', {
      i18nKey:'PrimaryStorage.MiniStorage', name: intl.formatMessage({ id: 'PrimaryStorage.MiniStorage', defaultMessage: 'Mini Storage' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-AliyunEBS', {
      i18nKey:'PrimaryStorage.AliyunEBS', name: intl.formatMessage({ id: 'PrimaryStorage.AliyunEBS', defaultMessage: 'AliyunEBS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-AliyunNAS', {
      i18nKey:'PrimaryStorage.AliyunNAS', name: intl.formatMessage({ id: 'PrimaryStorage.AliyunNAS', defaultMessage: 'AliyunNAS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-BlockStorage', {
      i18nKey:'PrimaryStorage.BlockStorage', name: intl.formatMessage({ id: 'PrimaryStorage.BlockStorage', defaultMessage: 'Block' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PrimaryStorageType-Addon', {
      i18nKey:'Addon', name: intl.formatMessage({ id: 'Addon', defaultMessage: 'Addon' }),color: { color: 'neutral', number: 500 },contentType:"text"
    })
    _map.set('PreconfigurationTemplateState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('PreconfigurationTemplateState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })

    _map.set('PciePassthroughState-Available', {
      i18nKey:'configurable', name: intl.formatMessage({ id: 'configurable', defaultMessage: 'Configurable' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('PciePassthroughState-Enabled', {
      i18nKey:'have.config', name: intl.formatMessage({ id: 'have.config', defaultMessage: 'Configured' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('PciePassthroughState-Disabled', {
      i18nKey:'not.configurable', name: intl.formatMessage({ id: 'not.configurable', defaultMessage: 'Not Configurable' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('OperationLogState-Success', {
      i18nKey:'success', name: intl.formatMessage({ id: 'success', defaultMessage: 'Succeeded' }),icon:"checkmark-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('OperationLogState-Failed', {
      i18nKey:'failed', name: intl.formatMessage({ id: 'failed', defaultMessage: 'Failed' }),icon:"close-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('OperationLogState-Running', {
      i18nKey:'running', name: intl.formatMessage({ id: 'running', defaultMessage: 'Running' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('OperationLogState-Exception', {
      i18nKey:'exception', name: intl.formatMessage({ id: 'exception', defaultMessage: 'Abnormal' }),icon:"alert-triangle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('OperationLogState-Canceled', {
      i18nKey:'canceled', name: intl.formatMessage({ id: 'canceled', defaultMessage: 'Canceled' }),icon:"close-circle-fill",color: { color: 'neutral', number: 500 },prefix:"icon",
    })
    _map.set('BackupResourceVmBackupType-Include', {
      i18nKey:'Include', name: intl.formatMessage({ id: 'Include', defaultMessage: 'Included' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupResourceVmBackupType-NotInclude', {
      i18nKey:'NotInclude', name: intl.formatMessage({ id: 'NotInclude', defaultMessage: 'Not included' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupResourceFullBackupType-Full', {
      i18nKey:'Full', name: intl.formatMessage({ id: 'Full', defaultMessage: 'Full' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupResourceFullBackupType-Incremental', {
      i18nKey:'Incremental', name: intl.formatMessage({ id: 'Incremental', defaultMessage: 'Incremental' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupDataIsRemoteSynced-Yes', {
      i18nKey:'Yes', name: intl.formatMessage({ id: 'Yes', defaultMessage: 'Yes' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupDataIsRemoteSynced-No', {
      i18nKey:'No', name: intl.formatMessage({ id: 'No', defaultMessage: 'No' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupDataIsLocalSynced-Yes', {
      i18nKey:'Yes', name: intl.formatMessage({ id: 'Yes', defaultMessage: 'Yes' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupDataIsLocalSynced-No', {
      i18nKey:'No', name: intl.formatMessage({ id: 'No', defaultMessage: 'No' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkType-L2NoVlanNetwork', {
      i18nKey:'L2NoVlanNetwork', name: intl.formatMessage({ id: 'L2NoVlanNetwork', defaultMessage: 'L2NoVlanNetwork' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkType-L2VlanNetwork', {
      i18nKey:'L2VlanNetwork', name: intl.formatMessage({ id: 'L2VlanNetwork', defaultMessage: 'L2VlanNetwork' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkType-VxlanNetwork', {
      i18nKey:'VxlanNetwork', name: intl.formatMessage({ id: 'VxlanNetwork', defaultMessage: 'VxlanNetwork' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkType-HardwareVxlanNetwork', {
      i18nKey:'HardwareVxlanNetwork', name: intl.formatMessage({ id: 'HardwareVxlanNetwork', defaultMessage: 'HardwareVxlanNetwork' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkType-VxlanNetworkPool', {
      i18nKey:'VxlanNetworkPool', name: intl.formatMessage({ id: 'VxlanNetworkPool', defaultMessage: 'VxlanNetworkPool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkType-HardwareVxlanNetworkPool', {
      i18nKey:'HardwareVxlanNetworkPool', name: intl.formatMessage({ id: 'HardwareVxlanNetworkPool', defaultMessage: 'HardwareVxlanNetworkPool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkType-virtualSwitch', {
      i18nKey:'virtualSwitch', name: intl.formatMessage({ id: 'virtualSwitch', defaultMessage: 'virtualSwitch' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkType-portGroup', {
      i18nKey:'portGroup', name: intl.formatMessage({ id: 'portGroup', defaultMessage: 'portGroup' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkIsolated-true', {
      i18nKey:'l2NetworkIsolated.open', name: intl.formatMessage({ id: 'l2NetworkIsolated.open', defaultMessage: 'Enable' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('L2NetworkIsolated-false', {
      i18nKey:'l2NetworkIsolated.close', name: intl.formatMessage({ id: 'l2NetworkIsolated.close', defaultMessage: 'Disable' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('NkpBackupStatus-NkpBackedUp', {
      i18nKey:'nkp.backed.up', name: intl.formatMessage({ id: 'nkp.backed.up', defaultMessage: 'Backed Up' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('NkpBackupStatus-NkpNotBackedUp', {
      i18nKey:'nkp.not.backed.up', name: intl.formatMessage({ id: 'nkp.not.backed.up', defaultMessage: 'Not Backed Up' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('KmsConnectionStatus-KmsConnected', {
      i18nKey:'kms.connected', name: intl.formatMessage({ id: 'kms.connected', defaultMessage: 'Connected' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('KmsConnectionStatus-KmsNotConnected', {
      i18nKey:'kms.not.connected', name: intl.formatMessage({ id: 'kms.not.connected', defaultMessage: 'Disconnected' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('KmsTrustStatus-KmsTrusted', {
      i18nKey:'kms.trusted', name: intl.formatMessage({ id: 'kms.trusted', defaultMessage: 'Trusted' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('KmsTrustStatus-KmsNotTrusted', {
      i18nKey:'kms.not.trusted', name: intl.formatMessage({ id: 'kms.not.trusted', defaultMessage: 'Not trusted' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('KmsTrustStatus-KmsNotTrustedByKms', {
      i18nKey:'kms.not.trusted.by.kms', name: intl.formatMessage({ id: 'kms.not.trusted.by.kms', defaultMessage: 'Not Trusted by KMS' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('KmsTrustStatus-KmsNotTrustedByMn', {
      i18nKey:'kms.not.trusted.by.mn', name: intl.formatMessage({ id: 'kms.not.trusted.by.mn', defaultMessage: 'KMS Untrusted' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('IscsiServerState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('IscsiServerState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('IPsecState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('IPsecState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('IPSecStatus-Creating', {
      i18nKey:'creating', name: intl.formatMessage({ id: 'creating', defaultMessage: 'Creating' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('IPSecStatus-Ready', {
      i18nKey:'ready', name: intl.formatMessage({ id: 'ready', defaultMessage: 'Ready' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageMediaType-RootVolumeTemplate', {
      i18nKey:'system.image', name: intl.formatMessage({ id: 'system.image', defaultMessage: 'System Image' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageMediaType-DataVolumeTemplate', {
      i18nKey:'volume.image', name: intl.formatMessage({ id: 'volume.image', defaultMessage: 'Disk Image' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageMediaType-ISO', {
      i18nKey:'iso', name: intl.formatMessage({ id: 'iso', defaultMessage: 'ISO' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageFormat-qcow2', {
      i18nKey:'qcow2', name: intl.formatMessage({ id: 'qcow2', defaultMessage: 'qcow2' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageFormat-iso', {
      i18nKey:'iso', name: intl.formatMessage({ id: 'iso', defaultMessage: 'iso' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageFormat-raw', {
      i18nKey:'raw', name: intl.formatMessage({ id: 'raw', defaultMessage: 'raw' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageFormat-vmtx', {
      i18nKey:'vmtx', name: intl.formatMessage({ id: 'vmtx', defaultMessage: 'vmtx' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('ImageState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: '停用' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('ImageStatus-Creating', {
      i18nKey:'creating', name: intl.formatMessage({ id: 'creating', defaultMessage: 'Creating' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('ImageStatus-Downloading', {
      i18nKey:'downloading', name: intl.formatMessage({ id: 'downloading', defaultMessage: 'Downloading' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('ImageStatus-Ready', {
      i18nKey:'ready', name: intl.formatMessage({ id: 'ready', defaultMessage: 'Ready' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('ImageStatus-Error', {
      i18nKey:'error', name: intl.formatMessage({ id: 'error', defaultMessage: 'Error' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('ImageStatus-Deleted', {
      i18nKey:'deleted', name: intl.formatMessage({ id: 'deleted', defaultMessage: 'Deleted' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('ImageStatus-Migrating', {
      i18nKey:'migrating', name: intl.formatMessage({ id: 'migrating', defaultMessage: 'Migrating' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('ImageStatus-Uploading', {
      i18nKey:'uploading', name: intl.formatMessage({ id: 'uploading', defaultMessage: 'Uploading' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageUseFor-SLB', {
      i18nKey:'slb', name: intl.formatMessage({ id: 'slb', defaultMessage: 'Dedicated-Performance LB' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('ImageUseFor-vrouter', {
      i18nKey:'vpc.vRouter', name: intl.formatMessage({ id: 'vpc.vRouter', defaultMessage: 'VPC vRouter' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('imageStatus-downloadingOrUploading', {
      i18nKey:'downloading.uploading', name: intl.formatMessage({ id: 'downloading.uploading', defaultMessage: 'Downloading/Uploading' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('HostState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('HostState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('HostState-PreMaintenance', {
      i18nKey:'pre.maintenance.mode', name: intl.formatMessage({ id: 'pre.maintenance.mode', defaultMessage: 'Pre Maintenance Mode' }),icon:"wrench-circle-fill",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('HostState-Maintenance', {
      i18nKey:'maintaining', name: intl.formatMessage({ id: 'maintaining', defaultMessage: 'In Maintenance' }),icon:"wrench-circle-fill",color: { color: 'alert', number: 500 },prefix:"icon",
    })
    _map.set('HostStatus-Connecting', {
      i18nKey:'connecting', name: intl.formatMessage({ id: 'connecting', defaultMessage: 'Connecting' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('HostStatus-Connected', {
      i18nKey:'connected', name: intl.formatMessage({ id: 'connected', defaultMessage: 'Connected' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('HostStatus-Disconnected', {
      i18nKey:'disconnected', name: intl.formatMessage({ id: 'disconnected', defaultMessage: 'Disconnected' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('HardwareState-Normal', {
      i18nKey:'normal', name: intl.formatMessage({ id: 'normal', defaultMessage: 'Normal' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('HardwareState-Abnormal', {
      i18nKey:'abnormal', name: intl.formatMessage({ id: 'abnormal', defaultMessage: 'Abnormal' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('HardwareState-NoElectric', {
      i18nKey:'no.electric', name: intl.formatMessage({ id: 'no.electric', defaultMessage: 'Not Powered' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('HardwareState-Unknown', {
      i18nKey:'unknown', name: intl.formatMessage({ id: 'unknown', defaultMessage: 'Unknown' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('HostQemuState-Unmatched', {
      i18nKey:'hostQemuState.unmatched', name: intl.formatMessage({ id: 'hostQemuState.unmatched', defaultMessage: 'Need Update' }),color: { color: 'alert', number: 500 },prefix:"dot",
    })
    _map.set('HostIPMIPowerStatus-POWER_ON', {
      i18nKey:'power.on', name: intl.formatMessage({ id: 'power.on', defaultMessage: 'Power On' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('HostIPMIPowerStatus-POWER_OFF', {
      i18nKey:'power.off', name: intl.formatMessage({ id: 'power.off', defaultMessage: 'Power Off' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('HostIPMIPowerStatus-POWER_BOOTING', {
      i18nKey:'power.booting', name: intl.formatMessage({ id: 'power.booting', defaultMessage: 'Powering on' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('HostIPMIPowerStatus-POWER_SHUTDOWN', {
      i18nKey:'power.shutdown', name: intl.formatMessage({ id: 'power.shutdown', defaultMessage: 'Powering off' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('HostIPMIPowerStatus-POWER_UNKNOWN', {
      i18nKey:'unknown', name: intl.formatMessage({ id: 'unknown', defaultMessage: 'Unknown' }),color: { color: 'disabled', number: 500 },prefix:"dot",
    })
    _map.set('HostIPMIPowerStatus-UN_CONFIGURED', {
      i18nKey:'ipmi.not.managed', name: intl.formatMessage({ id: 'ipmi.not.managed', defaultMessage: 'IPMI Unmanaged' }),color: { color: 'disabled', number: 500 },prefix:"dot",
    })
    _map.set('CpuMemHotAdd-supported', {
      i18nKey:'supported', name: intl.formatMessage({ id: 'supported', defaultMessage: 'Supported' }),icon:"checkmark-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('CpuMemHotAdd-notSupport', {
      i18nKey:'not.support', name: intl.formatMessage({ id: 'not.support', defaultMessage: 'Unsupported' }),icon:"close-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('PciDeviceType-GPU_Video_Controller', {
      i18nKey:'constant.GPU_Video_Controller', name: intl.formatMessage({ id: 'constant.GPU_Video_Controller', defaultMessage: 'GPU Graphics Controller' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceType-GPU_Audio_Controller', {
      i18nKey:'constant.GPU_Audio_Controller', name: intl.formatMessage({ id: 'constant.GPU_Audio_Controller', defaultMessage: 'GPU Sound Card Controller' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceType-Ethernet_Controller', {
      i18nKey:'constant.Ethernet_Controller', name: intl.formatMessage({ id: 'constant.Ethernet_Controller', defaultMessage: 'NIC' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceType-GPU_3D_Controller', {
      i18nKey:'constant.GPU_3D_Controller', name: intl.formatMessage({ id: 'constant.GPU_3D_Controller', defaultMessage: 'GPU 3D Controller' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceType-Moxa_Device', {
      i18nKey:'constant.Moxa_Device', name: intl.formatMessage({ id: 'constant.Moxa_Device', defaultMessage: 'Moxa Card' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceType-Generic', {
      i18nKey:'constant.Generic', name: intl.formatMessage({ id: 'constant.Generic', defaultMessage: 'Generic Device' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceVirtStatus-UNVIRTUALIZABLE', {
      i18nKey:'constant.UNVIRTUALIZABLE', name: intl.formatMessage({ id: 'constant.UNVIRTUALIZABLE', defaultMessage: 'Not virtualizable' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceVirtStatus-SRIOV_VIRTUALIZABLE', {
      i18nKey:'constant.SRIOV_VIRTUALIZABLE', name: intl.formatMessage({ id: 'constant.SRIOV_VIRTUALIZABLE', defaultMessage: 'Supports SR-IOV virtualization' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceVirtStatus-VFIO_MDEV_VIRTUALIZABLE', {
      i18nKey:'constant.VFIO_MDEV_VIRTUALIZABLE', name: intl.formatMessage({ id: 'constant.VFIO_MDEV_VIRTUALIZABLE', defaultMessage: 'Supports VFIO MDEV virtualization' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceVirtStatus-SRIOV_VIRTUALIZED', {
      i18nKey:'constant.SRIOV_VIRTUALIZED', name: intl.formatMessage({ id: 'constant.SRIOV_VIRTUALIZED', defaultMessage: 'SR-IOV virtualized' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceVirtStatus-VFIO_MDEV_VIRTUALIZED', {
      i18nKey:'constant.VFIO_MDEV_VIRTUALIZED', name: intl.formatMessage({ id: 'constant.VFIO_MDEV_VIRTUALIZED', defaultMessage: 'VFIO_MDEV virtualized' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceVirtStatus-SRIOV_VIRTUAL', {
      i18nKey:'constant.SRIOV_VIRTUAL', name: intl.formatMessage({ id: 'constant.SRIOV_VIRTUAL', defaultMessage: 'SR-IOV VF Device' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('PciDeviceVirtStatus-UNKNOWN', {
      i18nKey:'constant.UNKNOWN', name: intl.formatMessage({ id: 'constant.UNKNOWN', defaultMessage: 'Unknown' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('SNSApplicationPlatformState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('SNSApplicationPlatformState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })

    _map.set('DiskUsage-SystemDisk', {
      i18nKey:'system.disk', name: intl.formatMessage({ id: 'system.disk', defaultMessage: 'System Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('DiskUsage-CacheDisk', {
      i18nKey:'cache.disk', name: intl.formatMessage({ id: 'cache.disk', defaultMessage: 'Cache Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('DiskUsage-DataDisk', {
      i18nKey:'data.disk', name: intl.formatMessage({ id: 'data.disk', defaultMessage: 'Data Disk' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('DiskReadyState-Normal', {
      i18nKey:'normal', name: intl.formatMessage({ id: 'normal', defaultMessage: 'Normal' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('DiskReadyState-Abnormal', {
      i18nKey:'abnormal', name: intl.formatMessage({ id: 'abnormal', defaultMessage: 'Abnormal' }),color: { color: 'disabled', number: 500 },prefix:"dot",
    })
    _map.set('DiskReadyState-Rebuilding', {
      i18nKey:'rebuilding', name: intl.formatMessage({ id: 'rebuilding', defaultMessage: 'Rebuilding' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('DiskReadyState-Unknown', {
      i18nKey:'unknown', name: intl.formatMessage({ id: 'unknown', defaultMessage: 'Unknown' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('DiskReadyState-Offline', {
      i18nKey:'offline', name: intl.formatMessage({ id: 'offline', defaultMessage: 'Offline' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('ClusterState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('ClusterState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: '停用' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('CephPrimaryStoragePoolType-Root', {
      i18nKey:'cephPrimaryStoragePoolType.root', name: intl.formatMessage({ id: 'cephPrimaryStoragePoolType.root', defaultMessage: 'Root Disk Pool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('CephPrimaryStoragePoolType-Data', {
      i18nKey:'cephPrimaryStoragePoolType.data', name: intl.formatMessage({ id: 'cephPrimaryStoragePoolType.data', defaultMessage: 'Data Disk Pool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('CephPrimaryStoragePoolType-ImageCache', {
      i18nKey:'cephPrimaryStoragePoolType.imageCache', name: intl.formatMessage({ id: 'cephPrimaryStoragePoolType.imageCache', defaultMessage: 'Image Cache Pool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('CephPrimaryStoragePoolType-BackupStorage', {
      i18nKey:'cephPrimaryStoragePoolType.backupStorage', name: intl.formatMessage({ id: 'cephPrimaryStoragePoolType.backupStorage', defaultMessage: 'Image Storage Pool' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })

    _map.set('BaremetalPxeServerStatus-Connecting', {
      i18nKey:'baremetal.pxe.server.status.connecting', name: intl.formatMessage({ id: 'baremetal.pxe.server.status.connecting', defaultMessage: 'Connecting' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalPxeServerStatus-Connected', {
      i18nKey:'baremetal.pxe.server.status.connected', name: intl.formatMessage({ id: 'baremetal.pxe.server.status.connected', defaultMessage: 'Connected' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalPxeServerStatus-Disconnected', {
      i18nKey:'baremetal.pxe.server.status.disconnected', name: intl.formatMessage({ id: 'baremetal.pxe.server.status.disconnected', defaultMessage: 'Disconnected' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalInstanceState-Created', {
      i18nKey:'created', name: intl.formatMessage({ id: 'created', defaultMessage: 'Created' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('BaremetalInstanceState-Starting', {
      i18nKey:'starting', name: intl.formatMessage({ id: 'starting', defaultMessage: 'Starting' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('BaremetalInstanceState-Running', {
      i18nKey:'running', name: intl.formatMessage({ id: 'running', defaultMessage: 'Running' }),icon:"loader",color: { color: 'info', number: 500 },prefix:"icon",
    })
    _map.set('BaremetalInstanceState-Stopped', {
      i18nKey:'stopped', name: intl.formatMessage({ id: 'stopped', defaultMessage: 'Stopped' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BaremetalInstanceState-Rebooting', {
      i18nKey:'rebooting', name: intl.formatMessage({ id: 'rebooting', defaultMessage: 'Rebooting' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BaremetalInstanceState-Destroyed', {
      i18nKey:'destroyed', name: intl.formatMessage({ id: 'destroyed', defaultMessage: 'Deleted' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BaremetalInstanceState-UNKNOWN', {
      i18nKey:'unknown', name: intl.formatMessage({ id: 'unknown', defaultMessage: 'Unknown' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BaremetalInstanceState-Error', {
      i18nKey:'error', name: intl.formatMessage({ id: 'error', defaultMessage: 'Error' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BaremetalInstanceStatus-Unprovisioned', {
      i18nKey:'unprovisioned', name: intl.formatMessage({ id: 'unprovisioned', defaultMessage: 'Unprovisioned' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalInstanceStatus-Provisioning', {
      i18nKey:'provisioning', name: intl.formatMessage({ id: 'provisioning', defaultMessage: 'Provisioning' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalInstanceStatus-Provisioned', {
      i18nKey:'provisioned', name: intl.formatMessage({ id: 'provisioned', defaultMessage: 'Deployed' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisStatus-HWInfoUnknown', {
      i18nKey:'hardware.info.unknown', name: intl.formatMessage({ id: 'hardware.info.unknown', defaultMessage: 'Unknown hardware info' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisStatus-PxeBooting', {
      i18nKey:'pxe.booting', name: intl.formatMessage({ id: 'pxe.booting', defaultMessage: 'PXE booting' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisStatus-PxeBootFailed', {
      i18nKey:'pxe.boot.failed', name: intl.formatMessage({ id: 'pxe.boot.failed', defaultMessage: 'PXE boot failed' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisStatus-Available', {
      i18nKey:'available', name: intl.formatMessage({ id: 'available', defaultMessage: 'Available ' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisStatus-Allocated', {
      i18nKey:'allocated', name: intl.formatMessage({ id: 'allocated', defaultMessage: 'Allocated' }),color: { color: 'pending', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisPowerStatus-Unknown', {
      i18nKey:'unknown', name: intl.formatMessage({ id: 'unknown', defaultMessage: 'Unknown' }),color: { color: 'neutral', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisPowerStatus-PowerOn', {
      i18nKey:'power.on', name: intl.formatMessage({ id: 'power.on', defaultMessage: 'Power On' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisPowerStatus-PowerOff', {
      i18nKey:'power.off', name: intl.formatMessage({ id: 'power.off', defaultMessage: 'Power Off' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('BaremetalChassisPowerStatus-Rebooting', {
      i18nKey:'rebooting', name: intl.formatMessage({ id: 'rebooting', defaultMessage: 'Rebooting' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('BackupStorageType-ImageStoreBackupStorage', {
      i18nKey:'BackupStorage.ImageStore', name: intl.formatMessage({ id: 'BackupStorage.ImageStore', defaultMessage: 'ImageStore' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupStorageType-Ceph', {
      i18nKey:'BackupStorage.Ceph', name: intl.formatMessage({ id: 'BackupStorage.Ceph', defaultMessage: 'Ceph' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupStorageType-AliyunEBS', {
      i18nKey:'AliyunEBS', name: intl.formatMessage({ id: 'AliyunEBS', defaultMessage: 'AliyunEBS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupStorageType-SftpBackupStorage', {
      i18nKey:'Sftp', name: intl.formatMessage({ id: 'Sftp', defaultMessage: 'Sftp' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('BackupStorageState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('BackupStorageState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('BackupStorageStatus-Connecting', {
      i18nKey:'connecting', name: intl.formatMessage({ id: 'connecting', defaultMessage: 'Connecting' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('BackupStorageStatus-Connected', {
      i18nKey:'connected', name: intl.formatMessage({ id: 'connected', defaultMessage: 'Connected' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('BackupStorageStatus-Disconnected', {
      i18nKey:'disconnected', name: intl.formatMessage({ id: 'disconnected', defaultMessage: 'Disconnected' }),color: { color: 'danger', number: 500 },prefix:"dot",
    })
    _map.set('AlarmMessageConfirmState-true', {
      i18nKey:'alarm.message.comfirmed', name: intl.formatMessage({ id: 'alarm.message.comfirmed', defaultMessage: 'Yes' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('AlarmMessageConfirmState-false', {
      i18nKey:'alarm.message.not.confirmed', name: intl.formatMessage({ id: 'alarm.message.not.confirmed', defaultMessage: 'No' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('AlarmMessageConfirmState-Read', {
      i18nKey:'alarm.message.comfirmed', name: intl.formatMessage({ id: 'alarm.message.comfirmed', defaultMessage: 'Yes' }),color: { color: 'positive', number: 500 },prefix:"dot",
    })
    _map.set('AlarmMessageConfirmState-Unread', {
      i18nKey:'alarm.message.not.confirmed', name: intl.formatMessage({ id: 'alarm.message.not.confirmed', defaultMessage: 'No' }),color: { color: 'info', number: 500 },prefix:"dot",
    })
    _map.set('AccountInformationSubAccountSource-Local', {
      i18nKey:'local', name: intl.formatMessage({ id: 'local', defaultMessage: '本地' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AccountInformationSubAccountSource-OpenLdap', {
      i18nKey:'ldap', name: intl.formatMessage({ id: 'ldap', defaultMessage: 'LDAP' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AccountInformationSubAccountSource-WindowsAD', {
      i18nKey:'ad', name: intl.formatMessage({ id: 'ad', defaultMessage: 'AD' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AccountInformationSubAccountSource-CAS', {
      i18nKey:'cas', name: intl.formatMessage({ id: 'cas', defaultMessage: 'CAS' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AccountInformationSubAccountSource-OAuth2', {
      i18nKey:'oauth2', name: intl.formatMessage({ id: 'oauth2', defaultMessage: 'OAuth2' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AccessKeyState-Disabled', {
      i18nKey:'disabled', name: intl.formatMessage({ id: 'disabled', defaultMessage: 'Disabled' }),icon:"stop-circle-fill",color: { color: 'danger', number: 500 },prefix:"icon",
    })
    _map.set('AccessKeyState-Enabled', {
      i18nKey:'enabled', name: intl.formatMessage({ id: 'enabled', defaultMessage: 'Enabled' }),icon:"play-circle-fill",color: { color: 'positive', number: 500 },prefix:"icon",
    })
    _map.set('AccessControlRuleType-REJECT', {
      i18nKey:'access.control.rule.type.reject', name: intl.formatMessage({ id: 'access.control.rule.type.reject', defaultMessage: 'BlockList' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    _map.set('AccessControlRuleType-ACCEPT', {
      i18nKey:'access.control.rule.type.accept', name: intl.formatMessage({ id: 'access.control.rule.type.accept', defaultMessage: 'Allowlist' }),color: { color: 'neutral', number: 600 },contentType:"text"
    })
    return _map
  }, [intl])

  return {
    constantMap,
    constantGroupMap
  }
}
