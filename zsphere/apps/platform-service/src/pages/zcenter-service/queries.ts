import { gql } from "@apollo/client";

export const GET_ZCENTER_PLATFORM_SERVICE = gql`
  query platformService($serviceType: String!) {
    platformService(serviceType: $serviceType) {
      serviceType
      name
      description
      status
      healthStatus
      entryPath
      overviewPath
      version
      packageUuid
      packageName
      instanceUuid
      instanceName
      managementAddress
      lastError
      operationState
      currentStage
      progress
      currentStep
      updatedAt
    }
  }
`;

export const CHECK_PLATFORM_SERVICE_HEALTH = gql`
  mutation checkPlatformServiceHealth(
    $input: CheckPlatformServiceHealthInput!
  ) {
    checkPlatformServiceHealth(input: $input) {
      actionId
    }
  }
`;

export const UNDEPLOY_PLATFORM_SERVICE = gql`
  mutation undeployPlatformService($input: UndeployPlatformServiceInput!) {
    undeployPlatformService(input: $input) {
      actionId
    }
  }
`;
