declare module "zsv_resource/backup-storage/list" {
  const BackupStorageList: React.ComponentType<any>;
  export default BackupStorageList;
}

declare module "zsv_resource/cluster/list" {
  const ClusterList: React.ComponentType<any>;
  export default ClusterList;
}

declare module "zsv_resource/host/list" {
  const HostList: React.ComponentType<any>;
  export default HostList;
}

declare module "zsv_resource/primary-storage/list" {
  const PrimaryStorageList: React.ComponentType<any>;
  export default PrimaryStorageList;
}

declare module "zsv_resource/l3-network/list" {
  const L3NetworkList: React.ComponentType<any>;
  export default L3NetworkList;
}

declare module "zsv_resource_shared/vm/mf-index" {
  export const VmPlainList: React.ComponentType<any>;
  export function useVmActionConfig(): any;
}

declare module "zsv_resource_shared/l3-network/mf-index" {
  export interface L3NetworkIpInputProps extends Omit<
    import("react").InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "onSelect" | "value"
  > {
    dropdownPortal?: boolean;
    ipVersion?: 4 | 6;
    l3NetworkUuid?: string;
    onChange?: (value: string) => void;
    onSelect?: (option: import("@zstack/design").AutoCompleteOption) => void;
    value?: string;
  }

  export const L3NetworkIpInput: import("react").ComponentType<L3NetworkIpInputProps>;
}
