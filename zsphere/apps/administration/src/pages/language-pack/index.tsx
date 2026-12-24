import { HeaderList } from "@zstack/zsphere-design-biz";
import { useUserIdentity } from "@zstack/zsphere-hooks";
import { useIntl } from "react-intl";
import { Navigate } from "react-router";

import LanguagePackSettings, {
  LanguagePackUnavailable,
} from "./language-pack-settings";

export default function LanguagePackPage() {
  const intl = useIntl();
  const { isSystemAdmin } = useUserIdentity();

  if (!isSystemAdmin) return <Navigate to="/exception/401" replace />;

  const englishOnly =
    typeof __ZSV_ENGLISH_ONLY__ === "boolean" && __ZSV_ENGLISH_ONLY__;

  return (
    <div className="min-h-full">
      <HeaderList
        title={intl.formatMessage({
          id: "menu.languagePack",
          defaultMessage: "Custom Language Packs",
        })}
      />
      <div className="px-6 py-5">
        {englishOnly ? <LanguagePackUnavailable /> : <LanguagePackSettings />}
      </div>
    </div>
  );
}
