export const supportedPointLabelNames = [
  "CPUNum",
  "DiskDeviceLetter",
  "MountPoint",
  "NetworkDeviceLetter",
  "InterfaceName",
] as const;

export type PointLabelName = (typeof supportedPointLabelNames)[number];

export type AlarmLabelValue = string | string[] | undefined;
export type AlarmLabelValues = Record<string, AlarmLabelValue>;

export interface AlarmMetricDefinition {
  labelNames?: string[];
  tags?: string[];
  filterLabels?: string;
}

export interface AlarmResource {
  uuid?: string;
  cpuNum?: number;
  CPUNum?: number;
  hardwareInfo?: {
    cpuNum?: number;
  };
  [key: string]: unknown;
}

export type MetricLabelRow = Partial<Record<string, string | null>>;

const supportedPointLabelNameSet = new Set<string>(supportedPointLabelNames);
const supportedPointConfigNamespaces = new Set([
  "ZStack/VM",
  "ZStack/BaremetalVM",
]);

export function getPointLabelNames(
  metric?: AlarmMetricDefinition,
): PointLabelName[] {
  if (!metric?.tags?.length || metric.tags.includes("or")) {
    return [];
  }

  return (metric.labelNames ?? [])
    .slice(1)
    .filter((label): label is PointLabelName =>
      supportedPointLabelNameSet.has(label),
    );
}

export function shouldShowPointConfig({
  namespace,
  metric,
  metricName,
  resources,
  resourceUuid,
}: {
  namespace: string;
  metric?: AlarmMetricDefinition;
  metricName: string;
  resources: AlarmResource[];
  resourceUuid?: string;
}): boolean {
  return (
    supportedPointConfigNamespaces.has(namespace) &&
    getPointLabelNames(metric).length > 0 &&
    (resources.length === 1 || Boolean(resourceUuid)) &&
    metricName !== "LoadBalancerBackendStatus"
  );
}

export function getResourceLabelValues({
  metric,
  resources,
  resourceUuid,
}: {
  metric?: AlarmMetricDefinition;
  resources: AlarmResource[];
  resourceUuid?: string;
}): AlarmLabelValues {
  const resourceLabelName = metric?.labelNames?.[0];
  if (!resourceLabelName) {
    return {};
  }

  const resourceUuids = resourceUuid
    ? [resourceUuid]
    : resources
        .map(({ uuid }) => uuid)
        .filter((uuid): uuid is string => Boolean(uuid));

  return resourceUuids.length ? { [resourceLabelName]: resourceUuids } : {};
}

export function buildAlarmLabels({
  metric,
  resources,
  resourceUuid,
  specified,
  pointLabelValues,
}: {
  metric?: AlarmMetricDefinition;
  resources: AlarmResource[];
  resourceUuid?: string;
  specified: boolean;
  pointLabelValues: Partial<Record<PointLabelName, string>>;
}): AlarmLabelValues[] {
  const labels = getResourceLabelValues({
    metric,
    resources,
    resourceUuid,
  });

  if (specified) {
    getPointLabelNames(metric).forEach((label) => {
      labels[label] = pointLabelValues[label];
    });
  }

  return [labels];
}

export function isPointConfigComplete(
  labels: AlarmLabelValues[] | undefined,
  pointLabelNames: PointLabelName[],
): boolean {
  const currentLabels = labels?.[0] ?? {};
  const isSpecified = pointLabelNames.some((label) =>
    Object.prototype.hasOwnProperty.call(currentLabels, label),
  );

  if (!isSpecified) {
    return true;
  }

  return pointLabelNames.every((label) => Boolean(currentLabels[label]));
}

export function getCpuCount(
  resources: AlarmResource[],
  sourceCpuNum?: number,
): number {
  const resource = resources[0];
  const value =
    resource?.cpuNum ??
    resource?.hardwareInfo?.cpuNum ??
    resource?.CPUNum ??
    sourceCpuNum ??
    0;
  const cpuCount = Number(value);

  return Number.isInteger(cpuCount) && cpuCount > 0 ? cpuCount : 0;
}

export function getPointLabelOptions({
  label,
  labelNames,
  metricName,
  metricLabelRows,
  selectedValues,
  cpuCount,
}: {
  label: PointLabelName;
  labelNames: string[];
  metricName: string;
  metricLabelRows: MetricLabelRow[];
  selectedValues: Partial<Record<PointLabelName, string>>;
  cpuCount: number;
}): string[] {
  if (label === "CPUNum" && metricName !== "CpuTemperature") {
    return Array.from({ length: cpuCount }, (_, index) => String(index));
  }

  const currentIndex = labelNames.indexOf(label);
  const precedingLabels = labelNames.slice(0, Math.max(currentIndex, 0));
  const options = metricLabelRows
    .filter((row) =>
      precedingLabels.every((precedingLabel) => {
        const selectedValue = selectedValues[precedingLabel as PointLabelName];
        return !selectedValue || row[precedingLabel] === selectedValue;
      }),
    )
    .map((row) => row[label])
    .filter((value): value is string => Boolean(value));

  return [...new Set(options)].sort((first, second) =>
    first.localeCompare(second, undefined, { numeric: true }),
  );
}
