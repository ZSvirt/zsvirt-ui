import { useApolloClient } from "@apollo/client";
import {
  getTabSessionId,
  platformStore,
  usePlatformStore,
} from "@zstack/zsphere-platform-store";
import { Identity } from "@zstack/zsphere-types";
import type { LoginResp } from "@zstack/zsphere-types/graphql";
import { useEffect, useState } from "react";

import { getUserBySessionId } from "../../gql/user.gql";
import { useLoginRedirectStore } from "../../store/use-login-redirect-store";
import { redirect } from "../../utils/apollo";
import { isPublicPath } from "../../utils/isPublicPath";
import { fetchCurrentUserRoles } from "../../utils/use-get-zsv-role";

export function useValidateCurrentUser() {
  const accountUuid = usePlatformStore(
    (state) => state.currentUser?.accountUuid,
  );
  const sessionId = usePlatformStore((state) => state.currentUser?.sessionId);
  const client = useApolloClient();
  const [recoveryError, setRecoveryError] = useState<Error>();
  const publicPath = isPublicPath();

  useEffect(() => {
    if (accountUuid || publicPath) return;

    if (!sessionId) {
      if (window.location.pathname.startsWith("/virtualization-wizard")) return;
      const { pathname, search, hash } = window.location;
      window.location.href = `/login?redirect=${encodeURIComponent(`${pathname}${search}${hash}`)}`;
      return;
    }

    let disposed = false;
    const stillRecovering = () => !disposed && getTabSessionId() === sessionId;

    async function recoverUser() {
      const { data } = await client.query<{
        getUserBySessionId: LoginResp | null;
      }>({
        query: getUserBySessionId,
        variables: { sessionId },
        fetchPolicy: "no-cache",
      });
      if (!stillRecovering()) return;

      const user = data.getUserBySessionId;
      if (!user) {
        redirect(false, sessionId);
        return;
      }
      if (user.sessionId !== sessionId || !user.accountUuid || !user.userUuid) {
        throw new Error("Invalid identity returned for the current session");
      }

      const IAM1 = await fetchCurrentUserRoles(client);
      if (!stillRecovering()) return;
      platformStore.setState({
        currentUser: {
          sessionId: user.sessionId,
          accountUuid: user.accountUuid,
          userUuid: user.userUuid,
          currentIdentity: user.currentIdentity ?? undefined,
          IAM1,
        },
        systemView:
          user.currentIdentity === Identity.Admin ? "Admin" : "Normal",
      });
    }

    void recoverUser().catch((cause: unknown) => {
      if (!stillRecovering()) return;
      const timeout = useLoginRedirectStore.getState();
      if (timeout.visible && timeout.sessionId === sessionId) return;
      setRecoveryError(
        new Error("Unable to restore the current session", { cause }),
      );
    });
    return () => {
      disposed = true;
    };
  }, [accountUuid, client, publicPath, sessionId]);

  const recovering = !accountUuid && !publicPath && !!sessionId;
  if (recovering && recoveryError) throw recoveryError;
  return recovering;
}
