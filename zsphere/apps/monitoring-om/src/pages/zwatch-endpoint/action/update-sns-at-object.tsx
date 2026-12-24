import { gql, useLazyQuery } from "@apollo/client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@zstack/design";
import { SelectField, useDialogHookFormAdapter } from "@zstack/form";
import { DialogForm } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { EndPointType, Op } from "@zstack/zsphere-types";
import type {
  FeiShuEndPoint,
  WeComEndPoint,
  DingTalkEndPoint,
  UpdateDingTalkMsgPayload,
  UpdateFeiShuMsgPayload,
  UpdateWeComMsgPayload,
  SNSDingTalkAtPerson,
  SNSFeiShuAtPerson,
  SNSWeComAtPerson,
} from "@zstack/zsphere-types/graphql";
import React, { useMemo, useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useIntl } from "react-intl";

import type { AtPersonType } from "../components";
import {
  AtPersonPhoneListField,
  AtPersonUserListField,
} from "../components/at-person-field-array";
import {
  createUpdateSNSObjectSchema,
  type UpdateSNSObjectFormValues,
} from "../sns-at-person-schema";

import style from "./style.module.less";

export type ComposedEndPoint =
  | FeiShuEndPoint
  | WeComEndPoint
  | DingTalkEndPoint;

type ComposedPayload =
  | UpdateFeiShuMsgPayload
  | UpdateWeComMsgPayload
  | UpdateDingTalkMsgPayload;
type FormValues = UpdateSNSObjectFormValues;

const refetchResourceTypeMap: Record<
  EndPointType.FeiShu | EndPointType.WeCom | EndPointType.DingTalk,
  "SNSDingTalkAtPerson" | "SNSFeiShuAtPerson" | "SNSWeComAtPerson"
> = {
  [EndPointType.FeiShu]: "SNSFeiShuAtPerson",
  [EndPointType.WeCom]: "SNSWeComAtPerson",
  [EndPointType.DingTalk]: "SNSDingTalkAtPerson",
};

const mutationMap: Record<
  EndPointType.FeiShu | EndPointType.WeCom | EndPointType.DingTalk,
  ReturnType<typeof gql>
> = {
  [EndPointType.FeiShu]: gql`
    mutation updateFeiShuMsg($input: UpdateFeiShuMsgInput!) {
      updateFeiShuMsg(input: $input) {
        actionId
      }
    }
  `,
  [EndPointType.WeCom]: gql`
    mutation updateWeComMsg($input: UpdateWeComMsgInput!) {
      updateWeComMsg(input: $input) {
        actionId
      }
    }
  `,
  [EndPointType.DingTalk]: gql`
    mutation updateDingTalkMsg($input: UpdateDingTalkMsgInput!) {
      updateDingTalkMsg(input: $input) {
        actionId
      }
    }
  `,
};

const queryMap = {
  [EndPointType.DingTalk]: gql`
    query querySNSDingTalkAtPersonList($conditions: [Condition!]) {
      querySNSDingTalkAtPersonList(conditions: $conditions) {
        list {
          uuid
          phoneNumber
          remark
        }
      }
    }
  `,
  [EndPointType.FeiShu]: gql`
    query querySNSFeiShuAtPersonList($conditions: [Condition!]) {
      querySNSFeiShuAtPersonList(conditions: $conditions) {
        list {
          uuid
          userId
          remark
        }
      }
    }
  `,
  [EndPointType.WeCom]: gql`
    query querySNSWeComAtPersonList($conditions: [Condition!]) {
      querySNSWeComAtPersonList(conditions: $conditions) {
        list {
          uuid
          userId
          remark
        }
      }
    }
  `,
};

const UpdateSNSObjectAction: React.FC<
  IActionWrapperProps<ComposedEndPoint>
> = ({ visible, setVisible, selectedList }) => {
  const intl = useIntl();
  const doAction = useAction();

  const selectedItem = useMemo(() => {
    return selectedList[0];
  }, [selectedList]);
  const objectOptions = useMemo(
    () => [
      {
        value: "none",
        label: intl.formatMessage({
          id: "zwatch.endpoint.no_specify",
          defaultMessage: "无",
        }),
      },
      {
        value: "atAll",
        label: intl.formatMessage({
          id: "zwatch.endpoint.atAll",
          defaultMessage: "@所有人",
        }),
      },
      {
        value: "atPerson",
        label: intl.formatMessage({
          id: "zwatch.endpoint.atPerson",
          defaultMessage: "@指定成员",
        }),
      },
    ],
    [intl],
  );

  const [
    getAtPersonList,
    { data: atPersonListData, refetch: refetchAtPersonList },
  ] = useLazyQuery(
    queryMap[
      (selectedItem?.type as keyof typeof queryMap) ?? EndPointType.DingTalk
    ],
  );

  useEffect(() => {
    if (!selectedItem?.uuid) {
      return;
    }
    getAtPersonList({
      variables: {
        conditions: [
          {
            key: "endpointUuid",
            op: Op.eq,
            value: selectedItem.uuid,
          },
        ],
      },
    });
  }, [getAtPersonList, selectedItem?.uuid]); // 右侧成员列表变化时，通知对象详情数据会变化，此时需拉最新数据，以更新表单值

  const defaultValues = useMemo<FormValues>(() => {
    const baseValues: FormValues = {
      updateDingTalk: {
        object: "none",
        atPersonList: [],
      },
      updateFeiShu: {
        object: "none",
        atPersonList: [],
      },
      updateWeCom: {
        object: "none",
        atPersonList: [],
      },
    };
    if (!selectedItem) {
      return baseValues;
    }

    const { atAll, type, atPersonList } = selectedItem;
    let objType: AtPersonType;

    if (atAll) {
      objType = "atAll";
    } else if (atPersonList?.length) {
      objType = "atPerson";
    } else {
      objType = "none";
    }

    switch (type) {
      case EndPointType.DingTalk:
        return {
          ...baseValues,
          updateDingTalk: {
            object: objType,
            atPersonList:
              atPersonListData?.querySNSDingTalkAtPersonList?.list?.map(
                (item: SNSDingTalkAtPerson) => {
                  const [areaCode = "+86", phoneNumber] =
                    item.phoneNumber?.split("-") || [];

                  return {
                    areaCode: areaCode.split("+")?.[1],
                    phoneNumber,
                    remark: item.remark ?? "",
                  };
                },
              ) ?? [],
          },
        };
      case EndPointType.FeiShu:
        return {
          ...baseValues,
          updateFeiShu: {
            object: objType,
            atPersonList:
              atPersonListData?.querySNSFeiShuAtPersonList?.list?.map(
                (item: SNSFeiShuAtPerson) => ({
                  userId: item.userId ?? "",
                  remark: item.remark ?? "",
                }),
              ) ?? [],
          },
        };
      case EndPointType.WeCom:
        return {
          ...baseValues,
          updateWeCom: {
            object: objType,
            atPersonList:
              atPersonListData?.querySNSWeComAtPersonList?.list?.map(
                (item: SNSWeComAtPerson) => ({
                  userId: item.userId ?? "",
                  remark: item.remark ?? "",
                }),
              ) ?? [],
          },
        };

      default:
        return baseValues;
    }
  }, [atPersonListData, selectedItem]);
  const formSchema = useMemo(
    () => createUpdateSNSObjectSchema(intl, selectedItem?.type),
    [intl, selectedItem?.type],
  );
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onBlur",
  });
  const dialogForm = useDialogHookFormAdapter(form, defaultValues);
  const dingTalkFields = useFieldArray({
    control: form.control,
    name: "updateDingTalk.atPersonList",
  });
  const feiShuFields = useFieldArray({
    control: form.control,
    name: "updateFeiShu.atPersonList",
  });
  const weComFields = useFieldArray({
    control: form.control,
    name: "updateWeCom.atPersonList",
  });
  const dingTalkObject = form.watch("updateDingTalk.object");
  const feiShuObject = form.watch("updateFeiShu.object");
  const weComObject = form.watch("updateWeCom.object");

  useEffect(() => {
    if (visible) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, visible]);

  const getPayload = React.useCallback(
    (values: FormValues): ComposedPayload => {
      if (selectedItem.type === EndPointType.DingTalk) {
        const current = values.updateDingTalk!;
        return {
          uuid: selectedItem.uuid,
          atAll: current.object === "atAll",
          atPersonList:
            current.object === "atPerson"
              ? current.atPersonList.map((it) => ({
                  phoneNumber: `+${it.areaCode}-${it.phoneNumber}`,
                  remark: it.remark,
                }))
              : undefined,
        };
      }
      if (
        selectedItem.type !== EndPointType.FeiShu &&
        selectedItem.type !== EndPointType.WeCom
      ) {
        throw new Error(
          `Unsupported SNS object platform: ${selectedItem.type}`,
        );
      }
      const current =
        selectedItem.type === EndPointType.FeiShu
          ? values.updateFeiShu!
          : values.updateWeCom!;
      return {
        uuid: selectedItem.uuid,
        atAll: current.object === "atAll",
        atPersonList: current.object === "atPerson" ? current.atPersonList : [],
      };
    },
    [selectedItem],
  );

  const onOk = async (values: FormValues) => {
    const endPointType = selectedItem.type as keyof typeof mutationMap;

    doAction<ComposedPayload>({
      mutation: mutationMap[endPointType],
      payload: getPayload(values),
      name: intl.formatMessage({
        id: "zwatch.endpoint.change_object",
        defaultMessage: "Modify Mentioned Member",
      }),
      total: 1,
      type: refetchResourceTypeMap[endPointType], // 修改 endpoint 详情内的对象时，需触发右侧成员列表 refetch
      onFinish() {
        // 更新单独的艾特成员，用于表单回填
        refetchAtPersonList?.();
      },
    });
  };

  if (!selectedItem) {
    return null;
  }

  return (
    <DialogForm
      widthClassName="w-200"
      visible={visible}
      setVisible={setVisible}
      title={intl.formatMessage({
        id: "zwatch.endpoint.change_object",
        defaultMessage: "Modify Mentioned Member",
      })}
      form={dialogForm}
      onOk={onOk}
    >
      <Form {...form}>
        <div className={style.updateSNSAtObjectForm}>
          {selectedItem.type === EndPointType.DingTalk ? (
            <>
              <SelectField
                form={form}
                name="updateDingTalk.object"
                label={intl.formatMessage({
                  id: "zwatch.endpoint.notify_member",
                  defaultMessage: "提示群成员",
                })}
                labelTooltip={intl.formatMessage({
                  id: "zwatch.endpoint.field.notify_member.tooltip",
                  defaultMessage:
                    "钉钉、飞书、企业微信类型的通知对象通过群机器人发送报警消息，发送时支持以 @ 方式提示群成员关注。",
                })}
                options={objectOptions}
                required
                size="s"
              />
              {dingTalkObject === "atPerson" ? (
                <AtPersonPhoneListField
                  form={form}
                  name="updateDingTalk.atPersonList"
                  fields={dingTalkFields.fields}
                  onAdd={() =>
                    dingTalkFields.append({
                      areaCode: "86",
                      phoneNumber: "",
                      remark: "",
                    })
                  }
                  onRemove={dingTalkFields.remove}
                  label={intl.formatMessage({
                    id: "specifyMember",
                    defaultMessage: "指定成员",
                  })}
                  addLabel={intl.formatMessage({
                    id: "user.modal.title.confirm.add.member",
                    defaultMessage: "添加成员",
                  })}
                  phoneLabel={intl.formatMessage({
                    id: "phone.number",
                    defaultMessage: "手机号码",
                  })}
                  withRemark
                  required
                />
              ) : null}
            </>
          ) : null}
          {selectedItem.type === EndPointType.FeiShu ? (
            <>
              <SelectField
                form={form}
                name="updateFeiShu.object"
                label={intl.formatMessage({
                  id: "zwatch.endpoint.notify_member",
                  defaultMessage: "提示群成员",
                })}
                labelTooltip={intl.formatMessage({
                  id: "zwatch.endpoint.field.notify_member.tooltip",
                  defaultMessage:
                    "钉钉、飞书、企业微信类型的通知对象通过群机器人发送报警消息，发送时支持以 @ 方式提示群成员关注。",
                })}
                options={objectOptions}
                required
                size="s"
              />
              {feiShuObject === "atPerson" ? (
                <AtPersonUserListField
                  form={form}
                  name="updateFeiShu.atPersonList"
                  fields={feiShuFields.fields}
                  onAdd={() =>
                    feiShuFields.append({
                      userId: "",
                      remark: "",
                    })
                  }
                  onRemove={feiShuFields.remove}
                  label={intl.formatMessage({
                    id: "specifyMember",
                    defaultMessage: "指定成员",
                  })}
                  addLabel={intl.formatMessage({
                    id: "user.modal.title.confirm.add.member",
                    defaultMessage: "添加成员",
                  })}
                  required
                />
              ) : null}
            </>
          ) : null}
          {selectedItem.type === EndPointType.WeCom ? (
            <>
              <SelectField
                form={form}
                name="updateWeCom.object"
                label={intl.formatMessage({
                  id: "zwatch.endpoint.notify_member",
                  defaultMessage: "提示群成员",
                })}
                labelTooltip={intl.formatMessage({
                  id: "zwatch.endpoint.field.notify_member.tooltip",
                  defaultMessage:
                    "钉钉、飞书、企业微信类型的通知对象通过群机器人发送报警消息，发送时支持以 @ 方式提示群成员关注。",
                })}
                options={objectOptions}
                required
                size="s"
              />
              {weComObject === "atPerson" ? (
                <AtPersonUserListField
                  form={form}
                  name="updateWeCom.atPersonList"
                  fields={weComFields.fields}
                  onAdd={() =>
                    weComFields.append({
                      userId: "",
                      remark: "",
                    })
                  }
                  onRemove={weComFields.remove}
                  label={intl.formatMessage({
                    id: "specifyMember",
                    defaultMessage: "指定成员",
                  })}
                  addLabel={intl.formatMessage({
                    id: "user.modal.title.confirm.add.member",
                    defaultMessage: "添加成员",
                  })}
                  required
                />
              ) : null}
            </>
          ) : null}
        </div>
      </Form>
    </DialogForm>
  );
};

export default UpdateSNSObjectAction;
