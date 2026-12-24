import { Constant } from "@zstack/design";
import { ResourceName, State } from "@zstack/zsphere-components";
import { ConstantEnum, ConstantType } from "@zstack/zsphere-constant";
import { useColumnConfig } from "@zstack/zsphere-engine/src/account-information";
import { State as StateEnum, AccountType, Op } from "@zstack/zsphere-types";
import type { AccountVO as IAccount } from "@zstack/zsphere-types/graphql";
import React from "react";
import { useIntl } from "react-intl";

export const ACCOUNT_SOURCE_OPTIONS = [
  ConstantEnum.Local,
  ConstantEnum.OpenLdap,
  ConstantEnum.WindowsAD,
  ConstantEnum.CAS,
  ConstantEnum.OAuth2,
] as const;

export const AccountState: React.FC<{ state: StateEnum }> = ({ state }) => {
  const intl = useIntl();

  const accountStateMap = new Map<StateEnum, React.ReactElement>([
    [
      StateEnum.Enabled,
      <State
        type="success"
        icon="play-circle-fill"
        name={intl.formatMessage({ id: "enabled", defaultMessage: "Enabled" })}
      />,
    ],
    [
      StateEnum.Disabled,
      <State
        type="error"
        icon="stop-circle-fill"
        name={intl.formatMessage({ id: "disabled", defaultMessage: "Disabled" })}
      />,
    ],
    [
      StateEnum.Staled,
      <State
        type="disabled"
        icon="close-circle-fill"
        name={intl.formatMessage({ id: "deleted", defaultMessage: "Deleted" })}
      />,
    ],
  ]);

  return accountStateMap.get(state) || null;
};

interface IUseColumnConfigOptions {
  disableTypeFilter?: boolean;
}

export default ({
  disableTypeFilter = false,
}: IUseColumnConfigOptions = {}) => {
  const intl = useIntl();

  const columns = [
    {
      key: "name",
      title: intl.formatMessage({ id: "username", defaultMessage: "Username" }),
      render: (current: IAccount) => {
        return (
          <ResourceName
            value={current?.name}
            isRouterManaged
            link={{
              to: `/account-information/user`,
              microAppName: "virtualization-administration",
              uuid: current?.uuid,
            }}
          />
        );
      },
    },
    {
      key: "subAccountSource",
      filters: ACCOUNT_SOURCE_OPTIONS.map((value) => ({
        text: (
          <Constant
            enumType={ConstantType.AccountInformationSubAccountSource}
            value={value}
          />
        ),
        value,
      })),
      filterCondition: (values: string[]) => ({
        key: "source",
        op: Op.in,
        values,
      }),
      render: (current: IAccount) =>
        current?.source ? (
          <Constant
            enumType={ConstantType.AccountInformationSubAccountSource}
            value={current.source as ConstantEnum}
          />
        ) : undefined,
    },
    {
      key: "type",
      filters: disableTypeFilter
        ? undefined
        : [
            {
              text: intl.formatMessage({
                id: "normal.user",
                defaultMessage: "普通用户",
              }),
              value: AccountType.Normal,
              i18nKey: "normal.user",
            },
            {
              text: intl.formatMessage({
                id: "admin.user",
                defaultMessage: "管理员用户",
              }),
              value: AccountType.SystemAdmin,
              i18nKey: "admin.user",
            },
          ],
      formatter: (value: { type: string }) => {
        return value?.type === AccountType.SystemAdmin
          ? intl.formatMessage({
              id: "admin.user",
              defaultMessage: "Admin User",
            })
          : intl.formatMessage({
              id: "normal.user",
              defaultMessage: "Regular User",
            });
      },
    },
    {
      key: "volumeNum",
      formatter: (current: IAccount) => current?.accountQuotaInfo?.volumeNum,
    },
    {
      key: "priceTable",
      linkResource: {
        microAppName: "billing-management",
        path: "pricing-list",
      },
      auth: {
        type: "block",
        resource: "account.information",
        authKey: "price.table",
      },
      formatter: (current: IAccount) => {
        return current?.priceTable?.name === "global_default"
          ? intl.formatMessage({
              id: "defaultBillingPriceTable",
              defaultMessage: "Default Pricing List",
            })
          : current?.priceTable?.name;
      },
    },
    {
      key: "state",
      filters: [
        {
          text: <AccountState state={StateEnum.Enabled} />,
          value: StateEnum.Enabled,
          i18nKey: "enabled",
        },
        {
          text: <AccountState state={StateEnum.Disabled} />,
          value: StateEnum.Disabled,
          i18nKey: "disabled",
        },
        {
          text: <AccountState state={StateEnum.Staled} />,
          value: StateEnum.Staled,
          i18nKey: "deleted",
        },
      ],
      render: (current: IAccount) =>
        current.state ? (
          <AccountState state={current.state as StateEnum} />
        ) : undefined,
    },
  ] as any;

  return useColumnConfig<IAccount>(columns);
};
