import { Text } from "@zstack/design";
import React from "react";
import { useIntl } from "react-intl";

import style from "./style.module.less";

interface IProps {
  form: any;
  source?: any;
}

const BackupInfo: React.FC<IProps> = ({ source }) => {
  const intl = useIntl();

  return (
    <div className={style.card}>
      <div className={style.title}>
        <div className={style.rect} />
        <div className={style.text}>
          {intl.formatMessage({
            id: "backup.info",
            defaultMessage: "Backup Info",
          })}
        </div>
      </div>
      <div className="mb-5 flex flex-row gap-2">
        <div className="box-border flex h-8 w-40 min-w-40 items-center text-sm text-neutral-600">
          {intl.formatMessage({
            id: "backup.data",
            defaultMessage: "Backup Data",
          })}
        </div>
        <div className="flex min-h-8 min-w-0 items-center">
          <Text>{source?.name}</Text>
        </div>
      </div>
    </div>
  );
};

export default React.memo(BackupInfo);
