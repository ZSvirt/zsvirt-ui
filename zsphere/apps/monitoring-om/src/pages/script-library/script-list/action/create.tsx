import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import { ImagePlatform, ScriptType } from "@zstack/zsphere-types";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { CreateScriptPayload } from "@zstack/zsphere-types/graphql";
import * as _ from "lodash-es";
import React, { useCallback, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import { base64Encode } from "../../../utils";
import BasicConfig from "./basic-config";
import { createScriptSchema, type CreateScriptFormValues } from "./schema";

const createScript = gql`
  mutation createScript($input: CreateScriptInput!) {
    createScript(input: $input) {
      actionId
    }
  }
`;

const Action: React.FC<IActionWrapperProps<any>> = ({
  visible,
  setVisible,
  selectedList: _selectedList,
  setSelectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const defaultValues = useMemo<CreateScriptFormValues>(
    () => ({
      name: "",
      description: "",
      platform: ImagePlatform.Linux,
      scriptType: ScriptType.Shell,
      scriptTimeout: { number: 60, unit: "second" },
      scriptContent: "#!/bin/bash",
      renderParams: [],
    }),
    [],
  );
  const formSchema = useMemo(() => createScriptSchema(intl), [intl]);
  const form = useForm<CreateScriptFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const onOk = useCallback(
    (values: CreateScriptFormValues) => {
      const payload = _.cloneDeep(values);

      const {
        scriptTimeout: { number, unit },
        scriptContent,
        renderParams,
        ...param
      } = payload;

      let timeout = Number(number);
      switch (unit) {
        case "minute":
          timeout = Number(number) * 60;
          break;
        case "hour":
          timeout = Number(number) * 60 * 60;
          break;
      }

      const normalizedRenderParams = Array.isArray(renderParams)
        ? renderParams
        : [];

      const finalPayload: CreateScriptPayload = {
        scriptTimeout: timeout,
        ...(normalizedRenderParams.length > 0
          ? { renderParams: JSON.stringify(normalizedRenderParams) }
          : undefined),
        encodingType: "Base64",
        scriptContent: base64Encode(
          scriptContent?.replace(
            /\r?\n/g,
            param?.platform === ImagePlatform.Linux ? "\n" : "\r\n",
          ),
        ),
        ...param,
      };

      doAction({
        mutation: createScript,
        payload: finalPayload,
        name: intl.formatMessage({
          id: "create.script",
          defaultMessage: "Create Script",
        }),
        total: 1,
        type: "Script",
        onFinish: () => {
          setSelectedList?.([]);
          setVisible(false);
        },
      });
    },
    [doAction, intl, setSelectedList, setVisible],
  );

  return (
    <DialogForm
      form={dialogForm}
      title={intl.formatMessage({
        id: "create.script",
        defaultMessage: "Create Script",
      })}
      visible={visible}
      setVisible={setVisible}
      widthClassName="w-250"
      onOk={onOk}
      onCancel={() => {
        form.reset(defaultValues);
        setVisible(false);
      }}
    >
      <Form {...form}>
        <BasicConfig form={form} />
      </Form>
    </DialogForm>
  );
};

export default Action;
