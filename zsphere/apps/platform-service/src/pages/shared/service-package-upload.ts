const LOCAL_UPLOAD_URL_PREFIX = "upload://";

export type ServicePackageUploadMethod = "url" | "local";

export interface ServicePackageUploadInput {
  uploadMethod: ServicePackageUploadMethod;
  url?: string;
  localFileName?: string;
}

export interface ServicePackageUploadPayload {
  uploadMethod: ServicePackageUploadMethod;
  url?: string;
  localFileName?: string;
}

export function createLocalPackageUploadUrl(fileName: string): string {
  const normalizedFileName = fileName.trim();
  if (normalizedFileName.startsWith(LOCAL_UPLOAD_URL_PREFIX)) {
    return normalizedFileName;
  }
  return `${LOCAL_UPLOAD_URL_PREFIX}${normalizedFileName}`;
}

export function buildServicePackageUploadPayload(
  input: ServicePackageUploadInput,
): ServicePackageUploadPayload {
  if (input.uploadMethod === "url") {
    return {
      uploadMethod: "url",
      url: input.url?.trim(),
      localFileName: undefined,
    };
  }

  const localFileName = input.localFileName?.trim();

  return {
    uploadMethod: "local",
    url: localFileName ? createLocalPackageUploadUrl(localFileName) : undefined,
    localFileName,
  };
}
