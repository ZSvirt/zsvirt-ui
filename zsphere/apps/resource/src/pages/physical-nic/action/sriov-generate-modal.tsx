import { gql } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
  InputNumber,
} from "@zstack/design";
import { useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import type { PhysicalNic } from "@zstack/zsphere-types/graphql";
import { Slider } from "antd";
import React, { useState, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import {
  createPhysicalNicSriovGenerateSchema,
  type PhysicalNicSriovGenerateFormValues,
} from "./schema";

const generateSriovPciDevices = gql`
  mutation generateSriovPciDevices($input: GenerateSriovPciDeviceInput!) {
    generateSriovPciDevices(input: $input) {
      actionId
    }
  }
`;

const SriovGenerateAction: React.FC<IActionWrapperProps<PhysicalNic>> = ({
  refetch,
  visible,
  selectedList,
  setSelectedList,
  setVisible,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const [marks, setMarks] = useState<{ [key: number]: string }>();

  const maxPartNum = useMemo(() => {
    return selectedList?.[0]?.pciDevice?.physicalNicDeviceMaxPartNum ?? 10;
  }, [selectedList]);
  const defaultValues = useMemo<PhysicalNicSriovGenerateFormValues>(
    () => ({
      virtPartNum: maxPartNum,
    }),
    [maxPartNum],
  );
  const formSchema = useMemo(
    () => createPhysicalNicSriovGenerateSchema(intl, maxPartNum),
    [intl, maxPartNum],
  );
  const form = useForm<PhysicalNicSriovGenerateFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const virtPartNum = form.watch("virtPartNum");

  useEffect(() => {
    const middNum: number = Math.round(maxPartNum / 2);
    setMarks({
      1: "1",
      [middNum]: String(middNum),
      [maxPartNum]: String(maxPartNum),
    });
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, maxPartNum, visible]);

  const setVirtPartNum = (value: number | "") => {
    form.setValue("virtPartNum", value, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  };

  const onOk = (values: PhysicalNicSriovGenerateFormValues) => {
    const payload = {
      virtPartNum: Number(values.virtPartNum),
      pciDeviceUuid: selectedList![0].pciDevice?.uuid,
    };
    doAction({
      mutation: generateSriovPciDevices,
      payload,
      name: intl.formatMessage({
        id: "sriovGenerate",
        defaultMessage: "SR-IOV",
      }),
      total: selectedList.length,
      type: "physicalNic",
      onFinish: () => {
        refetch?.();
      },
    });
    setSelectedList?.([]);
  };

  return (
    <DialogForm
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      alertType="warning"
      alertMessage={intl.formatMessage({
        id: "physicalNic.modal.title.sriovGenerate.alert.warn",
        defaultMessage:
          "Physical NICs will be virtualized into the specified number of vNICs. Please exercise caution.",
      })}
      onOk={onOk}
      title={intl.formatMessage({
        id: "physicalNic.modal.title.sriovGenerate",
        defaultMessage: "SR-IOV",
      })}
    >
      <Form {...form}>
        <FormField
          control={form.control}
          name="virtPartNum"
          render={({ field }) => (
            <FormItem>
              <div className="flex justify-center">
                <div className="w-1/2">
                  <Slider
                    marks={marks}
                    min={1}
                    max={maxPartNum}
                    onChange={(value) =>
                      setVirtPartNum(
                        Array.isArray(value) ? (value[0] ?? "") : value,
                      )
                    }
                    value={typeof virtPartNum === "number" ? virtPartNum : 1}
                    defaultValue={maxPartNum}
                  />
                </div>
                <div className="w-[16.67%]">
                  <FormControl>
                    <InputNumber
                      name={field.name}
                      onBlur={field.onBlur}
                      min={1}
                      max={maxPartNum}
                      className="mx-4"
                      value={virtPartNum}
                      onValueChange={(value) => setVirtPartNum(value)}
                    />
                  </FormControl>
                </div>
              </div>
              <FormMessage role="alert" className="mx-auto w-2/3" />
            </FormItem>
          )}
        />
      </Form>
    </DialogForm>
  );
};

export default SriovGenerateAction;
