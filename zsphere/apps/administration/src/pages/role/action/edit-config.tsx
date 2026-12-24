import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { getMenuTree } from "@zstack/zsphere-config";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { ZsvRole as IZsvRole } from "@zstack/zsphere-types/graphql";
import { forEach as _forEach } from "lodash-es";
import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { updateRoleConfig } from "../../../gql/role.gql";
import AuthConfig from "../create/auth-config";
import BasicConfig from "../create/basic-config";
import { collectFilteredMenuTreeKeys } from "../create/collect-default-checked-keys";
import { usePrivilegeBuilder } from "../hooks/use-ui-privilege/use-privilege-builder";
import { useRoleFilterConfig } from "../hooks/use-ui-privilege/use-role-filter-config";
import { transformUiPrivilege } from "../utils";
import { createRoleConfigSchema, type RoleConfigFormValues } from "./schema";

interface IProps {
  refetch?: any;
  visible: boolean;
  setVisible: (visible: boolean) => void;
  selectedList: IZsvRole[];
  setSelectedList?: any;
  position?: string;
  view?: string;
}

const Action: React.FC<IProps> = ({
  refetch,
  visible,
  selectedList,
  setSelectedList,
  setVisible,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const { buildPrivilegeMap } = usePrivilegeBuilder();
  const current = useMemo(() => selectedList?.[0], [selectedList]);
  const uiPrivilege = useMemo(
    () => JSON.parse(current?.uiPrivilege || "{}"),
    [current?.uiPrivilege],
  );
  const rolePrivilegeTemplate = useMemo(
    () =>
      buildPrivilegeMap({
        roleUuid: current?.uuid ?? "",
        isSodOrViewer: false,
      }),
    [buildPrivilegeMap, current?.uuid],
  );
  const menu = useMemo(() => getMenuTree("root", intl), [intl]);
  const { filteredMenuKeys } = useRoleFilterConfig(current);
  const filteredCheckedKeys = useMemo(
    () => collectFilteredMenuTreeKeys(menu, filteredMenuKeys),
    [menu, filteredMenuKeys],
  );
  const filteredCheckedKeySet = useMemo(
    () => new Set(filteredCheckedKeys),
    [filteredCheckedKeys],
  );

  const defaultValues = useMemo<RoleConfigFormValues>(() => {
    const checkedKeys: string[] = [];
    const uiPrivilegeCopy = structuredClone(rolePrivilegeTemplate);

    _forEach(uiPrivilegeCopy, (value, key) => {
      if (uiPrivilege[key] && !filteredCheckedKeySet.has(key)) {
        checkedKeys.push(key);
      }
      value.views = value.views.map((view) => ({
        ...view,
        selected: !!(
          uiPrivilege[key] && uiPrivilege[key].views.includes(view.key)
        ),
      }));
      value.actions = value.actions.map((action) => ({
        ...action,
        selected: !!(
          uiPrivilege[key] && uiPrivilege[key].actions.includes(action.key)
        ),
      }));
    });

    return {
      name: current?.name ?? "",
      description: current?.description ?? "",
      uiPrivilege: {
        uiPrivilege: uiPrivilegeCopy,
        checkedKeys,
      },
    };
  }, [
    current?.description,
    current?.name,
    rolePrivilegeTemplate,
    uiPrivilege,
    filteredCheckedKeySet,
  ]);
  const formSchema = useMemo(() => createRoleConfigSchema(intl), [intl]);
  const form = useForm<RoleConfigFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onChange",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const onOk = (values: RoleConfigFormValues) => {
    const payload = {
      ...values,
      uiPrivilege: transformUiPrivilege(
        values?.uiPrivilege,
        filteredCheckedKeys,
      ),
      uuid: current?.uuid,
    };
    doAction({
      mutation: updateRoleConfig,
      payload,
      type: "Role",
      name: intl.formatMessage({
        id: "edit.config",
        defaultMessage: "Modify Configuration",
      }),
      total: 1,
      onFinish: () => {
        refetch?.();
        setSelectedList?.([]);
      },
    });
  };

  return (
    <DialogForm
      widthClassName="w-150"
      title={intl.formatMessage({
        id: "edit.config",
        defaultMessage: "Modify Configuration",
      })}
      resourceName={selectedList?.[0]?.name}
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      onOk={onOk}
    >
      <Form {...form}>
        <BasicConfig form={form} />
        <AuthConfig form={form} />
      </Form>
    </DialogForm>
  );
};

export default Action;
