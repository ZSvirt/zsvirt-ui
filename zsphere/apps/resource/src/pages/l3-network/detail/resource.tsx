import { useQuery } from "@apollo/client";
import type { ApolloQueryResult } from "@apollo/client";
import { Spin } from "@zstack/design";
import { l3Network } from "@zstack/virtualization-resource/src/gql/l3-network.gql";
import { useActionSubscribe } from "@zstack/zsphere-hooks";
import { useVirtualizationResourceStore } from "@zstack/zsphere-platform-store";
import type { L3Network } from "@zstack/zsphere-types/graphql";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { useSearchParams } from "react-router";

import NoPermissionPage from "../../../components/no-permission-page";
import { processCache } from "../../../utils/page-cache";

interface Props {
  children: (
    current: L3Network,
    refetch: () => Promise<ApolloQueryResult<{ l3Network: L3Network | null }>>,
  ) => ReactNode;
}

export default function L3NetworkResource({ children }: Props) {
  const intl = useIntl();
  const [searchParams] = useSearchParams();
  const uuid = searchParams.get("uuid") || "";
  const { data, error, loading, refetch } = useQuery<{
    l3Network: L3Network | null;
  }>(l3Network, {
    variables: { uuid },
    // A new route entry or UUID must revalidate access, not use a cached result.
    fetchPolicy: "network-only",
    // A static next policy lets Apollo restore network-only when the UUID changes.
    nextFetchPolicy: "cache-first",
    // A GraphQL error can accompany a null resource; only a successful null revokes access.
    errorPolicy: "none",
    // Keep the mounted detail (and its drafts) while a background refetch runs.
    notifyOnNetworkStatusChange: false,
  });
  const current = loading ? undefined : data?.l3Network;

  useEffect(() => {
    if (current === undefined) {
      return;
    }
    const { cachedL3Networks, setCachedL3Networks } =
      useVirtualizationResourceStore.getState();
    if (current) {
      processCache(uuid, cachedL3Networks, setCachedL3Networks, current);
    } else {
      // A successful null response revokes cached access to this resource.
      setCachedL3Networks(
        cachedL3Networks.filter((entry) => entry.data?.uuid !== uuid),
      );
    }
  }, [current, uuid]);

  useActionSubscribe({
    resourceTypeList: ["Owner", "IpRange", "L3Network"],
    onFinish: () => {
      void refetch();
    },
  });

  if (error) {
    throw error;
  }

  if (loading) {
    return (
      <Spin
        fullscreen={false}
        className="flex h-full items-center justify-center"
        role="status"
        tip={intl.formatMessage({ id: "loading", defaultMessage: "Loading" })}
      />
    );
  }

  if (current === null) {
    return <NoPermissionPage />;
  }

  if (current?.uuid !== uuid) {
    throw new Error("Invalid L3 network detail result");
  }

  return children(current, refetch);
}
