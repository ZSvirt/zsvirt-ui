import { gql, useLazyQuery, useQuery } from "@apollo/client";
import { Button } from "@zstack/design";
import { queryClusterForZSVCreateInstance } from "@zstack/virtualization-resource/src/gql/cluster.gql";
import { queryHostForZSVCreateInstance } from "@zstack/virtualization-resource/src/gql/host.gql";
import { Form } from "@zstack/zsphere-components";
import type { FormCreateType, IQuery } from "@zstack/zsphere-types";
import { Op, HostState } from "@zstack/zsphere-types";
import _ from "lodash-es";
import React, { useState, useEffect, useMemo } from "react";
import { useIntl } from "react-intl";

import ModalTreeSelect from "./modal-tree-select";
import type { ISelectTableProps } from "./modal-tree-select";

const queryVmNetworkHostCandidates = gql`
  query vmNetworkHostCandidates($conditions: [Condition!]) {
    hostList(conditions: $conditions) {
      list {
        uuid
        cluster {
          uuid
        }
      }
    }
  }
`;

interface IProps {
  hideTag?: boolean;
  hideDescription?: boolean;
  hideQuantity?: boolean;
  setFields?: Function;
  formCreateType?: FormCreateType;
  form: any;
  zoneUuid: string;
  source: any;
}

const { Item } = Form;

const list2tree = (data: any[], pid: string) => {
  const result = [];
  for (const node of data ?? []) {
    if (node.parentUuid === pid) {
      const children = list2tree(data, node.uuid);
      if (children.length) {
        node.children = children;
      }
      result.push(node);
    }
  }
  return result;
};

//实际上这里只需要传source即可
const RunInPosition: React.FC<IProps> = ({ form, zoneUuid, source }) => {
  const intl = useIntl();
  const isEdit = source?.__typename === "VmInstance";
  const [runPathName, setRunPathName] = useState("");
  const [loading, setLoading] = useState(true);
  const [runPathTreeData, setRunPathTreeData] = useState<
    ISelectTableProps<{ uuid: string }>["treeData"]
  >([]);
  const values = Form.useWatch([], form) as Record<string, unknown> | undefined;
  const networkUuidKey = JSON.stringify(
    [
      ...new Set(
        Object.entries(values ?? {}).flatMap(([key, value]) =>
          /^l3NetworkUuids-\d+$/.test(key) && Array.isArray(value)
            ? (value as { uuid: string }[]).map((network) => network.uuid)
            : [],
        ),
      ),
    ].sort(),
  );
  const networkUuids = useMemo(
    () => JSON.parse(networkUuidKey) as string[],
    [networkUuidKey],
  );
  const filterByNetworks =
    !isEdit && source?.__typename !== "HostVO" && networkUuids.length > 0;
  const {
    data: networkHosts,
    loading: networkLoading,
    error: networkError,
    refetch: refetchNetworkHosts,
  } = useQuery<{
    hostList: { list: { uuid: string; cluster: { uuid: string } }[] };
  }>(queryVmNetworkHostCandidates, {
    skip: !filterByNetworks,
    fetchPolicy: "no-cache",
    notifyOnNetworkStatusChange: true,
    variables: {
      conditions: [
        { key: "zoneUuid", op: Op.eq, value: source?.zoneUuid || zoneUuid },
        { key: "state", op: Op.eq, value: HostState.Enabled },
        { key: "status", op: Op.in, values: ["Connected"] },
        { key: "vmL3NetworkUuids", op: Op.in, values: networkUuids },
      ],
    },
  });
  const candidatesLoading = filterByNetworks && networkLoading;
  const candidatesFailed = filterByNetworks && !!networkError;
  const availableHosts = networkHosts?.hostList.list;
  const filteredTreeData = !filterByNetworks
    ? runPathTreeData
    : candidatesLoading || candidatesFailed || !availableHosts
      ? []
      : runPathTreeData
          .map((cluster) => ({
            ...cluster,
            children:
              cluster.children?.filter((host) =>
                availableHosts.some(
                  (candidate) => candidate.uuid === host.uuid,
                ),
              ) ?? [],
          }))
          .filter((cluster) => cluster.children.length > 0);

  const [getClusters, { data: clusterData }] = useLazyQuery(
    queryClusterForZSVCreateInstance,
    {
      fetchPolicy: "no-cache",
    },
  );

  const [getHosts, { data: hostData }] = useLazyQuery(
    queryHostForZSVCreateInstance,
    {
      fetchPolicy: "no-cache",
    },
  );

  useEffect(() => {
    // Cluster和PrimaryStorage 都是自带zoneUuid
    const {
      __typename,
      zoneUuid: sourceZoneUuid,
      uuid: sourceUuid,
    } = source || {};

    const _zoneUuid = sourceZoneUuid || zoneUuid;

    const fetchClusterAndHosts = (
      clusterConditions: IQuery["conditions"],
      hostConditions: IQuery["conditions"],
    ) => {
      getClusters({ variables: { conditions: clusterConditions } });
      getHosts({ variables: { conditions: hostConditions } });
    };

    if (__typename === "PrimaryStorageVO") {
      setLoading(true);
      fetchClusterAndHosts(
        [
          { key: "zoneUuid", op: Op.eq, value: _zoneUuid },
          { key: "primaryStorage.uuid", op: Op.eq, value: sourceUuid },
          { key: "hasL3Network", op: Op.eq, value: true },
        ],
        [
          { key: "zoneUuid", op: Op.eq, value: _zoneUuid },
          { key: "cluster.primaryStorage.uuid", op: Op.eq, value: sourceUuid },
          { key: "status", op: Op.in, values: ["Connected"] },
          { key: "state", op: Op.eq, value: HostState.Enabled },
        ],
      );
    } else if (__typename === "Cluster") {
      setLoading(true);
      fetchClusterAndHosts(
        [
          { key: "zoneUuid", op: Op.eq, value: _zoneUuid },
          { key: "uuid", op: Op.eq, value: sourceUuid },
        ],
        [
          { key: "zoneUuid", op: Op.eq, value: _zoneUuid },
          { key: "clusterUuid", op: Op.eq, value: sourceUuid },
          { key: "status", op: Op.in, values: ["Connected"] },
          { key: "state", op: Op.eq, value: HostState.Enabled },
        ],
      );
    } else if (
      zoneUuid &&
      !["HostVO", "Cluster"].includes(__typename) &&
      !isEdit
    ) {
      setLoading(true);
      fetchClusterAndHosts(
        [
          { key: "zoneUuid", op: Op.eq, value: zoneUuid },
          { key: "hasL3Network", op: Op.eq, value: true },
        ],
        [
          { key: "zoneUuid", op: Op.eq, value: zoneUuid },
          { key: "status", op: Op.in, values: ["Connected"] },
          { key: "state", op: Op.eq, value: HostState.Enabled },
        ],
      );
    }
  }, [zoneUuid, source, getClusters, getHosts, isEdit]);

  useEffect(() => {
    if (
      clusterData &&
      hostData &&
      ["HostVO"].indexOf(source?.__typename) === -1 &&
      !isEdit
    ) {
      const clusterList =
        clusterData?.clusterList?.list.filter((t: any) => t.hostNum !== 0) ??
        [];
      const hostsList = hostData?.hostList?.list ?? [];

      if (clusterList?.length > 0) {
        form.setFields([
          {
            name: "runPath",
            value: [clusterList[0]],
            touched: false,
          },
        ]);
      }

      const clusterTreeItems = clusterList.map((t: any) => {
        return {
          uuid: t.uuid,
          key: t.uuid,
          name: t.name,
          title: t.name,
          type: "cluster",
          parentUuid: "",
          attr: t,
        };
      });

      const hostTreeItems = hostsList.map((t: any) => {
        return {
          uuid: t.uuid,
          key: t.uuid,
          name: t.name,
          title: t.name,
          type: "host",
          parentUuid: t.cluster?.uuid,
          attr: t,
        };
      });

      const treeData =
        list2tree(clusterTreeItems.concat(hostTreeItems), "") ?? [];
      setLoading(false);
      setRunPathTreeData(treeData);
    }
  }, [clusterData, hostData, form, source, isEdit]);

  useEffect(() => {
    const typeName = source?.__typename;
    if (_.includes(["HostVO", "Cluster"], typeName) && !isEdit) {
      setRunPathName(source?.name);
      form.setFieldsValue({
        runPath: [source],
      });
    }
    if (isEdit && typeName === "VmInstance") {
      let runPath = "";
      if (source?.cluster) {
        //
        if (source?.host || source?.lastHost) {
          runPath = source?.host?.name || source?.lastHost?.name;
        } else {
          runPath = source?.cluster?.name;
        }
      }
      setRunPathName(runPath);
    }
  }, [source, form, isEdit]);

  if (["HostVO"].indexOf(source?.__typename) === -1 && !isEdit) {
    return (
      <Item
        label={intl.formatMessage({
          id: "virtualization.create.instance.run.path",
          defaultMessage: "Location",
        })}
        name="runPath"
        extra={
          candidatesFailed && (
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span role="alert" className="text-danger-600">
                {intl.formatMessage({
                  id: "virtualization.create.instance.run.path.candidates.error",
                  defaultMessage: "Failed to load host candidates",
                })}
              </span>
              <Button
                type="button"
                variant="link"
                disabled={candidatesLoading}
                onClick={() => {
                  void refetchNetworkHosts().catch(() => {
                    // Apollo publishes failed retries through networkError.
                  });
                }}
              >
                {intl.formatMessage({
                  id: "common.retry",
                  defaultMessage: "Retry",
                })}
              </Button>
            </div>
          )
        }
      >
        <ModalTreeSelect
          key={networkUuidKey}
          treeData={filteredTreeData}
          loading={loading || candidatesLoading}
          disabledItem={candidatesFailed}
          modalWidth={800}
          title={intl.formatMessage({
            id: "virtualization.create.instance.run.path.select.modal.title",
            defaultMessage: "Select Location",
          })}
        />
      </Item>
    );
  }

  return (
    <Item
      label={intl.formatMessage({
        id: "virtualization.create.instance.run.path",
        defaultMessage: "Location",
      })}
      name="runPath"
    >
      <div>{runPathName}</div>
    </Item>
  );
};

export default React.memo(RunInPosition);
