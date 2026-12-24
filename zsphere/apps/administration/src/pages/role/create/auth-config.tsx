import { ZSVForm } from "@zstack/zsphere-components";
import { getMenuTree } from "@zstack/zsphere-config";
import React, { useMemo } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useIntl } from "react-intl";

import type { RoleConfigFormValues } from "../action/schema";
import PrivilegeTree from "../components/privilege-tree";

import styles from "./style.module.less";

const { Card } = ZSVForm;

interface IAuthConfigProps {
  form: UseFormReturn<RoleConfigFormValues>;
}

const AuthConfig: React.FC<IAuthConfigProps> = ({ form }) => {
  const intl = useIntl();
  const menu = useMemo(() => getMenuTree("root", intl), [intl]);

  return (
    <Card
      title={intl.formatMessage({
        id: "auth.config",
        defaultMessage: "Permission Configuration",
      })}
    >
      <div className={styles.card}>
        <Controller
          control={form.control}
          name="uiPrivilege"
          render={({ field }) => (
            <PrivilegeTree
              treeStruct={menu}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </div>
    </Card>
  );
};

export default AuthConfig;
