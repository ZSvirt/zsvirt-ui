import { FieldStack, InputField } from "@zstack/form";
import type { FC } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { ClusterConfigFormValues } from "../../action/schema";

export interface IProps {
  form: UseFormReturn<ClusterConfigFormValues>;
  requireDisplayNetworkCidr?: boolean;
  requireMigrateNetworkCidr?: boolean;
}

const NetworkSetting: FC<IProps> = ({
  form,
  requireDisplayNetworkCidr,
  requireMigrateNetworkCidr,
}) => {
  const intl = useIntl();

  return (
    <FieldStack>
      <InputField
        form={form}
        name="displayNetworkCidr"
        label={intl.formatMessage({
          id: "vdiNetwork",
          defaultMessage: "VDI Network",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "cluster.field.vdiNetwork.tooltip",
              defaultMessage: `### VDI Network

1. Enter the VDI network CIDR if you deployed a network used independently by VDI.
2. If this setting does not take effect, VDI will use the management network by default.`,
            })}
          </ReactMarkdown>
        }
        required={requireDisplayNetworkCidr}
        size="m"
      />
      <InputField
        form={form}
        name="migrateNetworkCidr"
        label={intl.formatMessage({
          id: "migrateNetwork",
          defaultMessage: "Migration Network",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "cluster.field.migrateNetwork.tooltip",
              defaultMessage: `### Migration Network

1. The network used for migrating virtual machines. Enter the CIDR of the migration network here.
2. If not set, the management network will be used for VM migration by default.`,
            })}
          </ReactMarkdown>
        }
        required={requireMigrateNetworkCidr}
        size="m"
      />
    </FieldStack>
  );
};

export default NetworkSetting;
