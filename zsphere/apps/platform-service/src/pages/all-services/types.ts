import type { PlatformServiceCard } from "@zstack/zsphere-types/graphql";

export type PlatformServiceType = PlatformServiceCard["serviceType"];

export type PlatformServiceCardStatus = PlatformServiceCard["status"];

export type PlatformServiceHealthStatus = PlatformServiceCard["healthStatus"];

export type PlatformServiceCardState = PlatformServiceCard;

export type PlatformServiceCardActionKey =
  | "start-onboarding"
  | "continue-onboarding"
  | "open-overview"
  | "view-progress";

export interface PlatformServiceCardViewModel extends PlatformServiceCardState {
  actionKey: PlatformServiceCardActionKey;
  targetPath: string;
  busy: boolean;
}
