import { describe, expect, it } from "vitest";

import enUS from "../../../../../../../../packages/i18n/src/zstack/zsv/locale/en-US.json";
import zhCN from "../../../../../../../../packages/i18n/src/zstack/zsv/locale/zh-CN.json";
import metricConfigSource from "../../../../../../../shared/components/src/use-metric-name-config/index.tsx?raw";
import deviceSelectorSource from "../components/device-selector.tsx?raw";
import resourceSelectorSource from "../components/resource-selector.tsx?raw";
import createBasicConfigSource from "../create/basic-config.tsx?raw";
import modifyBasicConfigSource from "../modify/basic-config.tsx?raw";
import metricLabels from "./MetricLabels.json";
import metrics from "./Metrics.json";
import metricsCat from "./MetricsCat.json";

interface ExpectedMetric {
  namespace: "ZStack/VM" | "ZStack/Host";
  category: "CPU" | "Disk" | "Network";
  metricName: string;
  labelNames: string[];
  tag: "range::multiple" | "range::optional";
  unit: "ms" | "percent" | "count";
  max: 60000 | 1000 | 100;
  units: Record<string, number>;
}

const expectedMetrics: ExpectedMetric[] = [
  {
    namespace: "ZStack/VM",
    category: "CPU",
    metricName: "CPUReadyTimeMilliseconds",
    labelNames: ["VMUuid"],
    tag: "range::multiple",
    unit: "ms",
    max: 60000,
    units: { ms: 1, s: 1000 },
  },
  {
    namespace: "ZStack/VM",
    category: "CPU",
    metricName: "VCPUReadyTimeMilliseconds",
    labelNames: ["VMUuid", "VCPUId"],
    tag: "range::optional",
    unit: "ms",
    max: 60000,
    units: { ms: 1, s: 1000 },
  },
  {
    namespace: "ZStack/VM",
    category: "CPU",
    metricName: "CPUReadinessPercent",
    labelNames: ["VMUuid"],
    tag: "range::multiple",
    unit: "percent",
    max: 100,
    units: { "%": 1 },
  },
  {
    namespace: "ZStack/VM",
    category: "CPU",
    metricName: "VCPUReadinessPercent",
    labelNames: ["VMUuid", "VCPUId"],
    tag: "range::optional",
    unit: "percent",
    max: 100,
    units: { "%": 1 },
  },
  {
    namespace: "ZStack/VM",
    category: "Disk",
    metricName: "DiskAverageReadLatencyMilliseconds",
    labelNames: ["VMUuid"],
    tag: "range::multiple",
    unit: "ms",
    max: 1000,
    units: { ms: 1 },
  },
  {
    namespace: "ZStack/VM",
    category: "Disk",
    metricName: "DiskAverageWriteLatencyMilliseconds",
    labelNames: ["VMUuid"],
    tag: "range::multiple",
    unit: "ms",
    max: 1000,
    units: { ms: 1 },
  },
  {
    namespace: "ZStack/VM",
    category: "Disk",
    metricName: "DiskReadLatencyMilliseconds",
    labelNames: ["VMUuid", "DiskName"],
    tag: "range::optional",
    unit: "ms",
    max: 1000,
    units: { ms: 1 },
  },
  {
    namespace: "ZStack/VM",
    category: "Disk",
    metricName: "DiskWriteLatencyMilliseconds",
    labelNames: ["VMUuid", "DiskName"],
    tag: "range::optional",
    unit: "ms",
    max: 1000,
    units: { ms: 1 },
  },
  {
    namespace: "ZStack/VM",
    category: "Network",
    metricName: "NetworkReceiveDroppedPackets",
    labelNames: ["VMUuid", "NicName"],
    tag: "range::optional",
    unit: "count",
    max: 100,
    units: { count: 1 },
  },
  {
    namespace: "ZStack/VM",
    category: "Network",
    metricName: "NetworkTransmitDroppedPackets",
    labelNames: ["VMUuid", "NicName"],
    tag: "range::optional",
    unit: "count",
    max: 100,
    units: { count: 1 },
  },
  {
    namespace: "ZStack/Host",
    category: "CPU",
    metricName: "CPUReadyTimeMilliseconds",
    labelNames: ["HostUuid"],
    tag: "range::multiple",
    unit: "ms",
    max: 60000,
    units: { ms: 1, s: 1000 },
  },
  {
    namespace: "ZStack/Host",
    category: "CPU",
    metricName: "CPUReadyTimeMillisecondsByCPU",
    labelNames: ["HostUuid", "CPUNum"],
    tag: "range::optional",
    unit: "ms",
    max: 60000,
    units: { ms: 1, s: 1000 },
  },
  {
    namespace: "ZStack/Host",
    category: "CPU",
    metricName: "CPUReadinessPercent",
    labelNames: ["HostUuid"],
    tag: "range::multiple",
    unit: "percent",
    max: 100,
    units: { "%": 1 },
  },
  {
    namespace: "ZStack/Host",
    category: "Disk",
    metricName: "DiskReadLatencyMilliseconds",
    labelNames: ["HostUuid", "DiskName"],
    tag: "range::optional",
    unit: "ms",
    max: 1000,
    units: { ms: 1 },
  },
  {
    namespace: "ZStack/Host",
    category: "Disk",
    metricName: "DiskWriteLatencyMilliseconds",
    labelNames: ["HostUuid", "DiskName"],
    tag: "range::optional",
    unit: "ms",
    max: 1000,
    units: { ms: 1 },
  },
  {
    namespace: "ZStack/Host",
    category: "Network",
    metricName: "NetworkReceiveDroppedPackets",
    labelNames: ["HostUuid", "NicName"],
    tag: "range::optional",
    unit: "count",
    max: 100,
    units: { count: 1 },
  },
  {
    namespace: "ZStack/Host",
    category: "Network",
    metricName: "NetworkTransmitDroppedPackets",
    labelNames: ["HostUuid", "NicName"],
    tag: "range::optional",
    unit: "count",
    max: 100,
    units: { count: 1 },
  },
];

const genericMetricIds = [
  "CPUReadyTimeMilliseconds",
  "VCPUReadyTimeMilliseconds",
  "CPUReadinessPercent",
  "VCPUReadinessPercent",
  "CPUReadyTimeMillisecondsByCPU",
  "DiskAverageReadLatencyMilliseconds",
  "DiskAverageWriteLatencyMilliseconds",
  "DiskReadLatencyMilliseconds",
  "DiskWriteLatencyMilliseconds",
  "NetworkReceiveDroppedPackets",
  "NetworkTransmitDroppedPackets",
];

const validationIds = [
  "alarm.performance.device.required",
  "alarm.performance.resource.invalid",
  "alarm.performance.submit.failed",
  "alarm.performance.threshold.invalid",
  "alarm.performance.threshold.range",
  "alarm.performance.threshold.unit",
  "alarm.performance.threshold.unit.invalid",
  "unit.millisecond.short",
  "zwatchAlarm.label.vCPUId",
];

const deviceMessageDefaults = {
  "zwatchAlarm.device.vcpu": "vCPU",
  "zwatchAlarm.device.cpu": "CPU",
  "zwatchAlarm.device.disk": "磁盘",
  "zwatchAlarm.device.nic": "网卡",
  "zwatchAlarm.device.singleResourceRequired": "该报警条目只能选择一个资源",
  "zwatchAlarm.device.selectResourceFirst": "请先选择资源",
  "zwatchAlarm.device.invalidResource": "所选资源标识无效，无法加载设备",
  "zwatchAlarm.device.loading": "正在加载设备...",
  "zwatchAlarm.device.queryError": "加载设备失败，请重试",
  "zwatchAlarm.device.invalidResponse": "设备标签数据无效，请联系管理员",
  "zwatchAlarm.device.empty": "所选资源没有可用设备",
  "zwatchAlarm.device.label": "设备",
  "zwatchAlarm.device.placeholder": "请选择设备",
  "zwatchAlarm.device.required": "请选择设备",
  "zwatchAlarm.device.invalidConfig": "报警指标设备标签配置无效",
  "zwatchAlarm.resource.invalidLabels": "报警器资源标签无效，无法回填资源",
  "zwatchAlarm.device.unsupportedMultipleResources":
    "设备级报警包含多个资源，无法安全编辑",
  "zwatchAlarm.device.invalidStoredLabel": "设备级报警标签无效，无法安全编辑",
  "zwatchAlarm.resource.queryError": "加载报警器资源失败，请重试",
  "zwatchAlarm.resource.invalidResponse": "报警器资源数据无效，请联系管理员",
} as const;

const displayIds = expectedMetrics.flatMap(({ namespace, metricName }) => {
  const resource = namespace === "ZStack/VM" ? "vm" : "host";
  return [
    `metric.name.${resource}.${metricName}`,
    `metric.name.${resource}.${metricName}.in.select`,
  ];
});

const localeMaps = { zhCN, enUS } as const;
const alarmWorkflowSource = [
  deviceSelectorSource,
  resourceSelectorSource,
  createBasicConfigSource,
  modifyBasicConfigSource,
].join("\n");

describe("ZSPHER-328 alarm metric catalog", () => {
  it("defines all 17 resource and metric contracts", () => {
    expect(expectedMetrics).toHaveLength(17);

    expectedMetrics.forEach((expected) => {
      const metric = metrics[expected.namespace][
        expected.metricName as keyof (typeof metrics)[typeof expected.namespace]
      ] as {
        namespace: string;
        name: string;
        labelNames: string[];
        tags: string[];
        unit: string;
        alarmThreshold: {
          min: number;
          max: number;
          units: Record<string, number>;
        };
      };

      expect(metric).toMatchObject({
        namespace: expected.namespace,
        name: expected.metricName,
        labelNames: expected.labelNames,
        tags: [expected.tag],
        unit: expected.unit,
        alarmThreshold: {
          min: 1,
          max: expected.max,
          units: expected.units,
        },
      });
      expect(metricsCat[expected.namespace][expected.category]).toContain(
        expected.metricName,
      );
    });
  });

  it("registers every device label used by the catalog", () => {
    expect(metricLabels).toMatchObject({
      CPUNum: { inputType: "dropDown" },
      VCPUId: { inputType: "dropDown" },
      DiskName: { inputType: "dropDown" },
      NicName: { inputType: "dropDown" },
    });
  });

  it("keeps display ids static and present in every locale", () => {
    const ids = [
      ...new Set([
        ...genericMetricIds,
        ...displayIds,
        ...validationIds,
        ...Object.keys(deviceMessageDefaults),
      ]),
    ];

    ids.forEach((id) => {
      Object.values(localeMaps).forEach((locale) => {
        expect(locale[id as keyof typeof locale]).toEqual(expect.any(String));
        expect(locale[id as keyof typeof locale]).not.toBe("");
      });
    });

    displayIds.forEach((id) => {
      expect(metricConfigSource).toContain(`id: "${id}"`);
    });
  });

  it("keeps device workflow ids aligned with Chinese default messages", () => {
    Object.entries(deviceMessageDefaults).forEach(([id, defaultMessage]) => {
      expect(zhCN[id as keyof typeof zhCN]).toBe(defaultMessage);
      expect(alarmWorkflowSource).toContain(`id: "${id}"`);
      expect(alarmWorkflowSource).toContain(
        `defaultMessage: "${defaultMessage}"`,
      );
    });
  });

  it("keeps threshold range ICU placeholders aligned across locales", () => {
    const getPlaceholders = (message: string) =>
      [...message.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort();

    Object.values(localeMaps).forEach((locale) => {
      expect(
        getPlaceholders(locale["alarm.performance.threshold.range"]),
      ).toEqual(["max", "min", "unit"]);
    });
  });
});
