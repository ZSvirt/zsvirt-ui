import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { getMenuTree } from "@zstack/zsphere-config";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { chunk as _chunk } from "lodash-es";
import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { createRole } from "../../../gql/role.gql";
import {
  createRoleConfigSchema,
  type RoleConfigFormValues,
} from "../action/schema";
import allApis from "../detail/api-auth/configures/apis.json";
import { usePrivilegeBuilder } from "../hooks/use-ui-privilege/use-privilege-builder";
import { useRoleFilterConfig } from "../hooks/use-ui-privilege/use-role-filter-config";
import { transformUiPrivilege } from "../utils";
import AuthConfig from "./auth-config";
import BasicConfig from "./basic-config";
import {
  collectDefaultCheckedKeys,
  collectFilteredMenuTreeKeys,
} from "./collect-default-checked-keys";

const CreateRole: React.FC<IActionWrapperProps<any>> = ({
  visible,
  setVisible,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const menu = useMemo(() => getMenuTree("root", intl), [intl]);
  const { buildPrivilegeMap } = usePrivilegeBuilder();
  const { filteredMenuKeys } = useRoleFilterConfig();
  const uiPrivilegeForRoleType = useMemo(
    () =>
      buildPrivilegeMap({
        roleUuid: "",
        isSodOrViewer: false,
      }),
    [buildPrivilegeMap],
  );

  const defaultValues = useMemo<RoleConfigFormValues>(() => {
    const privilegeWithDefaults = Object.fromEntries(
      Object.entries(uiPrivilegeForRoleType).map(([key, privilege]) => [
        key,
        {
          ...privilege,
          views: privilege.views.map((view) => ({ ...view, selected: true })),
          actions: privilege.actions.map((action) => ({
            ...action,
            selected: true,
          })),
        },
      ]),
    );

    return {
      name: "",
      description: "",
      uiPrivilege: {
        uiPrivilege: privilegeWithDefaults,
        checkedKeys: collectDefaultCheckedKeys(menu, filteredMenuKeys),
      },
    };
  }, [menu, filteredMenuKeys, uiPrivilegeForRoleType]);
  const filteredCheckedKeys = useMemo(
    () => collectFilteredMenuTreeKeys(menu, filteredMenuKeys),
    [menu, filteredMenuKeys],
  );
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

  const submitHandle = (data: RoleConfigFormValues) => {
    const _actions = _chunk(allApis, 500);
    const policies = _actions.map((apiList: any) => ({
      effect: "Allow",
      actions: apiList,
    }));

    const payload = {
      ...data,
      uiPrivilege: transformUiPrivilege(data?.uiPrivilege, filteredCheckedKeys),
      policies,
    };

    try {
      doAction({
        mutation: createRole,
        payload,
        name: intl.formatMessage({
          id: "virtualization.new.role",
          defaultMessage: "New Role",
        }),
        total: 1,
        type: "Role",
      });
    } catch (e) {
      console.error("创建失败", e);
    }
  };

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "virtualization.new.role.title",
        defaultMessage: "New Role",
      })}
      form={dialogForm}
      widthClassName="w-150"
      visible={visible}
      setVisible={setVisible}
      onOk={submitHandle}
      onCancel={() => setVisible(false)}
    >
      <Form {...form}>
        <BasicConfig form={form} />
        <AuthConfig form={form} />
      </Form>
    </DialogForm>
  );
};

export default CreateRole;
