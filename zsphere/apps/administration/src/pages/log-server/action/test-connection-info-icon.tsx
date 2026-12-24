import { Icon, Tooltip } from "@zstack/design";
import React from "react";
import { useIntl } from "react-intl";

import styles from "./style.module.less";

export const LogServerTestConnectionInfoIcon: React.FC = () => {
  const intl = useIntl();

  const stopActionClick: React.MouseEventHandler<HTMLSpanElement> = (event) => {
    event.stopPropagation();
  };
  const stopActionKeyDown: React.KeyboardEventHandler<HTMLSpanElement> = (
    event,
  ) => {
    event.stopPropagation();
  };

  return (
    <Tooltip
      title={intl.formatMessage({
        id: "logServer.action.networkConnectionTest.tip",
        defaultMessage:
          "Only checks network connectivity between the platform and log server. It does not verify whether Elasticsearch or Loki authentication succeeds. Make sure the username and password are correct.",
      })}
      placement="top"
    >
      <span
        aria-label={intl.formatMessage({
          id: "logServer.action.networkConnectionTest.infoLabel",
          defaultMessage: "Network connection test information",
        })}
        className={styles["test-tip-icon"]}
        onClick={stopActionClick}
        onKeyDown={stopActionKeyDown}
        role="img"
        tabIndex={0}
      >
        <Icon type="info" />
      </span>
    </Tooltip>
  );
};
