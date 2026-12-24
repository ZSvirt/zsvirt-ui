import { Tooltip } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { Form, Switch } from "@zstack/zsphere-components";
import React from "react";
import { useIntl } from "react-intl";

import { useVmEncryptionUiText } from "../../../create/encryption-ui";

import styles from "../style.module.less";

interface MigrationEncryptionFieldProps {
  disabled?: boolean;
  alignWithCardTitle?: boolean;
}

const MigrationEncryptionField: React.FC<MigrationEncryptionFieldProps> = ({
  disabled = false,
  alignWithCardTitle = false,
}) => {
  const intl = useIntl();
  const encryptionText = useVmEncryptionUiText();

  const label = (
    <span className={styles.migrationEncryptionLabel}>
      <span className={styles.migrationEncryptionRect} aria-hidden="true" />
      <span>
        {intl.formatMessage({
          id: "migration.process.encryption",
          defaultMessage: "迁移过程加密",
        })}
      </span>
      <Tooltip title={encryptionText.migrationTooltip}>
        <span className={styles.migrationEncryptionInfo}>
          <Icon type="info" />
        </span>
      </Tooltip>
    </span>
  );

  const className = [
    styles.migrationEncryptionFormItem,
    alignWithCardTitle ? styles.migrationEncryptionFormItemAlignTitle : "",
  ]
    .filter(Boolean)
    .join(" ");

  const switchField = (
    <Form.Item name="migrationEncrypt" valuePropName="checked" noStyle>
      <Switch disabled={disabled} />
    </Form.Item>
  );

  return (
    <Form.Item label={label} className={className}>
      {disabled ? (
        <Tooltip
          placement="top"
          title={intl.formatMessage({
            id: "vm.migration.encryption.encrypted.vm.required",
            defaultMessage: "加密虚拟机迁移过程必须加密",
          })}
        >
          <span className={styles.migrationEncryptionSwitch}>
            {switchField}
          </span>
        </Tooltip>
      ) : (
        switchField
      )}
    </Form.Item>
  );
};

export default MigrationEncryptionField;
