import { Button, Card, CardContent } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { memo } from "react";
import { useIntl } from "react-intl";
import { useNavigate } from "react-router";

import {
  formatPlatformServiceTitle,
  getPlatformServiceDefinition,
} from "../all-services/service-display-config";
import type { PlatformServiceType } from "../all-services/types";

interface ServiceDeploymentEntryProps {
  serviceType: PlatformServiceType;
}

export const ServiceDeploymentEntry = memo(function ServiceDeploymentEntry({
  serviceType,
}: ServiceDeploymentEntryProps) {
  const intl = useIntl();
  const navigate = useNavigate();
  const definition = getPlatformServiceDefinition(serviceType);
  const serviceName = formatPlatformServiceTitle(serviceType, intl);

  return (
    <div className="p-6">
      <Card className="bg-neutral-0 border border-solid border-neutral-200 shadow-sm">
        <CardContent className="flex min-h-64 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
          <div className="bg-theme-50 text-theme-600 flex size-16 items-center justify-center rounded-xl">
            <Icon type={definition.icon} className="size-8" />
          </div>
          <div>
            <div className="text-lg font-semibold text-neutral-900">
              {intl.formatMessage(
                {
                  id: "platformService.deploymentEntry.title",
                  defaultMessage: "{serviceName} is not deployed",
                },
                { serviceName },
              )}
            </div>
            <div className="mt-2 max-w-xl text-sm leading-6 text-neutral-600">
              {intl.formatMessage(
                {
                  id: "platformService.deploymentEntry.description",
                  defaultMessage:
                    "Deployment is managed from Platform Service > All Services. Go there and click Deploy on the service card to open the drawer, then complete URL upload and installation in one flow.",
                },
                { serviceName },
              )}
            </div>
          </div>
          <Button
            onClick={() =>
              navigate(
                `/virtualization-platform-service/all-services?service=${serviceType}`,
              )
            }
          >
            {intl.formatMessage({
              id: "platformService.deploymentEntry.action",
              defaultMessage: "Go to All Services",
            })}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
});
