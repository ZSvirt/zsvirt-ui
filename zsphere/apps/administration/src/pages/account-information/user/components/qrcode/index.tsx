import { Tooltip } from "@zstack/design";
import { Popover } from "antd";
import QRCode from "qrcode.react";
import React, { useMemo, useCallback } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useIntl } from "react-intl";

import styles from "./index.module.less";

interface IProps {
  value: string;
  title?: string;
  toolTipTitle?: string;
  placement?:
    | "topLeft"
    | "top"
    | "topRight"
    | "leftTop"
    | "leftBottom"
    | "rightTop"
    | "right"
    | "rightBottom"
    | "bottomLeft"
    | "bottom"
    | "bottomRight";
}

const QRC: React.FC<IProps> = ({ value, title, toolTipTitle, placement }) => {
  const intl = useIntl();

  const download = useCallback(() => {
    const container = document.createElement("div");
    container.hidden = true;
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      flushSync(() => root.render(<QRCode value={value} size={100} />));
      const canvas = container.querySelector("canvas");
      if (!canvas) {
        throw new Error("QR code canvas was not rendered");
      }
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = "QRCode";
      container.appendChild(link);
      link.click();
    } finally {
      root.unmount();
      container.remove();
    }
  }, [value]);

  const content = useMemo(() => {
    return (
      <div className={styles.zsvcontent}>
        <QRCode value={value} size={100} />
      </div>
    );
  }, [intl, value]);

  return (
    <span className={styles.zsvContainer}>
      {toolTipTitle ? (
        <Tooltip title={toolTipTitle}>
          <Popover
            overlayClassName={styles.overlayClassName}
            placement={placement ?? "bottom"}
            content={content}
            trigger="click"
          >
            <span>
              {title ? <span className={styles.title}>{title}</span> : ""}
            </span>
          </Popover>
        </Tooltip>
      ) : (
        <Popover
          overlayClassName={styles.overlayClassName}
          placement={placement ?? "bottom"}
          content={content}
          trigger="click"
        >
          <span>
            {title ? <span className={styles.title}>{title}</span> : ""}
          </span>
        </Popover>
      )}
      <div className={styles.download}>
        <span onClick={download}>
          {intl.formatMessage({ id: "download", defaultMessage: "下载" })}
        </span>
      </div>
    </span>
  );
};

export default QRC;
