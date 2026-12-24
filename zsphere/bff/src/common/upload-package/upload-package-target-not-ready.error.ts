export class UploadPackageTargetNotReadyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UploadPackageTargetNotReadyError'
  }
}
