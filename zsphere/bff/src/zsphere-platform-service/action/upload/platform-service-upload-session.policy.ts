import { Injectable, OnModuleInit } from '@nestjs/common'

import {
  UploadSessionPolicy,
  UploadSessionPolicyRegistry
} from '@/upload-session/upload-session-policy.registry'

@Injectable()
export class PlatformServiceUploadSessionPolicy implements OnModuleInit {
  private readonly policy: UploadSessionPolicy = {
    uploadType: 'platformServicePackage',
    recovery: 'disabled',
    failedLongJobHandling: 'terminal',
    failedLongJobLogReason: 'platform-service-failed-longjob-not-retryable',
    recreateJobRejectedMessage:
      'Platform service package upload retry cannot reuse common software package retry',
    terminalUploadMessage: (longJobUuid, status) =>
      `Upload long job ${longJobUuid} is ${status}; platform service package upload cannot recreate a failed job.`
  }

  constructor(private readonly policyRegistry: UploadSessionPolicyRegistry) {}

  onModuleInit(): void {
    this.policyRegistry.register(this.policy)
  }
}
