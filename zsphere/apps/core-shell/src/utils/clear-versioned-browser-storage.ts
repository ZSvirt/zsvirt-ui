import { APPEARANCE_STORAGE_KEY } from "@zstack/zsphere-appearance";

/** Display preferences belong to this browser, not to a server build version.
 * Invalid preferences remain available for the appearance UI to report/reset.
 */
export function clearVersionedBrowserStorage() {
  for (const key of Object.keys(localStorage)) {
    if (
      key !== APPEARANCE_STORAGE_KEY &&
      key !== "locale" &&
      key !== "umi_locale"
    ) {
      localStorage.removeItem(key);
    }
  }
  sessionStorage.clear();
}
