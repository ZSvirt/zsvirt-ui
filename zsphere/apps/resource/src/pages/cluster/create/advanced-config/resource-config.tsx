import { FieldStack, InputNumberField } from "@zstack/form";
import type { FC } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import type { ClusterConfigFormValues } from "../../action/schema";

interface IProps {
  form: UseFormReturn<ClusterConfigFormValues>;
}

const ResourceConfig: FC<IProps> = ({ form }) => {
  const intl = useIntl();
  const ratioSuffix = <span className="leading-8">: 1</span>;

  return (
    <FieldStack>
      <InputNumberField
        form={form}
        name="hostCpuOverProvisioningRatio"
        label={intl.formatMessage({
          id: "cpu.overProvisioning.ratio",
          defaultMessage: "CPU Overcommit Ratio",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "cluster.field.cpu.overProvisioning.ratio.tooltip",
              defaultMessage: `### CPU Overcommit Ratio

Controls the number of virtual CPUs allocated to virtual machines. The calculation formula: Physical CPU Total Threads × CPU Overcommit Ratio = Allocatable Virtual CPUs.`,
            })}
          </ReactMarkdown>
        }
        required
        valueMode="string"
        controls={false}
        className="w-20"
        suffix={ratioSuffix}
      />
      <InputNumberField
        form={form}
        name="memoryOverProvisioning"
        label={intl.formatMessage({
          id: "overProvisioning.memory",
          defaultMessage: "Memory Overcommit Ratio",
        })}
        labelTooltip={
          <ReactMarkdown>
            {intl.formatMessage({
              id: "cluster.field.overProvisioning.memory.tooltip",
              defaultMessage: `### Memory Overcommit Ratio

Controls the amount of virtual memory capacity allocated to a virtual machine. The calculation formula: (Physical Memory Capacity − Reserved Capacity) × Memory Overcommit Ratio = Allocatable Virtual Memory Capacity.`,
            })}
          </ReactMarkdown>
        }
        required
        valueMode="string"
        controls={false}
        className="w-20"
        suffix={ratioSuffix}
      />
    </FieldStack>
  );
};

export default ResourceConfig;
