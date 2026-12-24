import { gql, useLazyQuery } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Steps,
  Text,
} from "@zstack/design";
import { FieldStack, InputPasswordField } from "@zstack/form";
import { useTime } from "@zstack/hooks";
import { Icon } from "@zstack/icon";
import { Upload } from "@zstack/zsphere-components";
import { DialogBase } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps, Item } from "@zstack/zsphere-types";
import React, { useEffect, useMemo, useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createRecoverKmsProviderSchema,
  type RecoverKmsProviderValues,
} from "./schema";

import style from "../style.module.less";

const parseNkpRestore = gql`
  query parseNkpRestore($contentBase64: String!, $password: String) {
    parseNkpRestore(contentBase64: $contentBase64, password: $password) {
      restoreInfo {
        name
        backupTime
      }
      code
      reason
    }
  }
`;

const restoreNkp = gql`
  mutation restoreNkp($input: RestoreNkpInput!) {
    restoreNkp(input: $input) {
      actionId
    }
  }
`;

const Recover: React.FC<IActionWrapperProps<Item>> = ({
  visible,
  setVisible,
}) => {
  const intl = useIntl();
  const doAction = useAction();
  const [queryParseNkpRestore, { data: parsedData }] =
    useLazyQuery(parseNkpRestore);
  const { getServerTime } = useTime();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const contentRef = useRef("");
  const defaultValues = useMemo<RecoverKmsProviderValues>(
    () => ({
      backupFile: undefined as unknown as File,
      password: "",
    }),
    [],
  );
  const formSchema = useMemo(
    () => createRecoverKmsProviderSchema(intl),
    [intl],
  );
  const form = useForm<RecoverKmsProviderValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });

  useEffect(() => {
    if (visible) {
      setLoading(false);
      setCurrentStep(0);
      form.reset(defaultValues);
      contentRef.current = "";
    }
  }, [defaultValues, form, visible]);

  const readFile = (file: File) => {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(String(reader.result));
      };
      reader.onerror = () => {
        reject(reader.error);
      };
      reader.readAsText(file);
    });
  };

  const onNext = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      return;
    }

    let code = "";
    setLoading(true);
    try {
      const values = form.getValues();
      const text = await readFile(values.backupFile);
      contentRef.current = text;
      const payload: Record<string, string> = {
        contentBase64: text,
      };
      if (values.password) {
        payload.password = values.password;
      }
      const result = await queryParseNkpRestore({
        variables: payload,
        fetchPolicy: "no-cache",
      });
      code = result?.data?.parseNkpRestore?.code as string;
    } catch {
      code = "KP.1001";
    }
    setLoading(false);
    if (code === "KP.1000") {
      setCurrentStep(1);
      form.clearErrors(["backupFile", "password"]);
    } else if (code === "KP.1604") {
      form.setError("password", {
        type: "server",
        message: intl.formatMessage({
          id: "restore.nkp.validator.wrong.password",
          defaultMessage: "Password verification failed.",
        }),
      });
      form.clearErrors("backupFile");
    } else if (code === "KP.1900") {
      form.setError("backupFile", {
        type: "server",
        message: intl.formatMessage({
          id: "restore.nkp.validator.name.duplicate",
          defaultMessage: "A key provider with the same name already exists on the platform.",
        }),
      });
      form.clearErrors("password");
    } else {
      form.setError("backupFile", {
        type: "server",
        message: intl.formatMessage({
          id: "restore.nkp.validator.parse.error",
          defaultMessage: "The selected file cannot be parsed.",
        }),
      });
      form.clearErrors("password");
    }
  };

  const onOk = () => {
    setVisible(false);
    const payload: Record<string, string> = {
      contentBase64: contentRef.current,
    };
    const { password } = form.getValues();
    if (password) {
      payload.password = password;
    }
    doAction({
      mutation: restoreNkp,
      payload,
      name: intl.formatMessage({
        id: "recover.kmsProvider",
        defaultMessage: "Restore Key Provider",
      }),
      total: 1,
      type: "KmsProvider",
    });
  };

  const footer = (
    <div style={{ display: "flex", alignItems: "center" }} className="gap-2">
      <Button variant="subtle" onClick={() => setVisible(false)}>
        {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
      </Button>
      {currentStep > 0 && (
        <Button
          variant="secondary"
          onClick={() => setCurrentStep((value) => value - 1)}
        >
          <Icon style={{ marginRight: 4 }} type="arrow-ios-left" />
          {intl.formatMessage({ id: "previous", defaultMessage: "Back" })}
        </Button>
      )}
      {currentStep < 1 ? (
        <Button
          variant="primary"
          onClick={onNext}
          loading={loading}
          disabled={loading}
        >
          {intl.formatMessage({ id: "next", defaultMessage: "Next" })}
          <Icon style={{ marginLeft: 4 }} type="arrow-ios-right" />
        </Button>
      ) : (
        <Button variant="primary" onClick={onOk}>
          {intl.formatMessage({ id: "confirm", defaultMessage: "OK" })}
        </Button>
      )}
    </div>
  );

  return (
    <DialogBase
      visible={visible}
      setVisible={setVisible}
      title={intl.formatMessage({
        id: "recover.kmsProvider",
        defaultMessage: "Restore Key Provider",
      })}
      footer={footer}
      widthClassName="w-160"
    >
      <>
        <div className={style.stepsWrapper}>
          <Steps
            current={currentStep}
            progressDot
            direction="horizontal"
            items={[
              {
                title: intl.formatMessage({
                  id: "recover.upload.step",
                  defaultMessage: "Upload Backup File",
                }),
              },
              {
                title: intl.formatMessage({
                  id: "recover.confirm.step",
                  defaultMessage: "Restore",
                }),
              },
            ]}
          />
        </div>
        <div className={style.formSection}>
          <Form {...form}>
            <div style={{ display: currentStep === 0 ? "block" : "none" }}>
              <FieldStack>
                <FormField
                  control={form.control}
                  name="backupFile"
                  render={({ field }) => (
                    <FormItem className="flex flex-row gap-2">
                      <FormLabel required className="mt-[5px] flex">
                        {intl.formatMessage({
                          id: "upload.file",
                          defaultMessage: "Upload File",
                        })}
                      </FormLabel>
                      <div className="flex flex-col">
                        <FormControl>
                          <Upload.Select
                            value={field.value}
                            onChange={field.onChange}
                            className="width-320"
                            accept=".bak"
                          />
                        </FormControl>
                        <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />
                <InputPasswordField
                  form={form}
                  name="password"
                  label={intl.formatMessage({
                    id: "password",
                    defaultMessage: "Password",
                  })}
                  hint={intl.formatMessage({
                    id: "restore.nkp.field.password.description",
                    defaultMessage: "If the backup file is password-protected, enter the password. Incorrect password will cause restoration to fail.",
                  })}
                  size="m"
                />
              </FieldStack>
            </div>
            <div style={{ display: currentStep === 1 ? "block" : "none" }}>
              <FieldStack>
                <FormItem className="flex flex-row gap-2">
                  <FormLabel className="mt-[5px] flex">
                    {intl.formatMessage({ id: "name", defaultMessage: "Name" })}
                  </FormLabel>
                  <Text>
                    {parsedData?.parseNkpRestore?.restoreInfo?.name || "-"}
                  </Text>
                </FormItem>
                <FormItem className="flex flex-row gap-2">
                  <FormLabel className="mt-[5px] flex">
                    {intl.formatMessage({
                      id: "nkp.backup.time",
                      defaultMessage: "Backup Time",
                    })}
                  </FormLabel>
                  <Text>
                    {parsedData?.parseNkpRestore?.restoreInfo?.backupTime
                      ? getServerTime(
                          parsedData.parseNkpRestore.restoreInfo.backupTime,
                        ).format("YYYY-MM-DD HH:mm:ss")
                      : "-"}
                  </Text>
                </FormItem>
              </FieldStack>
            </div>
          </Form>
        </div>
      </>
    </DialogBase>
  );
};

export default Recover;
