import { Button, Tooltip } from "@zstack/design";
import { useTime } from "@zstack/hooks";
import { Icon } from "@zstack/icon";
import {
  Auth,
  type ListItem,
  List,
} from "@zstack/zsphere-components";
import { Empty } from "@zstack/zsphere-design-biz";
import React, { useCallback, useMemo, useState } from "react";
import { useIntl } from "react-intl";

import { MAX_AUTH_SERVER_COUNT } from "../constant";
import CreateModal from "../create";
import { useServerType } from "../hooks";
import { extractIpAndPort, getAuthServerType } from "../uitls";
import type { AuthServer } from "../uitls";

const EMPTY_LIST: never[] = [];

interface IProps {
  servers: AuthServer[];
  onOpenDetail: (server: AuthServer) => void;
  onRefresh: () => void;
}

const getServerAddress = (server: AuthServer) => {
  if (server.authorizationUrl) {
    return server.authorizationUrl;
  }
  if (server.loginMNUrl) {
    return server.loginMNUrl;
  }

  if (server.url) {
    const { ip, port } = extractIpAndPort(server.url);

    if (ip && port) {
      return `${ip}:${port}`;
    }
    return ip || server.url;
  }

  return "-";
};

const ServerCard: React.FC<{
  server: AuthServer;
  index: number;
  onOpenDetail: IProps["onOpenDetail"];
}> = ({ server, index, onOpenDetail }) => {
  const intl = useIntl();
  const { getServerTime } = useTime();
  const { serverTypeMap } = useServerType();
  const serverType = getAuthServerType(server);
  const name =
    server.name ||
    intl.formatMessage(
      {
        id: "account.third.party.auth.card.default.name",
        defaultMessage: "Unified Authentication Server {index}",
      },
      { index: index + 1 },
    );
  const createDate = server.createDate
    ? getServerTime(server.createDate).format("YYYY-MM-DD HH:mm:ss")
    : "-";

  const serverFields = useMemo<ListItem[]>(
    () => [
      {
        label: intl.formatMessage({ id: "type", defaultMessage: "类型" }),
        value: serverType ? serverTypeMap.get(serverType) || serverType : "-",
      },
      {
        label: intl.formatMessage({
          id: "server.address",
          defaultMessage: "服务器地址",
        }),
        value: getServerAddress(server),
      },
      { label: "UUID", value: server.uuid || "-" },
      {
        label: intl.formatMessage({
          id: "createDate",
          defaultMessage: "创建时间",
        }),
        value: createDate,
      },
    ],
    [createDate, intl, server, serverType, serverTypeMap],
  );

  const handleOpenDetail = useCallback(() => {
    onOpenDetail(server);
  }, [onOpenDetail, server]);

  return (
    <div className="border-zsv-neutral-300 bg-zsv-neutral-0 flex min-h-45 flex-col rounded-sm border border-solid p-4 transition-transform hover:-translate-y-1">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div className="bg-zsv-neutral-100 text-zsv-neutral-700 flex h-12 w-12 flex-none items-center justify-center rounded-sm text-xl">
            <Icon type="bookmark" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-zsv-neutral-800 truncate text-base">
              {name}
            </div>
            <div className="text-zsv-neutral-500 mt-1 truncate text-xs">
              {server.description ||
                intl.formatMessage({
                  id: "empty.description",
                  defaultMessage: "暂无简介",
                })}
            </div>
          </div>
        </div>
        <Button
          className="h-8 w-8 flex-none p-0"
          variant="secondary"
          type="button"
          icon={<Icon type="arrow-right" />}
          aria-label={intl.formatMessage({
            id: "view.detail",
            defaultMessage: "查看详情",
          })}
          onClick={handleOpenDetail}
        />
      </div>
      <div className="bg-zsv-neutral-300 -mx-4 mt-4 h-px" />
      <List
        className="-mx-4 -mb-4 w-[calc(100%+32px)]"
        list={serverFields}
        bordered={false}
      />
    </div>
  );
};

const AddGuideCard: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const intl = useIntl();

  return (
    <div className="border-zsv-neutral-300 bg-zsv-neutral-0 flex min-h-45 flex-col items-center justify-center rounded-sm border border-dashed p-6 text-center transition-transform hover:-translate-y-1">
      <Empty
        type="Select"
        className="m-0"
        description={
          <span>
            {intl.formatMessage({ id: "no.data", defaultMessage: "暂无数据" })}
            {intl.formatMessage({
              id: "punctuation.comma",
              defaultMessage: ", ",
            })}
            <Auth
              type="action"
              authKey="virtualization.create"
              resource="account.third.party.auth"
            >
                <Button
                  variant="link"
                  className="h-5 w-max px-0 text-xs leading-5 font-normal transition-colors duration-300"
                  onClick={onClick}
                >
                  {intl.formatMessage({
                    id: "create.account.third.party.auth.sso",
                    defaultMessage: "Add Unified Authentication SSO",
                  })}
                </Button>
            </Auth>
          </span>
        }
      />
    </div>
  );
};

const CardList: React.FC<IProps> = ({ servers, onOpenDetail, onRefresh }) => {
  const intl = useIntl();
  const [visible, setVisible] = useState(false);
  const visibleServers = useMemo(
    () => servers.filter(Boolean).slice(0, MAX_AUTH_SERVER_COUNT),
    [servers],
  );
  const canCreate = visibleServers.length < MAX_AUTH_SERVER_COUNT;
  const maxServerTip = intl.formatMessage({
    id: "account.third.party.auth.sso.max.count.tip",
    defaultMessage: "You can add up to two Unified Authentication SSO servers.",
  });

  const handleOpenCreate = useCallback(() => {
    if (canCreate) {
      setVisible(true);
    }
  }, [canCreate]);

  return (
    <div className="bg-zsv-neutral-0 min-h-[calc(100vh-112px)] p-6">
      <div className="mb-4 flex justify-start gap-1">
        <Button
          variant="secondary"
          type="button"
          icon={<Icon type="refresh" />}
          aria-label={intl.formatMessage({
            id: "refresh",
            defaultMessage: "刷新",
          })}
          onClick={onRefresh}
        />
        <Tooltip title={canCreate ? undefined : maxServerTip}>
          <span>
            <Auth
              type="action"
              authKey="virtualization.create"
              resource="account.third.party.auth"
            >
                <Button
                  variant="secondary"
                  disabled={!canCreate}
                  icon={<Icon type="plus" className="block" />}
                  onClick={handleOpenCreate}
                >
                  {intl.formatMessage({
                    id: "create.account.third.party.auth.sso",
                    defaultMessage: "Add Unified Authentication SSO",
                  })}
                </Button>
            </Auth>
          </span>
        </Tooltip>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(400px,1fr))] gap-4 max-[900px]:grid-cols-1">
        {visibleServers.map((server, index) => (
          <ServerCard
            key={server.uuid || index}
            server={server}
            index={index}
            onOpenDetail={onOpenDetail}
          />
        ))}
        {canCreate ? <AddGuideCard onClick={handleOpenCreate} /> : null}
      </div>

      <CreateModal
        visible={visible}
        setVisible={setVisible}
        selectedList={EMPTY_LIST}
        position="header"
        view="virtualization.main"
        existingServers={visibleServers}
      />
    </div>
  );
};

export default CardList;
