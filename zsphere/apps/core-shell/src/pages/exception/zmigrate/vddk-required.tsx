import { Button } from "@zstack/design";
import { Empty } from "@zstack/zsphere-design-biz";
import React from "react";
import { useIntl } from "react-intl";

import vddkRequiredImage from "../images/vddk-required.webp";

interface VddkRequiredProps {
  state: "missing" | "uploading" | "error";
  onGoToMigrationService: () => void;
  onRetry: () => void;
}

const VddkRequired: React.FC<VddkRequiredProps> = ({
  state,
  onGoToMigrationService,
  onRetry,
}) => {
  const intl = useIntl();

  const description =
    state === "missing"
      ? intl.formatMessage({
          id: "zmigrate.access.required.description",
          defaultMessage:
            "Make sure the migration service is enabled and the VDDK components are uploaded before using this feature.",
        })
      : state === "uploading"
        ? intl.formatMessage({
            id: "zmigrate.access.uploading.description",
            defaultMessage:
              "The VDDK components are being uploaded. Please wait. The migration service will open automatically when the upload is complete.",
          })
        : intl.formatMessage({
            id: "zmigrate.access.status.error",
            defaultMessage: "Failed to query migration service access status. Try again.",
          });

  const actionText =
    state !== "error"
      ? intl.formatMessage({
          id: "zmigrate.access.go.migrationService",
          defaultMessage: "Go to Migration Service",
        })
      : intl.formatMessage({
          id: "zmigrate.exception.retry",
          defaultMessage: "Retry",
        });

  return (
    <Empty
      className="bg-neutral-0 h-full w-full py-0"
      description={description}
      image={
        state !== "error" ? (
          <img
            src={vddkRequiredImage}
            alt="VDDK"
            className="h-25 w-30 object-contain"
          />
        ) : undefined
      }
    >
      <div className="mt-1">
        <Button
          variant="link"
          onClick={state !== "error" ? onGoToMigrationService : onRetry}
        >
          {actionText}
        </Button>
      </div>
    </Empty>
  );
};

export default VddkRequired;
