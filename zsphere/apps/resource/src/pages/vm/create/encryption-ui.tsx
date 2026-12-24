import { gql, useQuery } from "@apollo/client";
import { ReactMarkdown } from "@zstack/zsphere-components";
import { VmInstanceState } from "@zstack/zsphere-types";
import { isVhostStorage } from "@zstack/zsphere-utils";
import { useIntl } from "react-intl";

const AVAILABLE_KEY_PROVIDERS = gql`
  query defaultKeyProviderForVmEncryptionUi {
    availableKeyProviders {
      list {
        uuid
        name
        type
      }
      total
    }
  }
`;

const DISK_LIMIT = 64;

export const VM_ENCRYPTION_FIELD = "vmEncryption";
export const VM_ENCRYPTION_INHERITED_FIELD = "vmEncryptionInherited";

export const getDiskEncryptionField = (index: number) =>
  `diskEncryption-${index}`;

function getRecord(resource?: unknown): Record<string, unknown> | undefined {
  if (!resource || typeof resource !== "object") return undefined;

  return resource as Record<string, unknown>;
}

export function hasEncryptedResource(resource?: unknown): boolean {
  const record = getRecord(resource);
  return record?.hasEncryptionResource === true;
}

export function isDiskEncryptedResource(resource?: unknown): boolean {
  const record = getRecord(resource);
  return record?.encrypted === true;
}

export function isShareableDiskResource(resource?: unknown): boolean {
  const record = getRecord(resource);
  return record?.isShareable === true;
}

export function getExistingDiskInheritedEncryption(
  resource?: unknown,
): boolean {
  if (isShareableDiskResource(resource)) return false;

  return isDiskEncryptedResource(resource);
}

export function isVmEncryptionEnabled(resource?: unknown): boolean {
  const record = getRecord(resource);
  return record?.vmEncryption === true;
}

export function isVmStopped(source?: { state?: string }) {
  return !source?.state || source.state === VmInstanceState.Stopped;
}

export function enableDiskEncryptionForCurrentDisks(form: {
  getFieldValue: (name: string) => unknown;
  setFieldsValue: (values: Record<string, unknown>) => void;
}) {
  const values: Record<string, boolean> = {};

  for (let index = 0; index < DISK_LIMIT; index += 1) {
    const createType = form.getFieldValue(`diskCreateType-${index}`);
    const hasDisk = createType !== undefined && createType !== "deleted";
    const isShareable = Boolean(form.getFieldValue(`diskSharable-${index}`));
    const storePath = form.getFieldValue(`storePath-${index}`);
    const primaryStorage = Array.isArray(storePath) ? storePath[0] : undefined;
    const isUnsupportedStorage = isVhostStorage(primaryStorage);

    if (
      hasDisk &&
      createType !== "created" &&
      createType !== "rdm" &&
      !isShareable &&
      !isUnsupportedStorage
    ) {
      values[getDiskEncryptionField(index)] = true;
    }
  }

  if (Object.keys(values).length) {
    form.setFieldsValue(values);
  }
}

export function useVmEncryptionUiText() {
  const intl = useIntl();

  return {
    vmTooltip: (
      <ReactMarkdown>
        {intl.formatMessage({
          id: "vm.encryption.tooltip",
          defaultMessage: `开启虚拟机加密，虚拟机在运行过程中的数据都将通过默认密钥提供程序提供的密钥进行加密。

1. 虚拟机加密将对虚拟机运行状态中的内存、GPU等落盘数据进行加密
2. 加密虚拟机依赖默认密钥提供程序，若集群访问默认密钥提供程序失败，则虚拟机将不可用
3. 若后续关闭或开启加密，需要在关机状态下进行
4. 非加密虚拟机再次打开加密功能，比创建时加密耗时更多，尽量在创建虚拟机时加密`,
        })}
      </ReactMarkdown>
    ),
    diskTooltip: (
      <ReactMarkdown>
        {intl.formatMessage({
          id: "disk.encryption.tooltip",
          defaultMessage: `开启硬盘加密后，虚拟机所有存储的数据都进行加密。

1. 硬盘依赖默认密钥提供程序，若集群访问默认密钥提供程序失败，则虚拟机将进入锁定状态且不可用
2. 若后续关闭加密功能，需要在关机状态下进行`,
        })}
      </ReactMarkdown>
    ),
    defaultKeyProviderUnavailable: intl.formatMessage({
      id: "vm.encryption.default.key.provider.unavailable",
      defaultMessage: "默认密钥提供程序不可用，请联系管理员检查KMS/NKP服务状态",
    }),
    vmMustBeStopped: intl.formatMessage({
      id: "vm.encryption.disabled.vm.not.stopped",
      defaultMessage: "虚拟机加密状态仅支持关机状态修改",
    }),
    diskMustBeStopped: intl.formatMessage({
      id: "disk.encryption.disabled.vm.not.stopped",
      defaultMessage: "硬盘加密状态仅支持关机状态修改",
    }),
    forcedInherited: intl.formatMessage({
      id: "vm.encryption.disabled.forced.inherited",
      defaultMessage: "来源资源为加密资源，必须保持加密状态",
    }),
    backupVmInherited: intl.formatMessage({
      id: "vm.encryption.disabled.backup.inherited",
      defaultMessage: "加密备份创建的虚拟机必须保持加密状态",
    }),
    backupDiskInherited: intl.formatMessage({
      id: "disk.encryption.disabled.backup.inherited",
      defaultMessage: "加密备份的硬盘保持加密状态，不可变更",
    }),
    existingDiskInherited: intl.formatMessage({
      id: "disk.encryption.disabled.existing.disk.inherited",
      defaultMessage: "现有硬盘继承原加密状态，不支持修改",
    }),
    shareableDiskNotSupported: intl.formatMessage({
      id: "disk.encryption.disabled.shareable",
      defaultMessage: "共享硬盘不支持加密",
    }),
    zhpsStorageNotSupported: intl.formatMessage({
      id: "disk.encryption.disabled.zhps",
      defaultMessage: "ZHPS 数据存储不支持硬盘加密",
    }),
    encryptedDiskNotShareable: intl.formatMessage({
      id: "disk.shareable.disabled.encrypted",
      defaultMessage: "加密硬盘不支持共享",
    }),
    migrationTooltip: (
      <ReactMarkdown>
        {intl.formatMessage({
          id: "vm.migration.encryption.tooltip",
          defaultMessage: `1. 加密虚拟机迁移过程必须加密
2. 迁移过程中将建立TLS隧道，迁移数据在传输过程全程加密`,
        })}
      </ReactMarkdown>
    ),
  };
}

export function useDefaultKeyProviderAvailable() {
  const { data, loading } = useQuery(AVAILABLE_KEY_PROVIDERS, {
    fetchPolicy: "cache-first",
  });

  return {
    loading,
    available: (data?.availableKeyProviders?.list ?? []).some(
      (provider: { type?: string }) => provider.type === "NKP",
    ),
  };
}
