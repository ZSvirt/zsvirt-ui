import { Injectable } from '@nestjs/common';
import { ActionInfo } from './base/types';
import { VolumeInventory } from './types'

import { ActionAdvance } from './base/action-advance'

@Injectable()
export class ChangeVolumeEncryptionAction extends ActionAdvance {

  async call(params: ChangeVolumeEncryptionActionParam, _info: ActionInfo = {}, needRecord = true): Promise<ChangeVolumeEncryptionResult> {
  const { actionId, sessionId, apiId, apiRecord } = await this.preAction(
    _info,
    needRecord,
    ChangeVolumeEncryptionAction.name,
    params,
  );
    const httpRequestPromise =  this.zsHttpService.put(`/volumes/${params.uuid}/actions`, {
      changeVolumeEncryption: params,
      systemTags: params.systemTags
    }, {
      ..._info,
      apiId,
      actionId,
      sessionId,
    });
  return this.postAction<ChangeVolumeEncryptionResult>(
    {
      ..._info,
      apiId,
      actionId,
      sessionId,
    },
    httpRequestPromise,
    needRecord,
    apiRecord,
  );
  }
}

export interface ChangeVolumeEncryptionActionParam {
  uuid: string;
  encrypted: boolean;
  systemTags?: any[];
  userTags?: any[];
  sessionId?: string;
  accessKeyId?: string;
  accessKeySecret?: string;
  requestIp?: string;
  timeout?: number;
}

export interface ChangeVolumeEncryptionResult {
  inventory?: VolumeInventory;}
