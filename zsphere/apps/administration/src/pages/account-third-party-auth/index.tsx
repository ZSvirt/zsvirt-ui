import { useQuery } from "@apollo/client";
import { cn } from "@zstack/utils";
import { HeaderList, Spinner } from "@zstack/zsphere-design-biz";
import { useActionSubscribe } from "@zstack/zsphere-hooks";
import type { IQuery } from "@zstack/zsphere-types";
import type {
  AccountThirdPartyAuth as IAccountThirdPartyAuth,
  ThirdPartyAuthVO as IThirdPartyAuthVO,
} from "@zstack/zsphere-types/graphql";
import React from "react";
import { useIntl } from "react-intl";
import { useSearchParams } from "react-router";

import {
  accountThirdPartyAuthList,
  thirdPartyAuthList,
} from "../../gql/account-third-party-auth.gql";
import { MAX_AUTH_SERVER_COUNT } from "./constant";
import Detail from "./detail";
import CardList from "./list/card-list";
import Empty from "./list/empty";
import { mergeAuthServers } from "./uitls";
import type { AuthServer } from "./uitls";

import style from "./style.module.less";

const SSOConfiguration: React.FC = () => {
  const intl = useIntl();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedServerUuid, setSelectedServerUuid] = React.useState<string>();

  // 查询后端LdapServer表
  const {
    loading: thirdPartyAuthLoading,
    data: thirdPartyAuthData,
    refetch: thirdPartyAuthRefetch,
  } = useQuery<
    { thirdPartyAuthList: { list: IThirdPartyAuthVO[]; total: number } },
    IQuery
  >(thirdPartyAuthList, {
    variables: {
      start: 0,
      limit: MAX_AUTH_SERVER_COUNT,
    },
  });

  // 查询后端ThirdPartyAccountSource表
  const {
    loading: accountThirdPartyAuthListLading,
    data: accountThirdPartyAuthListData,
    refetch: accountThirdPartyAuthListRefetch,
  } = useQuery<
    {
      accountThirdPartyAuthList: {
        list: IAccountThirdPartyAuth[];
        total: number;
      };
    },
    IQuery
  >(accountThirdPartyAuthList, {
    variables: {
      start: 0,
      limit: MAX_AUTH_SERVER_COUNT,
    },
  });

  const refetch = React.useCallback(() => {
    accountThirdPartyAuthListRefetch?.();
    thirdPartyAuthRefetch?.();
  }, [accountThirdPartyAuthListRefetch, thirdPartyAuthRefetch]);

  useActionSubscribe({
    resourceTypeList: [
      "AccountThirdPartyAuthVO",
      "SSOThirdPartyAuthVO",
      "ThirdPartyAuthVO",
    ],
    onFinish: () => {
      refetch();
    },
  });

  const servers = React.useMemo(
    () =>
      mergeAuthServers(
        accountThirdPartyAuthListData?.accountThirdPartyAuthList?.list,
        thirdPartyAuthData?.thirdPartyAuthList?.list,
      ),
    [accountThirdPartyAuthListData, thirdPartyAuthData],
  );

  const current = React.useMemo(
    () =>
      searchParams.has("lastResource")
        ? servers.find((server) => server.uuid === selectedServerUuid)
        : undefined,
    [searchParams, selectedServerUuid, servers],
  );

  const handleOpenDetail = React.useCallback(
    (server: AuthServer) => {
      if (!server.uuid) {
        return;
      }

      setSelectedServerUuid(server.uuid);
      setSearchParams({ lastResource: "true" }, { replace: true });
    },
    [setSearchParams],
  );

  const handleBackToList = React.useCallback(() => {
    setSelectedServerUuid(undefined);
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  if (accountThirdPartyAuthListLading || thirdPartyAuthLoading) {
    return <Spinner />;
  }

  if (current) {
    return (
      <Detail current={current} refetch={refetch} onBack={handleBackToList} />
    );
  }

  return (
    <div className="main-list-header-tabs-container">
      <HeaderList
        className={cn("main-list-header py-5", style.header)}
        title={intl.formatMessage({
          id: "virtualization.account.third.party.auth",
          defaultMessage: "Single Sign-On",
        })}
      />

      {servers.length > 0 ? (
        <CardList
          servers={servers}
          onOpenDetail={handleOpenDetail}
          onRefresh={refetch}
        />
      ) : (
        <Empty />
      )}
    </div>
  );
};

export default SSOConfiguration;
