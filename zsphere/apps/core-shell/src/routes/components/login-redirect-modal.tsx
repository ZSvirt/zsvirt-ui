import { DialogWeak } from "@zstack/zsphere-design-biz";
import { endTabSession, platformStore } from "@zstack/zsphere-platform-store";
import { useIntl } from "react-intl";
import { useNavigate } from "react-router";

import { useLoginRedirectStore } from "../../store/use-login-redirect-store";

export default function LoginRedirectModal() {
  const intl = useIntl();
  const navigate = useNavigate();
  const { visible, setVisible, forceLogout, sessionId } =
    useLoginRedirectStore();

  return (
    <DialogWeak
      visible={visible}
      setVisible={setVisible}
      type="warning"
      title={
        forceLogout
          ? intl.formatMessage({
              id: "login.exception",
              defaultMessage: "Login Exception",
            })
          : intl.formatMessage({
              id: "session.timeout",
              defaultMessage: "Session Timeout",
            })
      }
      description={
        forceLogout
          ? intl.formatMessage({
              id: "login.exception.description",
              defaultMessage:
                "Your account is currently logged in to another device. Please pay attention to your account security.",
            })
          : intl.formatMessage({
              id: "session.timeout.description",
              defaultMessage: "Session timeout. Please log in again.",
            })
      }
      onConfirm={() => {
        const currentPath = window.location.pathname;
        const currentSearch = window.location.search || "";
        const currentHash = window.location.hash || "";

        setVisible(false);
        endTabSession(sessionId);

        const loginUrl =
          currentPath === "/" ||
          currentPath === "/login" ||
          currentPath.startsWith("/exception")
            ? "/login"
            : `/login?redirect=${encodeURIComponent(`${currentPath}${currentSearch}${currentHash}`)}`;

        if (forceLogout) {
          platformStore.setState({ currentUser: {}, authMap: new Map() });
          navigate(loginUrl);
          return;
        }

        // Restart the current tab so re-login fetches permissions for the new account.
        window.location.assign(loginUrl);
      }}
    />
  );
}
