import { render } from "@testing-library/react";
import type { Cluster } from "@zstack/zsphere-types/graphql";
import React from "react";
import { describe, expect, it, vi } from "vitest";

const { clusterListProps } = vi.hoisted(() => ({
  clusterListProps: vi.fn(),
}));

vi.mock("@zstack/virtualization-resource/src/pages/cluster/list", () => ({
  default: (props: { defaultQuery: unknown }) => {
    clusterListProps(props);
    return null;
  },
}));

vi.mock("@zstack/zsphere-components", () => ({
  ModalSelect: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => vi.fn() }));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    formatMessage: ({ defaultMessage }: { defaultMessage: string }) =>
      defaultMessage,
  }),
}));
vi.mock("react-router", () => ({
  useSearchParams: () => [new URLSearchParams()],
}));

import AttachClusterList from "../cluster-attach-iscsi-server-modal";

describe("iSCSI 存储目标加载集群", () => {
  it("只查询当前数据中心中尚未挂载的集群", () => {
    render(
      <AttachClusterList
        source={{
          current: { uuid: "server-1", zoneUuid: "zone-1" } as Cluster,
        }}
        visible
        setVisible={vi.fn()}
      />,
    );

    expect(clusterListProps).toHaveBeenCalledWith(
      expect.objectContaining({
        defaultQuery: expect.objectContaining({
          conditions: expect.arrayContaining([
            { key: "zoneUuid", op: "eq", value: "zone-1" },
          ]),
          extraConditions: expect.arrayContaining([
            { key: "iscsiServerUuid", op: "eq", value: "server-1" },
          ]),
        }),
      }),
    );
  });
});
