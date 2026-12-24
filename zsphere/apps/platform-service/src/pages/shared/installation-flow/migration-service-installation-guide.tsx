"use client";

import { Tooltip } from "@zstack/design";
import { Icon } from "@zstack/icon";
import type { HTMLAttributes, ReactNode, RefObject } from "react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";

type IconType = Parameters<typeof Icon>[0]["type"];
type IconColor = Parameters<typeof Icon>[0]["color"];
type IconColorNumber = Parameters<typeof Icon>[0]["colorNumber"];

interface FlowLayout {
  svgWidth: number;
  nodeW: number;
  getNodeX: (index: number) => number;
}

interface FlowProps {
  layout: FlowLayout;
}

interface NodeConfig {
  x: number;
  y: number;
  label: string;
  bg: string;
  border: string;
  nodeW: number;
  icon: IconType;
  iconColor: IconColor;
  iconColorNumber: IconColorNumber;
  infoTooltip?: ReactNode;
}

interface FlowNodeDefinition {
  id: string;
  label: string;
  bg: string;
  border: string;
  icon: IconType;
  iconColor: IconColor;
  iconColorNumber: IconColorNumber;
  infoTooltip?: ReactNode;
}

export interface MigrationServiceInstallationGuideProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "title"
> {}

const NODE_COUNT = 5;
const NODE_H = 40;
const NODE_RX = 8;
const FLOW_ARROW_STROKE_WIDTH = 1;
const FLOW_NODE_LABEL_FONT_SIZE = 12;
const SVG_PADDING = 16;
const MIN_GAP = 12;
const MAX_GAP = 32;
const DEFAULT_NODE_W = 220;
const MIN_NODE_W = 140;
const DEFAULT_GUIDE_WIDTH = 868;

const LIGHT_BLUE_BG = "var(--info-50)";
const LIGHT_BLUE_BORDER = "var(--info-200)";
const LIGHT_GRAY_BG = "var(--neutral-100)";
const LIGHT_GRAY_BORDER = "var(--neutral-300)";
const LIGHT_GREEN_BG = "var(--positive-50)";
const LIGHT_GREEN_BORDER = "var(--positive-200)";
const LIGHT_YELLOW_BG = "var(--alert-50)";
const LIGHT_YELLOW_BORDER = "var(--alert-200)";
const LIGHT_PURPLE_BG = "var(--pending-50)";
const LIGHT_PURPLE_BORDER = "var(--pending-200)";
const ARROW_COLOR = "var(--info-200)";
const TEXT_COLOR = "var(--neutral-700)";
const SEPARATOR_COLOR = "var(--neutral-400)";
const SECONDARY_TEXT_COLOR = "var(--neutral-500)";
const SEPARATOR_BG = "var(--neutral-100)";

const joinClassNames = (...values: Array<string | undefined>) =>
  values.filter(Boolean).join(" ");

const NODE_ICON_LEFT = 10;
const NODE_ICON_SIZE = 16;
const ICON_TEXT_GAP = 8;
const NODE_RIGHT_PAD = 8;
const INFO_ICON_GAP = 4;

function computeLayout(containerWidth: number): FlowLayout {
  const availableWidth = Math.max(containerWidth, DEFAULT_GUIDE_WIDTH);
  const gapSpaceDefault =
    availableWidth - 2 * SVG_PADDING - NODE_COUNT * DEFAULT_NODE_W;
  const rawGapDefault = gapSpaceDefault / (NODE_COUNT - 1);

  if (rawGapDefault >= MIN_GAP) {
    const gap = Math.min(MAX_GAP, rawGapDefault);
    const nodeW = DEFAULT_NODE_W;
    const totalW = NODE_COUNT * nodeW + (NODE_COUNT - 1) * gap;
    const svgWidth = Math.max(availableWidth, totalW + 2 * SVG_PADDING);
    const startX = (svgWidth - totalW) / 2;

    return {
      svgWidth,
      nodeW,
      getNodeX: (index) => startX + index * (nodeW + gap),
    };
  }

  const gap = MIN_GAP;
  const availableForNodes =
    availableWidth - 2 * SVG_PADDING - (NODE_COUNT - 1) * gap;
  const nodeW = Math.max(
    MIN_NODE_W,
    Math.min(DEFAULT_NODE_W, availableForNodes / NODE_COUNT),
  );
  const totalW = NODE_COUNT * nodeW + (NODE_COUNT - 1) * gap;
  const svgWidth = Math.max(availableWidth, totalW + 2 * SVG_PADDING);
  const startX = (svgWidth - totalW) / 2;

  return {
    svgWidth,
    nodeW,
    getNodeX: (index) => startX + index * (nodeW + gap),
  };
}

function useContainerWidth(): {
  containerRef: RefObject<HTMLDivElement>;
  width: number;
} {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_GUIDE_WIDTH);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }

    const applyWidth = (nextWidth: number) => {
      if (nextWidth > 0) {
        setWidth(nextWidth);
      }
    };

    applyWidth(element.clientWidth);

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      applyWidth(entry?.contentRect.width ?? 0);
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  return { containerRef, width };
}

function PlainTooltip({ children }: { children: string }) {
  return (
    <span className="whitespace-pre-line">
      {children.replace(/^###\s*/gm, "").replace(/\n{3,}/g, "\n\n")}
    </span>
  );
}

const ArrowDefs = memo(function ArrowDefs() {
  return (
    <defs>
      <marker
        id="migrationServiceFlowArrowHead"
        markerHeight="5"
        markerWidth="6"
        orient="auto"
        refX="5.5"
        refY="2.5"
      >
        <path d="M0,0 L6,2.5 L0,5 Z" fill={ARROW_COLOR} />
      </marker>
    </defs>
  );
});

const SeparatorArrowDefs = memo(function SeparatorArrowDefs() {
  return (
    <defs>
      <marker
        id="migrationServiceSeparatorArrowHead"
        markerHeight="6"
        markerWidth="8"
        orient="auto"
        refX="7"
        refY="3"
      >
        <path d="M0,0 L8,3 L0,6 Z" fill={SEPARATOR_COLOR} />
      </marker>
    </defs>
  );
});

const renderArrow = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  key: string,
) => (
  <line
    key={key}
    markerEnd="url(#migrationServiceFlowArrowHead)"
    stroke={ARROW_COLOR}
    strokeWidth={FLOW_ARROW_STROKE_WIDTH}
    x1={x1}
    x2={x2}
    y1={y1}
    y2={y2}
  />
);

const FlowNode = memo(function FlowNode({
  x,
  y,
  label,
  bg,
  border,
  nodeW,
  icon,
  iconColor,
  iconColorNumber,
  infoTooltip,
}: NodeConfig) {
  const textLeft = NODE_ICON_LEFT + NODE_ICON_SIZE + ICON_TEXT_GAP;
  const textAreaWidth = nodeW - textLeft - NODE_RIGHT_PAD;

  return (
    <g>
      <rect
        fill={bg}
        height={NODE_H}
        rx={NODE_RX}
        ry={NODE_RX}
        stroke={border}
        strokeWidth={1}
        width={nodeW}
        x={x}
        y={y}
      />
      <foreignObject
        height={NODE_ICON_SIZE}
        width={NODE_ICON_SIZE}
        x={x + NODE_ICON_LEFT}
        y={y + (NODE_H - NODE_ICON_SIZE) / 2}
      >
        <Icon
          color={iconColor}
          colorNumber={iconColorNumber}
          size={NODE_ICON_SIZE}
          type={icon}
        />
      </foreignObject>
      <foreignObject
        height={NODE_H}
        width={textAreaWidth}
        x={x + textLeft}
        y={y}
      >
        <div
          style={{
            alignItems: "center",
            display: "flex",
            gap: INFO_ICON_GAP,
            height: "100%",
            width: "100%",
          }}
        >
          <Tooltip title={label} placement="top">
            <span
              style={{
                WebkitBoxOrient: "vertical" as const,
                WebkitLineClamp: 2,
                color: TEXT_COLOR,
                display: "-webkit-box",
                flex: "0 1 auto",
                fontSize: FLOW_NODE_LABEL_FONT_SIZE,
                lineHeight: "1.3",
                minWidth: 0,
                overflow: "hidden",
                wordBreak: "break-word",
              }}
            >
              {label}
            </span>
          </Tooltip>
          {infoTooltip ? (
            <Tooltip title={infoTooltip} placement="top">
              <span
                style={{
                  alignItems: "center",
                  cursor: "pointer",
                  display: "inline-flex",
                  flexShrink: 0,
                }}
              >
                <Icon color="neutral" colorNumber={500} size={16} type="info" />
              </span>
            </Tooltip>
          ) : null}
        </div>
      </foreignObject>
    </g>
  );
});

const FlowSection = memo(function FlowSection({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="bg-neutral-0 rounded-sm border border-dashed border-neutral-400">
      {children}
    </div>
  );
});

const DeploymentFlow = memo(function DeploymentFlow({ layout }: FlowProps) {
  const intl = useIntl();
  const { svgWidth, nodeW, getNodeX } = layout;
  const nodeY = 16;
  const nodes: readonly FlowNodeDefinition[] = [
    {
      id: "upload",
      label: intl.formatMessage({
        id: "migration.step.upload.package",
        defaultMessage: "上传迁移服务安装包",
      }),
      bg: LIGHT_BLUE_BG,
      border: LIGHT_BLUE_BORDER,
      icon: "cloud-upload",
      iconColor: "info",
      iconColorNumber: 600,
    },
    {
      id: "extract",
      label: intl.formatMessage({
        id: "migration.step.auto.extract",
        defaultMessage: "自动获取文件",
      }),
      bg: LIGHT_GRAY_BG,
      border: LIGHT_GRAY_BORDER,
      icon: "file-text",
      iconColor: "neutral",
      iconColorNumber: 700,
    },
    {
      id: "install",
      label: intl.formatMessage({
        id: "migration.step.install.service",
        defaultMessage: "安装部署迁移服务",
      }),
      bg: LIGHT_BLUE_BG,
      border: LIGHT_BLUE_BORDER,
      icon: "deploy",
      iconColor: "info",
      iconColorNumber: 600,
    },
    {
      id: "init",
      label: intl.formatMessage({
        id: "migration.step.auto.init",
        defaultMessage: "自动初始化",
      }),
      bg: LIGHT_GRAY_BG,
      border: LIGHT_GRAY_BORDER,
      icon: "settings-2",
      iconColor: "neutral",
      iconColorNumber: 700,
      infoTooltip: (
        <PlainTooltip>
          {intl.formatMessage({
            id: "migration.step.auto.init.tip",
            defaultMessage: "安装完成后自动执行初始化配置",
          })}
        </PlainTooltip>
      ),
    },
    {
      id: "deployDone",
      label: intl.formatMessage({
        id: "migration.step.deploy.complete",
        defaultMessage: "迁移服务部署完成",
      }),
      bg: LIGHT_GREEN_BG,
      border: LIGHT_GREEN_BORDER,
      icon: "checkmark-circle",
      iconColor: "positive",
      iconColorNumber: 600,
    },
  ];

  const svgHeight = nodeY + NODE_H + 16;

  return (
    <FlowSection>
      <svg
        aria-label={intl.formatMessage({
          id: "migration.deployment.flow.title",
          defaultMessage: "迁移服务部署流程",
        })}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        width="100%"
        xmlns="http://www.w3.org/2000/svg"
      >
        <ArrowDefs />
        {nodes.map((node, index) => (
          <FlowNode
            key={node.id}
            bg={node.bg}
            border={node.border}
            icon={node.icon}
            iconColor={node.iconColor}
            iconColorNumber={node.iconColorNumber}
            infoTooltip={node.infoTooltip}
            label={node.label}
            nodeW={nodeW}
            x={getNodeX(index)}
            y={nodeY}
          />
        ))}
        {nodes
          .slice(0, -1)
          .map((_, index) =>
            renderArrow(
              getNodeX(index) + nodeW,
              nodeY + NODE_H / 2,
              getNodeX(index + 1),
              nodeY + NODE_H / 2,
              `deploy-arrow-${index}`,
            ),
          )}
      </svg>
    </FlowSection>
  );
});

const FlowSeparator = memo(function FlowSeparator({ layout }: FlowProps) {
  const intl = useIntl();
  const { svgWidth, nodeW, getNodeX } = layout;
  const label = intl.formatMessage({
    id: "migration.usage.flow.readyForMigration",
    defaultMessage: "迁移服务部署完成后，即可进行虚拟机迁移",
  });
  const textWidth = Math.min(360, Math.max(280, svgWidth - 4 * SVG_PADDING));
  const textX = (svgWidth - textWidth) / 2;

  return (
    <svg
      aria-hidden
      preserveAspectRatio="xMidYMid meet"
      viewBox={`0 0 ${svgWidth} 32`}
      width="100%"
      xmlns="http://www.w3.org/2000/svg"
    >
      <SeparatorArrowDefs />
      {[0, 1, 3, 4].map((index) => {
        const x = getNodeX(index) + nodeW / 2;
        return (
          <line
            key={index}
            markerEnd="url(#migrationServiceSeparatorArrowHead)"
            stroke={SEPARATOR_COLOR}
            strokeWidth={1.2}
            x1={x}
            x2={x}
            y1={2}
            y2={28}
          />
        );
      })}
      <rect
        fill={SEPARATOR_BG}
        height={24}
        rx={12}
        width={textWidth}
        x={textX}
        y={4}
      />
      <foreignObject height={24} width={textWidth} x={textX} y={4}>
        <div
          style={{
            alignItems: "center",
            color: SECONDARY_TEXT_COLOR,
            display: "flex",
            fontSize: FLOW_NODE_LABEL_FONT_SIZE,
            height: "100%",
            justifyContent: "center",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            width: "100%",
          }}
        >
          {label}
        </div>
      </foreignObject>
    </svg>
  );
});

const MigrationFlow = memo(function MigrationFlow({ layout }: FlowProps) {
  const intl = useIntl();
  const { svgWidth, nodeW, getNodeX } = layout;
  const mainRowY = 16;
  const branchGap = 20;
  const branchY = mainRowY + NODE_H + branchGap;
  const dataSyncX = getNodeX(2);
  const cutoverX = getNodeX(3);
  const curveStartX = dataSyncX + nodeW;
  const curveStartY = mainRowY + NODE_H;
  const curveEndX = cutoverX;
  const curveEndY = branchY + NODE_H / 2;
  const curveMidY = branchY - 2;
  const curvePath = `M ${curveStartX} ${curveStartY} C ${
    curveStartX + 30
  } ${curveMidY}, ${curveEndX - 30} ${curveMidY}, ${curveEndX} ${curveEndY}`;
  const mainNodes: readonly FlowNodeDefinition[] = [
    {
      id: "addResource",
      label: intl.formatMessage({
        id: "migration.step.add.resource",
        defaultMessage: "添加迁移资源",
      }),
      bg: LIGHT_BLUE_BG,
      border: LIGHT_BLUE_BORDER,
      icon: "source",
      iconColor: "info",
      iconColorNumber: 600,
      infoTooltip: (
        <PlainTooltip>
          {intl.formatMessage({
            id: "migration.step.add.resource.tip",
            defaultMessage: "需要先添加源平台的迁移资源",
          })}
        </PlainTooltip>
      ),
    },
    {
      id: "createTask",
      label: intl.formatMessage({
        id: "migration.step.create.task",
        defaultMessage: "新建迁移任务",
      }),
      bg: LIGHT_BLUE_BG,
      border: LIGHT_BLUE_BORDER,
      icon: "file-add",
      iconColor: "info",
      iconColorNumber: 600,
    },
    {
      id: "dataSync",
      label: intl.formatMessage({
        id: "migration.step.vm.data.sync",
        defaultMessage: "虚拟机数据同步",
      }),
      bg: LIGHT_BLUE_BG,
      border: LIGHT_BLUE_BORDER,
      icon: "sync",
      iconColor: "info",
      iconColorNumber: 600,
    },
    {
      id: "cutover",
      label: intl.formatMessage({
        id: "migration.step.execute.cutover",
        defaultMessage: "执行割接",
      }),
      bg: LIGHT_BLUE_BG,
      border: LIGHT_BLUE_BORDER,
      icon: "migrate",
      iconColor: "info",
      iconColorNumber: 600,
    },
    {
      id: "cutoverDone",
      label: intl.formatMessage({
        id: "migration.step.vm.cutover.complete",
        defaultMessage: "虚拟机割接完成",
      }),
      bg: LIGHT_GREEN_BG,
      border: LIGHT_GREEN_BORDER,
      icon: "checkmark-circle",
      iconColor: "positive",
      iconColorNumber: 600,
    },
  ];
  const svgHeight = branchY + NODE_H + 16;

  return (
    <FlowSection>
      <svg
        aria-label={intl.formatMessage({
          id: "migration.cutover.flow.title",
          defaultMessage: "迁移割接流程",
        })}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        width="100%"
        xmlns="http://www.w3.org/2000/svg"
      >
        <ArrowDefs />
        {mainNodes.map((node, index) => (
          <FlowNode
            key={node.id}
            bg={node.bg}
            border={node.border}
            icon={node.icon}
            iconColor={node.iconColor}
            iconColorNumber={node.iconColorNumber}
            infoTooltip={node.infoTooltip}
            label={node.label}
            nodeW={nodeW}
            x={getNodeX(index)}
            y={mainRowY}
          />
        ))}
        {mainNodes
          .slice(0, -1)
          .map((_, index) =>
            renderArrow(
              getNodeX(index) + nodeW,
              mainRowY + NODE_H / 2,
              getNodeX(index + 1),
              mainRowY + NODE_H / 2,
              `migrate-arrow-${index}`,
            ),
          )}
        <FlowNode
          bg={LIGHT_YELLOW_BG}
          border={LIGHT_YELLOW_BORDER}
          icon="flash"
          iconColor="alert"
          iconColorNumber={600}
          label={intl.formatMessage({
            id: "migration.step.cutover.test",
            defaultMessage: "迁移切换测试",
          })}
          nodeW={nodeW}
          x={dataSyncX}
          y={branchY}
        />
        <FlowNode
          bg={LIGHT_PURPLE_BG}
          border={LIGHT_PURPLE_BORDER}
          icon="repeat"
          iconColor="pending"
          iconColorNumber={600}
          label={intl.formatMessage({
            id: "migration.step.incremental.sync",
            defaultMessage: "增量同步",
          })}
          nodeW={nodeW}
          x={cutoverX}
          y={branchY}
        />
        {renderArrow(
          dataSyncX + nodeW / 2,
          mainRowY + NODE_H,
          dataSyncX + nodeW / 2,
          branchY,
          "datasync-to-cutovertest",
        )}
        <path
          d={curvePath}
          fill="none"
          markerEnd="url(#migrationServiceFlowArrowHead)"
          stroke={ARROW_COLOR}
          strokeWidth={1.5}
        />
        {renderArrow(
          cutoverX + nodeW / 2,
          branchY,
          cutoverX + nodeW / 2,
          mainRowY + NODE_H,
          "incrementalsync-to-cutover",
        )}
      </svg>
    </FlowSection>
  );
});

function MigrationServiceInstallationGuideComponent({
  className,
  ...rest
}: MigrationServiceInstallationGuideProps) {
  const intl = useIntl();
  const { containerRef, width } = useContainerWidth();
  const layout = useMemo(() => computeLayout(width), [width]);

  return (
    <div
      className={joinClassNames(
        "rounded-sm bg-neutral-100 px-4 py-3",
        className,
      )}
      ref={containerRef}
      {...rest}
    >
      <div className="text-sm leading-6 font-normal text-neutral-700">
        {intl.formatMessage({
          id: "migration.usage.flow.title",
          defaultMessage: "迁移服务使用流程指引",
        })}
      </div>
      <div className="mt-3 flex flex-col overflow-x-auto">
        <DeploymentFlow layout={layout} />
        <FlowSeparator layout={layout} />
        <MigrationFlow layout={layout} />
      </div>
    </div>
  );
}

export const MigrationServiceInstallationGuide = memo(
  MigrationServiceInstallationGuideComponent,
);
MigrationServiceInstallationGuide.displayName =
  "MigrationServiceInstallationGuide";
