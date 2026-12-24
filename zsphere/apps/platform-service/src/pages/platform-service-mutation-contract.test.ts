import type { DocumentNode } from "graphql";
import { describe, expect, it } from "vitest";

import * as allServicesQueries from "./all-services/queries";
import * as zcenterQueries from "./zcenter-service/queries";
import * as zlrQueries from "./zlr-service/queries";

function getOperationName(document: unknown): string | undefined {
  const definition = (document as DocumentNode | undefined)?.definitions.find(
    (item) => item.kind === "OperationDefinition",
  );

  return definition?.kind === "OperationDefinition"
    ? definition.name?.value
    : undefined;
}

function expectMutation(
  queries: Record<string, unknown>,
  exportName: string,
  operationName: string,
) {
  expect(queries).toHaveProperty(exportName);
  expect(getOperationName(queries[exportName])).toBe(operationName);
}

function getSelectedFieldNames(document: unknown): string[] {
  const definition = (document as DocumentNode | undefined)?.definitions.find(
    (item) => item.kind === "OperationDefinition",
  );
  if (definition?.kind !== "OperationDefinition") {
    return [];
  }

  const operationField = definition.selectionSet.selections.find(
    (item) => item.kind === "Field",
  );
  if (operationField?.kind !== "Field" || !operationField.selectionSet) {
    return [];
  }

  return operationField.selectionSet.selections
    .filter((item) => item.kind === "Field")
    .map((item) => item.name.value);
}

describe("platform service UI mutation contract", () => {
  it("uses operation-specific mutations and removes the dispatcher mutation", () => {
    expectMutation(
      allServicesQueries,
      "DEPLOY_PLATFORM_SERVICE",
      "deployPlatformService",
    );
    expectMutation(
      allServicesQueries,
      "UNDEPLOY_PLATFORM_SERVICE",
      "undeployPlatformService",
    );
    expectMutation(
      allServicesQueries,
      "DELETE_PLATFORM_SERVICE_PACKAGE",
      "deletePlatformServicePackage",
    );
    expectMutation(
      allServicesQueries,
      "UPLOAD_PLATFORM_SERVICE_PACKAGE",
      "uploadPlatformServicePackage",
    );
    expect(
      getSelectedFieldNames(allServicesQueries.GET_PLATFORM_SERVICES),
    ).toContain("packageUuid");
    expect(
      getSelectedFieldNames(allServicesQueries.GET_PLATFORM_SERVICES),
    ).not.toContain("backupStorageType");
    expect(
      getSelectedFieldNames(allServicesQueries.GET_PLATFORM_SERVICES),
    ).not.toContain("backupStorageFsid");

    expectMutation(
      zcenterQueries,
      "CHECK_PLATFORM_SERVICE_HEALTH",
      "checkPlatformServiceHealth",
    );
    expect(
      getSelectedFieldNames(zcenterQueries.CHECK_PLATFORM_SERVICE_HEALTH),
    ).toContain("actionId");
    expect(
      getSelectedFieldNames(zcenterQueries.CHECK_PLATFORM_SERVICE_HEALTH),
    ).not.toContain("healthStatus");
    expectMutation(
      zcenterQueries,
      "UNDEPLOY_PLATFORM_SERVICE",
      "undeployPlatformService",
    );

    expectMutation(
      zlrQueries,
      "UPLOAD_PLATFORM_SERVICE_PACKAGE",
      "uploadPlatformServicePackage",
    );
    expectMutation(
      zlrQueries,
      "DEPLOY_PLATFORM_SERVICE",
      "deployPlatformService",
    );
    expectMutation(
      zlrQueries,
      "CHECK_PLATFORM_SERVICE_HEALTH",
      "checkPlatformServiceHealth",
    );
    expect(
      getSelectedFieldNames(zlrQueries.CHECK_PLATFORM_SERVICE_HEALTH),
    ).toContain("actionId");
    expect(
      getSelectedFieldNames(zlrQueries.CHECK_PLATFORM_SERVICE_HEALTH),
    ).not.toContain("healthStatus");
    expectMutation(
      zlrQueries,
      "UNDEPLOY_PLATFORM_SERVICE",
      "undeployPlatformService",
    );

    expect(allServicesQueries).not.toHaveProperty(
      "RUN_PLATFORM_SERVICE_ACTION",
    );
    expect(zcenterQueries).not.toHaveProperty("RUN_PLATFORM_SERVICE_ACTION");
    expect(zlrQueries).not.toHaveProperty("RUN_PLATFORM_SERVICE_ACTION");
  });
});
