/// <reference types="@rsbuild/core/types" />

declare const __ZSV_ENGLISH_ONLY__: boolean | undefined;
declare const __ZSV_RUSSIAN_ONLY__: boolean | undefined;

declare module "*.gql";
declare module "*.less";

declare module "zsv_baremetal/baremetal-instance/list" {
  import type { IListProps } from "@zstack/zsphere-types";
  import type { BaremetalInstance } from "@zstack/zsphere-types/graphql";
  import type { FC } from "react";

  const BareMetalInstanceList: FC<IListProps<BaremetalInstance>>;
  export default BareMetalInstanceList;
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
