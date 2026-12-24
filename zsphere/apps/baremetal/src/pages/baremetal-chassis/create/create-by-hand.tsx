import { gql, useQuery } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Checkbox,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@zstack/design";
import {
  FieldStack,
  InputField,
  InputNumberField,
  InputPasswordField,
  RadioGroupField,
  SelectField,
  TextareaField,
  useDialogHookFormAdapter,
} from "@zstack/form";
import { ZSVForm } from "@zstack/zsphere-components";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { Op } from "@zstack/zsphere-types";
import type { BaremetalChassis } from "@zstack/zsphere-types/graphql";
import _ from "lodash-es";
import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useIntl } from "react-intl";
import ReactMarkdown from "react-markdown";

import { intToIp, ipToInt } from "../utils";
import {
  createBaremetalChassisManualSchema,
  type BaremetalChassisManualFormValues,
} from "./schema";

import style from "./style.module.less";

const CREATE_BAREMETAL_CHASSIS = gql`
  mutation createBaremetalChassis($input: CreateBaremetalChassisInput!) {
    createBaremetalChassis(input: $input) {
      actionId
    }
  }
`;

const INSPECT_BAREMETAL_CHASSIS = gql`
  mutation inspectBaremetalChassis($input: InspectBaremetalChassisInput!) {
    inspectBaremetalChassis(input: $input) {
      actionId
    }
  }
`;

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

FormCheckbox.displayName = "FormCheckbox";

export const initialValues = {
  type: "ip" as const,
  name: "",
  description: undefined,
  clusterUuid: "",
  ipmiAddress: "",
  ipmiPort: 623,
  ipmiUsername: "",
  ipmiPassword: "",
  restartAfterAdding: false,
};

const { Card } = ZSVForm;

const startIpItemStyle: React.CSSProperties = {
  display: "inline-block",
  marginBottom: 0,
};
const ipRangeSeparatorStyle: React.CSSProperties = {
  display: "inline-block",
  width: "24px",
  lineHeight: "32px",
  textAlign: "center",
};
const endIpItemStyle: React.CSSProperties = { display: "inline-block" };

const QUERY_BAREMETAL_CLUSTER_LIST = gql`
  query queryClusterList(
    $conditions: [Condition!]
    $extraConditions: [Condition!]
    $start: Int
    $limit: Int
    $sortBy: String
    $sortDirection: SortDirectionValidValues
  ) {
    clusterList(
      conditions: $conditions
      extraConditions: $extraConditions
      start: $start
      limit: $limit
      sortBy: $sortBy
      sortDirection: $sortDirection
      replyWithCount: true
    ) {
      list {
        uuid
        name
      }
    }
  }
`;

const transformManualAddData = ({
  type = "",
  data = {},
}: {
  type: string;
  data: any;
}) => {
  const newData = _.cloneDeep(data);

  _.unset(newData, "type");

  if (type === "ip") {
    return [
      {
        ...newData,
      },
    ];
  }

  const startIpmiAddress = _.get(newData, "startIpmiAddress");
  const endIpmiAddress = _.get(newData, "endIpmiAddress");

  const startIPInt = ipToInt(startIpmiAddress);
  const endIPInt = ipToInt(endIpmiAddress);

  const count = endIPInt - startIPInt;
  const baseName = _.replace(_.get(newData, "name", ""), /-\d+$/, "");

  const rest = _.omit(newData, ["startIpmiAddress", "endIpmiAddress"]);

  return _.times(count + 1, (i) => ({
    ...rest,
    name: `${baseName}-${i}`,
    ipmiAddress: intToIp(startIPInt + i),
  }));
};

const Action: React.FC<IActionWrapperProps<BaremetalChassis>> = ({
  visible,
  setVisible,
  selectedList: _selectedList,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const formSchema = useMemo(
    () => createBaremetalChassisManualSchema(intl),
    [intl],
  );
  const form = useForm<BaremetalChassisManualFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialValues,
    mode: "onChange",
  });
  const dialogForm = useDialogHookFormAdapter(form, initialValues);
  const addType = form.watch("type");

  useEffect(() => {
    if (addType === "ip") {
      form.resetField("startIpmiAddress");
      form.resetField("endIpmiAddress");
      return;
    }
    form.resetField("ipmiAddress");
  }, [addType, form]);

  const onOk = (values: BaremetalChassisManualFormValues) => {
    try {
      const payload = transformManualAddData({
        type: values?.type,
        data: values,
      });

      const restartAfterAddingUuids: string[] = [];

      doAction({
        mutation: CREATE_BAREMETAL_CHASSIS,
        payload,
        name: intl.formatMessage({
          id: "add.baremetalChassis",
          defaultMessage: "Add Bare Metal Chassis",
        }),
        total: payload.length,
        type: "BaremetalChassis",
        forceRunCallback: true,
        onProgress(result) {
          const uuid = result?.inventory?.uuid;

          if (!uuid || !values?.restartAfterAdding) {
            return;
          }

          restartAfterAddingUuids.push(uuid);
        },
        onFinish() {
          const total = restartAfterAddingUuids.length;

          if (!total) {
            return;
          }

          const restartAfterAddingPayload = restartAfterAddingUuids.map(
            (item) => ({
              uuid: item,
            }),
          );

          doAction({
            mutation: INSPECT_BAREMETAL_CHASSIS,
            payload: restartAfterAddingPayload,
            name: intl.formatMessage({
              id: "provision.baremetalChassis",
              defaultMessage: "Deploy Bare Metal Chassis",
            }),
            total,
            type: "BaremetalChassis",
          });
        },
      });
    } catch (err) {
      console.error(err);
    }
    setVisible(false);
  };

  const clusterDefaultQuery = useMemo(() => {
    return {
      conditions: [
        { key: "hypervisorType", op: Op.eq, value: "baremetal" },
        { key: "state", op: Op.eq, value: "Enabled" },
      ],
    };
  }, []);

  const { data } = useQuery(QUERY_BAREMETAL_CLUSTER_LIST, {
    variables: {
      ...clusterDefaultQuery,
    },
    fetchPolicy: "no-cache",
  });

  const clusterListMemo = useMemo(() => {
    return data?.clusterList?.list?.map((it: any) => {
      return {
        label: it.name,
        value: it.uuid,
      };
    });
  }, [data]);

  return (
    <DialogForm
      title={intl.formatMessage({
        id: "baremetalChassis.modal.title.add",
        defaultMessage: "Add Bare Metal Chassis",
      })}
      form={dialogForm}
      visible={visible}
      setVisible={setVisible}
      onOk={onOk}
    >
      <Form {...form}>
        <Card
          title={intl.formatMessage({
            id: "basic.info",
            defaultMessage: "Basic Info",
          })}
        >
          <FieldStack>
            <InputField
              form={form}
              label={intl.formatMessage({ id: "name", defaultMessage: "Name" })}
              labelTooltip={intl.formatMessage({
                id: "global.field.name.hover",
                defaultMessage: "Names must be 1-128 characters in length and can contain Chinese characters, letters, digits, hyphens (\"-\"), underscores (\"_\"), periods (\".\"), parenthesis (\"()\"), colons (\":\"), and plus signs (\"+\").",
              })}
              name="name"
              required
              size="m"
            />

            <TextareaField
              form={form}
              label={intl.formatMessage({
                id: "description",
                defaultMessage: "Description",
              })}
              name="description"
              rows={4}
              limit={256}
              size="m"
            />

            <SelectField
              form={form}
              label={intl.formatMessage({
                id: "baremetalCluster",
                defaultMessage: "Bare Metal Cluster",
              })}
              name="clusterUuid"
              required
              options={clusterListMemo ?? []}
              className="width-320"
            />
          </FieldStack>
        </Card>

        <Card
          title={intl.formatMessage({
            id: "config.info",
            defaultMessage: "Configurations",
          })}
          className={style.configCard}
        >
          <FieldStack>
            <RadioGroupField
              form={form}
              label={intl.formatMessage({
                id: "add.method",
                defaultMessage: "Addition Method",
              })}
              name="type"
              options={[
                {
                  value: "ip",
                  label: intl.formatMessage({
                    id: "ipmiAddress",
                    defaultMessage: "IPMI Address",
                  }),
                },
                {
                  value: "range",
                  label: intl.formatMessage({
                    id: "ipmiAddressRange",
                    defaultMessage: "IPMI Range",
                  }),
                },
              ]}
            />

            {addType === "ip" ? (
              <InputField
                form={form}
                label={intl.formatMessage({
                  id: "ipmi.address",
                  defaultMessage: "IPMI Address",
                })}
                labelTooltip={intl.formatMessage({
                  id: "bareMetalNode.field.ipmi.address.tooltip",
                  defaultMessage: "Example: 192.168.0.1",
                })}
                name="ipmiAddress"
                required
                size="m"
              />
            ) : null}

            {addType === "range" ? (
              <FormItem className="flex flex-row gap-2">
                <FormLabel
                  required
                  className="mt-[5px] flex"
                  info={intl.formatMessage({
                    id: "bareMetalNode.field.ipmi.address.start.ip.tooltip",
                    defaultMessage: "Example: 192.168.0.100",
                  })}
                >
                  {intl.formatMessage({
                    id: "ipmi.address.range",
                    defaultMessage: "IPMI Range",
                  })}
                </FormLabel>
                <div className="flex flex-col">
                  <div className="flex">
                    <FormField
                      control={form.control}
                      name="startIpmiAddress"
                      rules={{ deps: ["endIpmiAddress"] }}
                      render={({ field }) => (
                        <div style={startIpItemStyle}>
                          <FormControl>
                            <Input {...field} className="width-160" />
                          </FormControl>
                          <FormMessage />
                        </div>
                      )}
                    />
                    <span style={ipRangeSeparatorStyle}>-</span>
                    <FormField
                      control={form.control}
                      name="endIpmiAddress"
                      render={({ field }) => (
                        <div style={endIpItemStyle}>
                          <FormControl>
                            <Input {...field} className="width-160" />
                          </FormControl>
                          <FormMessage />
                        </div>
                      )}
                    />
                  </div>
                </div>
              </FormItem>
            ) : null}

            <InputNumberField
              form={form}
              label={intl.formatMessage({ id: "port", defaultMessage: "Port" })}
              name="ipmiPort"
              required
              controls={false}
              max={9007199254740991}
              className="width-80"
            />

            <InputField
              form={form}
              label={intl.formatMessage({
                id: "username",
                defaultMessage: "Username",
              })}
              name="ipmiUsername"
              required
              size="m"
            />

            <InputPasswordField
              form={form}
              label={intl.formatMessage({
                id: "password",
                defaultMessage: "Password",
              })}
              name="ipmiPassword"
              required
              size="m"
            />

            <FormField
              control={form.control}
              name="restartAfterAdding"
              render={({ field }) => (
                <FormItem className="flex flex-row gap-2">
                  <FormLabel
                    className="mt-[5px] flex"
                    info={
                      <ReactMarkdown>
                        {intl.formatMessage({
                          id: "baremetalChassis.field.restart.baremetalChassis.tooltip",
                          defaultMessage: `### Reboot Bare Metal Chassis

1. Selecting this checkbox to reboot the bare metal chassis and automatically collect hardware information.
2. Unselected by default. You need to manually reboot the bare metal chassis to collect hardware information.`,
                        })}
                      </ReactMarkdown>
                    }
                  >
                    {intl.formatMessage({
                      id: "restart.baremetalChassis",
                      defaultMessage: "Reboot Bare Metal Chassis",
                    })}
                  </FormLabel>
                  <div className="flex h-8 items-center">
                    <FormControl>
                      <FormCheckbox
                        checked={field.value}
                        onChange={field.onChange}
                        label={intl.formatMessage({
                          id: "baremetalChassis.field.restart.baremetalChassis.checkbox.content",
                          defaultMessage: "Reboot bare metal chassis to obtain hardware information",
                        })}
                      />
                    </FormControl>
                  </div>
                </FormItem>
              )}
            />
          </FieldStack>
        </Card>
      </Form>
    </DialogForm>
  );
};

export default Action;
