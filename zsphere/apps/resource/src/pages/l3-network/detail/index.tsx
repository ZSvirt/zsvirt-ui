import type { ApolloQueryResult } from "@apollo/client";
import ClusterList from "@zstack/virtualization-resource/src/pages/cluster/list";
import Dns from "@zstack/virtualization-resource/src/pages/l3-network/detail/dns";
import IpStatistics from "@zstack/virtualization-resource/src/pages/l3-network/detail/ip-statistics";
import { AuthTabs, type AuthTabsListItem } from "@zstack/zsphere-design-biz";
import {
  usePlatformStore,
  useVirtualizationResourceStore,
} from "@zstack/zsphere-platform-store";
import { Op, ShareType } from "@zstack/zsphere-types";
import type { L3Network as IL3Network } from "@zstack/zsphere-types/graphql";
import React, { useMemo } from "react";
import { useIntl } from "react-intl";
import { useSearchParams } from "react-router";
import { SharingPermissions } from "zsv_administration_shared/account-information/mf-index";
import AuditList from "zsv_auditing/auditing-sub-list";
import ZWatchAlarmInDetailTab from "zsv_shared/zwatch-alarm/alarm-tab";
import { useShallow } from "zustand/react/shallow";

import { AuthCheck } from "../../../components/no-permission-page/context";
import Header from "./header";
import IpRange from "./ip-range";
import Monitoring from "./monitoring";
import Overview from "./overview";
import L3NetworkResource from "./resource";

interface IProps {
  iL3NetworkType?: string;
}

interface DetailContentProps extends IProps {
  current: IL3Network;
  refetch: () => Promise<ApolloQueryResult<{ l3Network: IL3Network | null }>>;
}

const L3NetworkDetailContent: React.FC<DetailContentProps> = ({
  current,
  refetch,
  iL3NetworkType,
}) => {
  const intl = useIntl();
  const [searchParams] = useSearchParams();
  const uuid = searchParams.get("uuid") || "";

  const { currentUser } = usePlatformStore();

  const defaultZWachAlarmQuery = useMemo(
    () => ({
      extraConditions: [
        {
          key: "resourceUuid",
          op: Op.eq,
          value: uuid,
        },
      ],
    }),
    [uuid],
  );

  const currentResource = useVirtualizationResourceStore(
    useShallow((state) => state.currentResource),
  );

  const isShared =
    currentUser?.accountUuid !== current.owner?.linkedAccountUuid &&
    currentUser?.currentIdentity !== "Admin";
  // const isShared = currentUser?.accountUuid !== current.owner?.linkedAccountUuid
  // const isShared = !!currentUser?.accountUuid && currentUser?.accountUuid !== current.owner?.uuid

  const typeNetworkMap = useMemo(() => {
    const _typeNetworkMap = {
      flow: ["ip.range"],
      manage: current.isDefault
        ? ["ip.statistics", "ip.range", "dns"]
        : ["ip.range"],
      flat: ["ip.statistics", "ip.range", "dns"],
      public: ["ip.statistics", "ip.range", "dns"],
      vpc: ["ip.statistics", "ip.range", "dns"],
    };

    // 只有共享模式为指定共享才显示共享tab页
    if (current.shareType === "Group") {
      ["vpc", "public", "flat"].forEach((network) =>
        _typeNetworkMap[network as "flat"].push("l3networ.tab.share"),
      );
    }
    return _typeNetworkMap;
  }, [current]);

  iL3NetworkType = iL3NetworkType ?? (current.networkType || "flat");

  const tabList = [
    {
      key: "ip.statistics",
      tab: intl.formatMessage({
        id: "ip.statistics",
        defaultMessage: "Port Statistics",
      }),
      value: () => (
        <IpStatistics
          current={current}
          view="virtualization.sub"
          iL3NetworkType={iL3NetworkType}
        />
      ),
    },
    {
      key: "cluster",
      tab: intl.formatMessage({ id: "cluster", defaultMessage: "Cluster" }),
      auth: {
        type: "view" as const,
        authKey: "list",
        resource: "virtualization.cluster",
      },
      value: () => (
        <ClusterList
          view="sub.vcenter.network"
          source={current}
          defaultQuery={{
            conditions: [
              {
                key: "l2Network.uuid",
                op: Op.eq,
                value: current.l2NetworkUuid,
              },
            ],
          }}
        />
      ),
    },
    {
      key: "ip.range",
      tab: intl.formatMessage({ id: "ip.range", defaultMessage: "Network Range" }),
      value: () => <IpRange current={current as any} />,
      visible: current.enableIPAM,
    },
    {
      key: "dns",
      tab: intl.formatMessage({ id: "dns", defaultMessage: "DNS" }),
      value: () => (
        <Dns
          current={current}
          iL3NetworkType={iL3NetworkType}
          isShared={isShared}
        />
      ),
    },
    // {
    //   key: 'l3networ.tab.share',
    //   tab: intl.formatMessage({ id: 'assigned.share', defaultMessage: '指定共享' }),
    //   auth: {
    //     type: 'block' as 'block',
    //     authKey: 'share.type',
    //     resource: 'common'
    //   },
    //   value: <Share current={current} />
    // }
  ];

  const tabsList: AuthTabsListItem[] = useMemo(() => {
    const dynamicTabs = tabList
      .filter((tab) =>
        typeNetworkMap[iL3NetworkType as "flat"]?.includes(tab.key),
      )
      .filter((tab) => tab.visible !== false)
      .map((tab) => ({
        label: tab.tab,
        value: tab.key,
        auth: tab.auth,
        content: tab.value,
      }));

    return [
      {
        label: intl.formatMessage({ id: "overview", defaultMessage: "Overview" }),
        value: "overview",
        content: () => <Overview current={current} refetch={refetch} />,
      },
      {
        label: intl.formatMessage({
          id: "sharing.permissions",
          defaultMessage: "Sharing Permissions",
        }),
        value: "sharing.permissions",
        condition: current?.shareType === ShareType.Group,
        content: () => (
          <SharingPermissions
            source={current}
            defaultQuery={{
              extraConditions: [
                {
                  key: "resourceUuid",
                  op: Op.eq,
                  value: current?.uuid,
                },
              ],
            }}
          />
        ),
      },
      {
        label: intl.formatMessage({ id: "monitor", defaultMessage: "Monitoring" }),
        value: "monitoring",
        condition: !!current?.enableIPAM,
        content: () => <Monitoring uuid={uuid} />,
      },
      ...dynamicTabs,
      {
        label: intl.formatMessage({ id: "zwatch", defaultMessage: "Alarm" }),
        value: "zwatch",
        content: () => (
          <AuthCheck
            resourceTypes={[
              "virtualization.zwatch.alarm",
              "virtualization.alarm.message",
            ]}
          >
            <ZWatchAlarmInDetailTab
              source={current}
              view="sub.vm.instance"
              defaultQuery={defaultZWachAlarmQuery}
              nameSpace="ZStack/L3Network"
            />
          </AuthCheck>
        ),
      },
      {
        label: intl.formatMessage({ id: "audit", defaultMessage: "Event" }),
        value: "audit",
        auth: {
          type: "view" as const,
          authKey: "list",
          resource: "virtualization.auditing",
        },
        content: () => (
          <AuditList
            view="sub"
            defaultQuery={{
              conditions: [
                {
                  key: "resourceUuid",
                  op: Op.eq,
                  value: current.uuid,
                },
              ],
            }}
          />
        ),
      },
    ];
  }, [
    intl,
    current,
    uuid,
    typeNetworkMap,
    iL3NetworkType,
    tabList,
    refetch,
    defaultZWachAlarmQuery,
  ]);

  return (
    <div className="zsv-detail-container">
      <Header
        current={current}
        iconType={currentResource.iconType}
        refetch={refetch}
      />
      <AuthTabs
        variant="line"
        tabsList={tabsList}
        contentId="main-tab"
        rootClassName="flex flex-col flex-1"
        listClassName="pl-6"
        contentClassName="px-6 py-5 flex-1 flex min-w-0 flex-col"
      />
    </div>
  );
};

const L3NetworkDetail: React.FC<IProps> = ({ iL3NetworkType }) => (
  <L3NetworkResource>
    {(current, refetch) => (
      <L3NetworkDetailContent
        current={current}
        refetch={refetch}
        iL3NetworkType={iL3NetworkType}
      />
    )}
  </L3NetworkResource>
);

export default L3NetworkDetail;
