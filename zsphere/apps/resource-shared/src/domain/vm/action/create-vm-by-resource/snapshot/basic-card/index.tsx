import { Checkbox, Tooltip } from "@zstack/design";
import {
  InputNumber,
  ZSVForm,
  InputDebounce,
  Switch,
} from "@zstack/zsphere-components";
import { Form } from "@zstack/zsphere-components";
import { useValidator } from "@zstack/zsphere-hooks";
import { ResourceQueryType } from "@zstack/zsphere-types";
import React, { useEffect, useMemo } from "react";
import { useIntl } from "react-intl";

const FormCheckbox = React.forwardRef<
  HTMLButtonElement,
  {
    checked?: boolean;
    onChange?: (checked: boolean) => void;
    label?: React.ReactNode;
    disabled?: boolean;
    className?: string;
  }
>(({ checked, onChange, label, ...rest }, ref) => {
  const id = React.useId();
  return (
    <div className="flex items-center">
      <Checkbox
        ref={ref}
        id={id}
        checked={checked}
        onCheckedChange={(val) => onChange?.(val === true)}
        {...rest}
      />
      {label && (
        <label
          htmlFor={id}
          className="cursor-pointer pl-2 text-sm !text-neutral-700"
        >
          {label}
        </label>
      )}
    </div>
  );
});
import Os from "../../bussiness-components/os";
import RunInPosition from "../../bussiness-components/run-position";
import ConfigProvider from "../../context";
import {
  enableDiskEncryptionForCurrentDisks,
  isVmEncryptionEnabled,
  useDefaultKeyProviderAvailable,
  useVmEncryptionUiText,
  VM_ENCRYPTION_INHERITED_FIELD,
  VM_ENCRYPTION_FIELD,
} from "../../encryption-ui";
import { getZoneUuidBySource } from "../../utils";

import styles from "./style.module.less";

interface IProps {
  form: any;
  source?: any;
}

const { Item } = Form;

export const fieldsNeedsValidateInBasic = ["name", "count"];

const BasicPart: React.FC<IProps> = ({ form, source }) => {
  const intl = useIntl();
  const { available: hasDefaultKeyProvider } = useDefaultKeyProviderAvailable();
  const encryptionText = useVmEncryptionUiText();
  const isForcedEncryption = isVmEncryptionEnabled(source);
  const vmEncryptionDisabled = isForcedEncryption || !hasDefaultKeyProvider;
  const vmEncryptionDisabledReason = isForcedEncryption
    ? encryptionText.snapshotVmInherited
    : !hasDefaultKeyProvider
      ? encryptionText.defaultKeyProviderUnavailable
      : undefined;

  const { isRequired, numberRange, commonNameRules, validatorUniqName } =
    useValidator(intl);

  const zoneUuid = useMemo(() => {
    return getZoneUuidBySource(source);
  }, [source]);

  useEffect(() => {
    if (isForcedEncryption) {
      form.setFieldsValue({
        [VM_ENCRYPTION_FIELD]: true,
        [VM_ENCRYPTION_INHERITED_FIELD]: true,
      });
    } else {
      form.setFieldsValue({ [VM_ENCRYPTION_INHERITED_FIELD]: false });
    }
  }, [form, isForcedEncryption]);

  return (
    <ZSVForm.Card
      title={intl.formatMessage({
        id: "basic.info",
        defaultMessage: "Basic Info",
      })}
    >
      <Item
        label={intl.formatMessage({ id: "name", defaultMessage: "Name" })}
        name="name"
        rules={[
          ...commonNameRules,
          validatorUniqName(
            ResourceQueryType.VmInstance,
            source?.__typename === "VmInstance" ? source?.name : undefined,
            intl.formatMessage({
              id: "vm.field.name.validator.duplicate",
              defaultMessage: "This name is already in use. Enter a different name.",
            }),
            true,
          ),
        ]}
      >
        <InputDebounce className={styles.baseFormItem} />
      </Item>

      <Item
        label={intl.formatMessage({
          id: "virtualization.create.instance.count",
          defaultMessage: "Quantity",
        })}
        name="count"
        rules={[isRequired(), numberRange(1, 2000)]}
      >
        <InputNumber
          max={2000}
          className={styles.baseFormItemNumber}
          disabled
        />
      </Item>

      {/* //选择运行位置 */}
      <RunInPosition form={form} zoneUuid={zoneUuid} source={source} />

      {/* //选择系统 */}
      {/* ZSV-9491 */}
      <ConfigProvider disabled>
        <Os form={form} source={source} />
      </ConfigProvider>

      <Item
        label={intl.formatMessage({
          id: "vm.encryption",
          defaultMessage: "虚拟机加密",
        })}
        icon="info"
        iconTooltip={encryptionText.vmTooltip}
        tooltip={vmEncryptionDisabledReason}
      >
        <Tooltip title={vmEncryptionDisabledReason}>
          <span style={{ display: "inline-block" }}>
            <Item name={VM_ENCRYPTION_FIELD} valuePropName="checked" noStyle>
              <Switch
                disabled={vmEncryptionDisabled}
                onChange={(checked: boolean) => {
                  if (checked) {
                    form.setFieldsValue({
                      [VM_ENCRYPTION_INHERITED_FIELD]: false,
                    });
                    enableDiskEncryptionForCurrentDisks(form);
                  }
                }}
              />
            </Item>
          </span>
        </Tooltip>
      </Item>

      <Item
        label={intl.formatMessage({
          id: "virtualization.create.instance.poweron",
          defaultMessage: "Power Status",
        })}
        name="strategy"
        valuePropName="checked"
        style={{ marginBottom: "20px" }}
      >
        <FormCheckbox
          label={intl.formatMessage({
            id: "virtualization.create.instance.poweron.checkbox.description",
            defaultMessage: "Power on after creation",
          })}
        />
      </Item>
    </ZSVForm.Card>
  );
};

export default React.memo(BasicPart);
