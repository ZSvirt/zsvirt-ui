import { Alert } from "@zstack/design";
import { useIntl } from "react-intl";

import styles from "./style.module.less";

export default function UnmanagedLunWarning() {
  const intl = useIntl();
  return (
    <Alert variant="warning" role="alert" className={styles.warning}>
      {intl.formatMessage({
        id: "san.lun.unmanaged.warning",
        defaultMessage:
          "该 LUN 设备仅为操作系统扫描发现的磁盘，未纳入平台存储目标中的 iSCSI 存储、FC 存储或 NVMe 存储管理。平台无法保证该设备的生命周期管理及相关操作的安全性，请确认设备可用于挂载，且不会影响现有业务或数据后再继续操作。",
      })}
    </Alert>
  );
}
