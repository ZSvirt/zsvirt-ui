const SOFTWARE_PACKAGE_UPLOAD_SYSTEM_TAG_PREFIX = 'uploadSoftwarePackage'

export function buildSoftwarePackageUploadSystemTags(hash: string): string[] {
  return [`${SOFTWARE_PACKAGE_UPLOAD_SYSTEM_TAG_PREFIX}::${hash}`]
}

export function resolveSoftwarePackageUploadSystemTags(
  url: string | undefined,
  hash: string | undefined
): string[] | undefined {
  if (!url?.startsWith('upload://') || !hash) {
    return undefined
  }

  return buildSoftwarePackageUploadSystemTags(hash)
}
