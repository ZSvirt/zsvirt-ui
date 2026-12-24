import type { ImportCertificationFormValues } from "./schema";

export const buildImportCertificationPayload = (
  data: ImportCertificationFormValues,
  defaults: Pick<ImportCertificationFormValues, "commonName" | "organization">,
) =>
  data.importMode === "thirdParty"
    ? {
        pub: data.certFile,
        pri: data.certPrivatekey,
        chain: data.certChain,
        redirect: data.httpRedirect,
      }
    : {
        duration: String(data.validTime),
        redirect: data.httpRedirect,
        CN: data.customizeCertInfo ? data.commonName : defaults.commonName,
        O: data.customizeCertInfo ? data.organization : defaults.organization,
        OU: data.customizeCertInfo ? data.department : undefined,
        C: "CN",
        ST: data.customizeCertInfo ? data.province : undefined,
        L: data.customizeCertInfo ? data.city : undefined,
        emailAddress: data.customizeCertInfo ? data.email : undefined,
      };
