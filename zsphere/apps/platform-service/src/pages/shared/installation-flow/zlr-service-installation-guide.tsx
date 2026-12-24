"use client";

import type { HTMLAttributes } from "react";
import { memo } from "react";
import { useIntl } from "react-intl";

import { InstallationGuide } from "./installation-guide";

export interface ZlrServiceInstallationGuideProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "title"
> {}

function ZlrServiceInstallationGuideComponent({
  className,
  ...rest
}: ZlrServiceInstallationGuideProps) {
  const intl = useIntl();

  return (
    <InstallationGuide
      className={className}
      title={intl.formatMessage({
        id: "platformService.zlr.guide.flow.title",
        defaultMessage: "ZLR disaster recovery service workflow guide",
      })}
      steps={[
        {
          title: intl.formatMessage({
            id: "platformService.zlr.guide.step.uploadPackage",
            defaultMessage: "Upload ZLR service package",
          }),
        },
        {
          title: intl.formatMessage({
            id: "platformService.zlr.guide.step.deployService",
            defaultMessage: "Deploy ZLR service",
          }),
        },
        {
          title: intl.formatMessage({
            id: "platformService.zlr.guide.step.initializeSite",
            defaultMessage: "Initialize disaster recovery site",
          }),
        },
        {
          title: intl.formatMessage({
            id: "platformService.zlr.guide.step.configureProtection",
            defaultMessage: "Configure disaster recovery protection",
          }),
        },
      ]}
      prerequisiteTitle={intl.formatMessage({
        id: "platformService.zlr.guide.prerequisiteTitle",
        defaultMessage: "Before Deployment",
      })}
      prerequisites={[
        intl.formatMessage({
          id: "platformService.zlr.guide.packageReady",
          defaultMessage: "The ZLR service package is ready.",
        }),
        intl.formatMessage({
          id: "platformService.zlr.guide.platformReady",
          defaultMessage:
            "The current platform license and disaster recovery site prerequisites have been verified.",
        }),
        intl.formatMessage({
          id: "platformService.zlr.guide.resourcesReady",
          defaultMessage:
            "The target cluster, image storage, primary storage, network, and service VM specifications are planned.",
        }),
      ]}
      {...rest}
    />
  );
}

export const ZlrServiceInstallationGuide = memo(
  ZlrServiceInstallationGuideComponent,
);
ZlrServiceInstallationGuide.displayName = "ZlrServiceInstallationGuide";
