"use client";

import { Tooltip } from "@zstack/design";
import { useTime } from "@zstack/hooks";
import { Illustration } from "@zstack/zsphere-illustration";
import React, { useMemo } from "react";
import { useIntl } from "react-intl";

export interface EncryptionResourceLike {
  hasEncryptionResource?: boolean | null;
  keyLastOpDate?: string | null;
}

export interface ResourceEncryptionStatusIconProps extends Omit<
  React.HTMLAttributes<HTMLSpanElement>,
  "children" | "resource"
> {
  resource?: EncryptionResourceLike | null;
  size?: number;
}

export function isEncryptionProtected(
  resource?: EncryptionResourceLike | null,
): boolean {
  return resource?.hasEncryptionResource === true;
}

export const ResourceEncryptionStatusIcon: React.FC<
  ResourceEncryptionStatusIconProps
> = ({ resource, size = 16, style, ...rest }) => {
  const intl = useIntl();
  const { getServerTime } = useTime();

  const visible = isEncryptionProtected(resource);
  const date = resource?.keyLastOpDate;
  const formattedDate = useMemo(() => {
    if (!date) return "--";
    return getServerTime(date).format("YYYY-MM-DD HH:mm:ss");
  }, [date, getServerTime]);

  if (!visible) return null;

  return (
    <Tooltip
      title={
        <div
          style={{
            fontSize: 12,
            lineHeight: "18px",
            whiteSpace: "nowrap",
          }}
        >
          <div>
            {intl.formatMessage({
              id: "encryption.protection.active",
              defaultMessage: "加密保护中",
            })}
          </div>
          <div>
            {intl.formatMessage({
              id: "encryption.key.last.update.time",
              defaultMessage: "密钥更新时间",
            })}
            ：{formattedDate}
          </div>
        </div>
      }
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          width: size,
          height: size,
          lineHeight: 0,
          verticalAlign: "middle",
          cursor: "pointer",
          ...style,
        }}
        {...rest}
      >
        <Illustration type="icon-shield-1-fill" alt="" size={size} />
      </span>
    </Tooltip>
  );
};

ResourceEncryptionStatusIcon.displayName = "ResourceEncryptionStatusIcon";

export default ResourceEncryptionStatusIcon;
