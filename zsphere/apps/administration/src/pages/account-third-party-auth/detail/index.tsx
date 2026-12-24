import {
  Action,
  DetailBreadcrumb,
  TabPane,
  Tabs,
} from "@zstack/zsphere-components";
import { HeaderDetail } from "@zstack/zsphere-design-biz";
import type {
  AccountThirdPartyAuth as IAccountThirdPartyAuth,
  AccountVO,
  ThirdPartyAuthVO as IThirdPartyAuthVO,
} from "@zstack/zsphere-types/graphql";
import React from "react";
import { useIntl } from "react-intl";

import useActionConfig from "../config/useActionConfig";
import { getSsoType } from "../uitls";
import Audit from "./audit";
import Overview from "./overview";

import style from "./style.module.less";

interface IProps {
  current: Partial<IAccountThirdPartyAuth & IThirdPartyAuthVO>;
  refetch: Function;
  onBack: () => void;
}

const Detail: React.FC<IProps> = ({ current, refetch, onBack }) => {
  const intl = useIntl();
  const { list, viewMap } = useActionConfig();
  const { isLdapServer } = getSsoType(current);
  const name =
    current.name ||
    intl.formatMessage({
      id: "account.third.party.auth.detail.default.name",
      defaultMessage: "Unified Authentication Server",
    });
  const actionView = isLdapServer
    ? "virtualization.ldap.main"
    : "virtualization.main";
  const selectedList = React.useMemo<[AccountVO]>(
    () => [current as unknown as AccountVO],
    [current],
  );

  return (
    <div className={`zsv-detail-container ${style.main}`}>
      <div
        onClickCapture={(event) => {
          const target = event.target;

          if (
            target instanceof HTMLElement &&
            target.closest('[class*="detail-breadcrumb-back"]')
          ) {
            event.preventDefault();
            event.stopPropagation();
            onBack();
          }
        }}
      >
        <DetailBreadcrumb breadcrumbItems={[{ name }]} />
      </div>
      <HeaderDetail
        icon="bookmark"
        title={name}
        actions={
          <Action
            view={actionView}
            menuList={list}
            viewMap={viewMap}
            position="header"
            refetch={refetch}
            selectedList={selectedList}
          />
        }
      />
      <Tabs type="line">
        <TabPane
          className={style.tabpane}
          key="overview"
          tab={intl.formatMessage({ id: "overview", defaultMessage: "Overview" })}
        >
          <Overview current={current} refetch={refetch} />
        </TabPane>
        <TabPane
          className={style.tabpane}
          key="audit"
          tab={intl.formatMessage({ id: "audit", defaultMessage: "Event" })}
          auth={{
            type: "view",
            authKey: "list",
            resource: "auditing",
          }}
        >
          <Audit current={current} />
        </TabPane>
      </Tabs>
    </div>
  );
};

export default Detail;
