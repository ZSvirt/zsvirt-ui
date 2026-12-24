import { Button, Tooltip } from "@zstack/design";
import { IconEdit, IconSync } from "@zstack/icon";
import { useActionConfig } from "@zstack/zsphere-engine/src/time-server";
import { usePlatformStore } from "@zstack/zsphere-platform-store";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import { useInternalTimeServerCandidates } from "../hooks";

export default () => {
  const intl = useIntl();
  const { managementNode } = usePlatformStore();
  const isDoubleManagementNode = managementNode?.isDoubleManagementNode;
  const { refetch: runTimeServerCandidates } =
    useInternalTimeServerCandidates();

  return useActionConfig<any>([
    {
      key: "edit.config",
      autoInjectPreValidator: false,
      extraRender: ({ onClick, source }) => {
        const { disabled, mnStatusloading, isNodeFailure } = source ?? {};

        const handleClick = () => {
          runTimeServerCandidates();
          onClick?.();
        };

        const btn = (
          <Button
            variant="secondary"
            icon={<IconEdit className="block" />}
            disabled={disabled}
            onClick={handleClick}
            loading={mnStatusloading}
          >
            {intl.formatMessage({
              id: "modifyConfig",
              defaultMessage: "修改配置",
            })}
          </Button>
        );

        if (isDoubleManagementNode && isNodeFailure) {
          return (
            <Tooltip
              title={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "modify.ntp.node.failure.tooltip",
                    defaultMessage: "You cannot modify the configuration, because there is a disconnected management node.",
                  })}
                </ReactMarkdown>
              }
            >
              {btn}
            </Tooltip>
          );
        }

        return btn;
      },
      ActionWrapper: require("../action/update").default,
    },
    {
      key: "ntp.sync.time",
      autoInjectPreValidator: false,
      extraRender: ({ onClick, source }) => {
        const { disabled, mnStatusloading, isNodeFailure } = source ?? {};

        const btn = (
          <Button
            variant="secondary"
            icon={<IconSync className="block" />}
            disabled={disabled}
            onClick={() => onClick?.()}
            loading={mnStatusloading}
          >
            {intl.formatMessage({
              id: "ntp.sync.time",
              defaultMessage: "同步时间",
            })}
          </Button>
        );
        if (isDoubleManagementNode && isNodeFailure) {
          return (
            <Tooltip
              title={
                <ReactMarkdown>
                  {intl.formatMessage({
                    id: "sync.ntp.node.failure.tooltip",
                    defaultMessage: "You cannot synchronize time, because there is a disconnected management node.",
                  })}
                </ReactMarkdown>
              }
            >
              {btn}
            </Tooltip>
          );
        }
        return btn;
      },
      ActionWrapper: require("../action/sync").default,
    },
  ]);
};
