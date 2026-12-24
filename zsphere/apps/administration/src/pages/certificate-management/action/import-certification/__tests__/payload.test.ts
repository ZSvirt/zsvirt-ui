import { describe, expect, it } from "vitest";

import { buildImportCertificationPayload } from "../payload";
import type { ImportCertificationFormValues } from "../schema";

const defaults = { commonName: "localhost", organization: "localhost" };
const values: ImportCertificationFormValues = {
  importMode: "selfSigned",
  customizeCertInfo: true,
  httpRedirect: false,
  validTime: 365,
  commonName: "host.example.com",
  organization: "Example",
  department: "Engineering",
  country: "CN",
  province: "Shanghai",
  city: "Shanghai",
  email: "admin@example.com",
  certFile: "synthetic-public-content",
  certPrivatekey: "synthetic-private-content",
  certChain: "synthetic-chain-content",
};

describe("import certification payload", () => {
  it.each([false, undefined])(
    "omits hidden subjects without mutating retained form values when custom=%s",
    (customizeCertInfo) => {
      const hiddenValues = Object.freeze({
        ...values,
        customizeCertInfo,
        email: "invalid-email",
      });
      const payload = buildImportCertificationPayload(hiddenValues, defaults);

      expect(JSON.parse(JSON.stringify(payload))).toEqual({
        duration: "365",
        redirect: false,
        CN: "localhost",
        O: "localhost",
        C: "CN",
      });
      expect(hiddenValues.email).toBe("invalid-email");
      expect(hiddenValues.department).toBe("Engineering");
      expect(hiddenValues.province).toBe("Shanghai");
      expect(hiddenValues.city).toBe("Shanghai");
    },
  );

  it("preserves the visible self-signed payload", () => {
    expect(buildImportCertificationPayload(values, defaults)).toEqual({
      duration: "365",
      redirect: false,
      CN: "host.example.com",
      O: "Example",
      OU: "Engineering",
      C: "CN",
      ST: "Shanghai",
      L: "Shanghai",
      emailAddress: "admin@example.com",
    });
  });

  it("preserves the third-party payload whitelist", () => {
    expect(
      buildImportCertificationPayload(
        { ...values, importMode: "thirdParty", email: "invalid-email" },
        defaults,
      ),
    ).toEqual({
      pub: "synthetic-public-content",
      pri: "synthetic-private-content",
      chain: "synthetic-chain-content",
      redirect: false,
    });
  });
});
