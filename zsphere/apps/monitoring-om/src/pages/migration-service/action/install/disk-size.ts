import { parseNumber } from "@zstack/zsphere-utils";

export const MINIMUM_MIGRATION_SERVICE_DISK_SIZE = parseNumber(100, "GB");

interface DiskSizeValue {
  number?: number;
  unit?: string;
}

export const isMigrationServiceDiskSizeValid = (
  value?: DiskSizeValue,
): boolean => {
  if (typeof value?.number !== "number" || !Number.isFinite(value.number)) {
    return false;
  }

  return (
    parseNumber(value.number, value.unit ?? "B") >=
    MINIMUM_MIGRATION_SERVICE_DISK_SIZE
  );
};
