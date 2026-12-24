import { Icon } from "@zstack/icon";
import { getNeutralColor } from "@zstack/zsphere-utils";
import { Tooltip } from "antd";
import { isString } from "lodash-es";
import React, { useMemo } from "react";

import Text from "../a-cloud-old-components/text";
import IconState from "../icon-state";

import "./style.less";
import style from "./migration-style.module.less";

interface TreeNodeTitleProps {
  attr?: Record<string, unknown>;
  disabled?: boolean;
  extra?: React.ReactNode;
  icon?: string;
  itemKey: string;
  state?: string;
  title: React.ReactNode | string;
  tooltip?: string;
  type?: "host" | "cluster";
}

const TreeNodeTitle: React.FC<TreeNodeTitleProps> = ({
  attr,
  disabled,
  extra,
  icon,
  itemKey,
  state,
  title,
  tooltip,
  type,
}) => {
  const renderState = useMemo(
    () => (type === "cluster" ? "enable" : (state ?? attr?.state ?? "")),
    [attr?.state, state, type],
  );
  const renderIconType = useMemo(() => {
    if (icon) {
      return icon;
    }
    if (type === "cluster") {
      return "server-1";
    }
    if (type === "host") {
      return "disk-2";
    }
    return undefined;
  }, [icon, type]);
  const shouldRenderStateIcon = type === "host" || Boolean(state);

  const content = (
    <div
      className={style.treeTitleContainer}
      data-key={itemKey}
      data-type={type}
    >
      <div className={style.titlePart}>
        <div style={{ flex: "none" }} title="">
          {type === "cluster" && renderIconType ? (
            <Icon size={16} type={renderIconType as never} />
          ) : shouldRenderStateIcon ? (
            <IconState
              color={getNeutralColor("light", 400) as never}
              resourceKey={renderIconType as never}
              size={16}
              state={renderState as never}
            />
          ) : renderIconType ? (
            <Icon size={16} type={renderIconType as never} />
          ) : null}
        </div>
        <div className={style.title}>
          {isString(title) ? (
            <Text ellipsis title={title} value={title} />
          ) : (
            title
          )}
        </div>
      </div>
      {extra}
    </div>
  );

  return disabled && tooltip ? (
    <Tooltip title={tooltip}>{content}</Tooltip>
  ) : (
    content
  );
};

export default TreeNodeTitle;
