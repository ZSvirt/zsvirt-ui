import { gql } from "@apollo/client";

export const GET_PLATFORM_SERVICES = gql`
  query platformServices {
    platformServices {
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

export const DEPLOY_PLATFORM_SERVICE = gql`
  mutation deployPlatformService($input: DeployPlatformServiceInput!) {
    deployPlatformService(input: $input) {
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

export const DELETE_PLATFORM_SERVICE_PACKAGE = gql`
  mutation deletePlatformServicePackage(
    $input: DeletePlatformServicePackageInput!
  ) {
    deletePlatformServicePackage(input: $input) {
      actionId
    }
  }
`;

export const UPLOAD_PLATFORM_SERVICE_PACKAGE = gql`
  mutation uploadPlatformServicePackage(
    $input: UploadPlatformServicePackageInput!
  ) {
    uploadPlatformServicePackage(input: $input) {
      actionId
      longJobUuid
      packageUuid
      jobResult
      transit
      uploadFileUrl
      platformService {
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
  }
`;

export const GET_PLATFORM_SERVICE_CLUSTER_HOSTS = gql`
  query platformServiceClusterHosts(
    $clusterConditions: [Condition!]
    $hostConditions: [Condition!]
  ) {
    clusterList(conditions: $clusterConditions, replyWithCount: true) {
      list {
        uuid
        name
        state
        hostNum
        zoneUuid
      }
    }
    hostList(conditions: $hostConditions, replyWithCount: true) {
      list {
        uuid
        name
        state
        status
        clusterUuid
        zoneUuid
        cluster {
          uuid
          name
          state
          zoneUuid
        }
      }
    }
  }
`;

export const CHECK_IP_AVAILABILITY = gql`
  mutation checkIpAvailability($input: CheckIpAvailabilityParam!) {
    checkIpAvailability(input: $input) {
      available
    }
  }
`;
