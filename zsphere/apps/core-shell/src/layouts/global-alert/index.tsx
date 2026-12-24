import React, { memo } from "react";

import AlertSwitch from "./alert-switch";
import useHttpsCertAlert from "./use-https-cert-alert";

import style from "./style.module.less";

const VirtualizationGlobalAlert: React.FC = () => {
  const { certAlerts } = useHttpsCertAlert();

  if (certAlerts.length === 0) {
    return null;
  }

  return (
    <div className={style.licenseBanner}>
      <AlertSwitch messages={certAlerts} />
    </div>
  );
};

export default memo(VirtualizationGlobalAlert);
