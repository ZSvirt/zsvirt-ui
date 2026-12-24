import { UIExtendedLicenseType } from "@zstack/zsphere-types";
import { describe, expect, it } from "vitest";

import {
  getLicenseTypeString,
  handleAddonLicenses,
  normalizeLicenceType,
} from "../helper";

describe("community license identity", () => {
  it("uses the community identity for an open-source license", () => {
    expect(getLicenseTypeString({
      isOpensource: true,
      licenseType: UIExtendedLicenseType.Paid,
    })).toBe("about.community");
    expect(getLicenseTypeString({
      licenseType: UIExtendedLicenseType.Community,
    })).toBe("about.community");
  });

  it.each(["Community", "OpenSource"])("normalizes %s to community", (type) => {
    expect(normalizeLicenceType(type)).toBe("community");
  });
});

describe("handleAddonLicenses", () => {
  it("preserves an addon returned by the backend without commercial product overrides", () => {
    const baremetalAddon = {
      disable: false,
      licenseType: "AddOn",
      modules: ["baremetal"],
    };

    const result = handleAddonLicenses([baremetalAddon], {
      licenseType: UIExtendedLicenseType.Community,
    });

    expect(result.filter((addon) => addon.modules?.[0] === "baremetal"))
      .toEqual([baremetalAddon]);
  });
});
