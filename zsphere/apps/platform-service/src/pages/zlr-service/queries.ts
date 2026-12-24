import { gql } from "@apollo/client";

export const GET_ZLR_PLATFORM_SERVICE = gql`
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

export const GET_ZLR_UNINSTALL_PRECHECK = gql`
  query zlrUninstallPrecheck($uuid: String!) {
    zlrUninstallPrecheck(uuid: $uuid) {
      canShutdown
      hasReplicationTasks
      replicationTaskCount
    }
  }
`;

export const UPLOAD_PLATFORM_SERVICE_PACKAGE = gql`
  mutation uploadPlatformServicePackage(
    $input: UploadPlatformServicePackageInput!
  ) {
    uploadPlatformServicePackage(input: $input) {
      actionId
    }
  }
`;

export const DEPLOY_PLATFORM_SERVICE = gql`
  mutation deployPlatformService($input: DeployPlatformServiceInput!) {
    deployPlatformService(input: $input) {
      actionId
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
