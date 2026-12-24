export interface ActionInfo {
  apiId?: string;
  taskId?: string;
  actionId?: string;
  actionName?: string;
  sessionId?: string;
}

export interface GetActionInfo extends ActionInfo {
  throwOnPermissionDenied?: boolean;
  signal?: AbortSignal;
}

export interface PostActionInfo extends ActionInfo {
  trackWriteOutcome?: boolean;
}
