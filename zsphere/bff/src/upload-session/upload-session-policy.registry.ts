import { Injectable } from '@nestjs/common'

import type { UploadSessionStatus, UploadSessionType } from './upload-session.service'

export type UploadRecovery = 'enabled' | 'disabled'
export type FailedLongJobHandling = 'retry' | 'terminal'

export interface UploadSessionPolicy {
  uploadType: UploadSessionType
  recovery: UploadRecovery
  failedLongJobHandling: FailedLongJobHandling
  failedLongJobLogReason?: string
  recreateJobRejectedMessage?: string
  terminalUploadMessage?: (longJobUuid: string, status: UploadSessionStatus) => string
}

const DEFAULT_POLICY = {
  recovery: 'enabled',
  failedLongJobHandling: 'retry'
} as const

@Injectable()
export class UploadSessionPolicyRegistry {
  private readonly policies = new Map<UploadSessionType, UploadSessionPolicy>()

  register(policy: UploadSessionPolicy): void {
    const existing = this.policies.get(policy.uploadType)
    if (existing === policy) {
      return
    }
    if (existing) {
      throw new Error(`Upload session policy is already registered for ${policy.uploadType}`)
    }
    this.policies.set(policy.uploadType, policy)
  }

  resolve(uploadType: UploadSessionType): UploadSessionPolicy {
    return (
      this.policies.get(uploadType) ?? {
        uploadType,
        ...DEFAULT_POLICY
      }
    )
  }
}
