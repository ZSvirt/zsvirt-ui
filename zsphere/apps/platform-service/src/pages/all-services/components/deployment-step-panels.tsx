import { Alert, Button, DrawerBody, Progress, State } from "@zstack/design";
import { Icon, IconEye, IconEyeOff } from "@zstack/icon";
import { ZSVForm } from "@zstack/zsphere-components";
import type { ReactNode } from "react";
import { useIntl } from "react-intl";

import stepNumber1 from "../../../assets/step-number-1.webp";
import stepNumber2 from "../../../assets/step-number-2.webp";
import {
  getCurrentStepStatus,
  getDeploymentStageMessage,
  getPrimaryActionLabel,
  getStepDescription,
  getStepTitle,
} from "../deployment-state";
import type { PlatformServiceCardState, PlatformServiceType } from "../types";

import style from "./deployment-step-panels.module.less";

const { Card } = ZSVForm;

const stepNumberIcons: Record<number, string> = {
  1: stepNumber1,
  2: stepNumber2,
};

type PrerequisiteItemBuilder = (params: {
  intl: ReturnType<typeof useIntl>;
  serviceName: string;
}) => string[];

const prerequisiteItemBuilders: Record<
  PlatformServiceType,
  PrerequisiteItemBuilder
> = {
  ZCenter: ({ intl, serviceName }) => [
    intl.formatMessage(
      {
        id: "platformService.deploymentDrawer.packageReady",
        defaultMessage: "1. 已准备 {serviceName}安装包。",
      },
      { serviceName },
    ),
    intl.formatMessage({
      id: "platformService.deploymentDrawer.resourcesReady",
      defaultMessage: "2. 已规划运行位置、存储位置、网络、IP 地址及节点规格。",
    }),
    intl.formatMessage({
      id: "platformService.deploymentDrawer.haRiskReady",
      defaultMessage: "3. 三节点 HA 模式部署前需确认节点重启和数据库覆盖风险。",
    }),
  ],
  ZLR: ({ intl }) => [
    intl.formatMessage({
      id: "platformService.deploymentDrawer.zlrPackageReady",
      defaultMessage: "1. 已准备容灾服务安装包。",
    }),
    intl.formatMessage({
      id: "platformService.deploymentDrawer.resourcesReady",
      defaultMessage: "2. 已规划运行位置、存储位置、网络、IP 地址及节点规格。",
    }),
  ],
};

function getServiceIntroduction(
  service: PlatformServiceCardState,
  intl: ReturnType<typeof useIntl>,
) {
  switch (service.serviceType) {
    case "ZCenter":
      return intl.formatMessage({
        id: "platformService.deploymentDrawer.zcenterFunctionDescription",
        defaultMessage:
          "ZCenter 服务通过安装包在当前 ZSphere 中完成可视化部署。支持单节点和三节点 HA 两种模式，部署完成后可查看访问地址、默认账号和 HA 状态。",
      });
    case "ZLR":
      return intl.formatMessage({
        id: "platformService.deploymentDrawer.zlrFunctionDescription",
        defaultMessage:
          "容灾服务提供站点级容灾保护、恢复演练和故障切换编排能力。部署完成后可统一查看访问地址、服务配置和运行状态，帮助关键业务在异常场景下快速恢复。",
      });
  }
}

interface UploadStepPanelProps {
  busy: boolean;
  guideVisible: boolean;
  onOpenUpload: () => void;
  onRequestReupload: () => void;
  onToggleGuide: () => void;
  service: PlatformServiceCardState;
  serviceName: string;
}

interface DeployStepPanelProps {
  busy: boolean;
  guideVisible: boolean;
  onOpenDeploy: () => void;
  onRequestReupload: () => void;
  onToggleGuide: () => void;
  service: PlatformServiceCardState;
  serviceName: string;
}

function DeploymentIntro({
  children,
  guideVisible,
  onToggleGuide,
  service,
  serviceName,
}: {
  children: ReactNode;
  guideVisible: boolean;
  onToggleGuide: () => void;
  service: PlatformServiceCardState;
  serviceName: string;
}) {
  const intl = useIntl();
  const introduction = getServiceIntroduction(service, intl);

  return (
    <div className={style["drawer-content"]}>
      <Card
        title={intl.formatMessage({
          id: "platformService.deploymentDrawer.functionIntroduction",
          defaultMessage: "功能简介",
        })}
        titleClassName="!text-neutral-800"
      >
        <div className={style["intro-text"]} data-tooltip={introduction}>
          {introduction}
        </div>
      </Card>

      <Card
        title={intl.formatMessage({
          id: "platformService.deploymentDrawer.installTitle",
          defaultMessage: "安装部署",
        })}
        titleClassName="!text-neutral-800"
        extra={
          <Button
            className={style["extra-btn"]}
            variant="link"
            onClick={onToggleGuide}
          >
            <span className="flex items-center gap-1">
              {guideVisible ? <IconEyeOff /> : <IconEye />}
              {guideVisible
                ? intl.formatMessage({
                    id: "platformService.deploymentDrawer.hideGuide",
                    defaultMessage: "隐藏指引",
                  })
                : intl.formatMessage({
                    id: "platformService.deploymentDrawer.viewGuide",
                    defaultMessage: "查看指引",
                  })}
            </span>
          </Button>
        }
      >
        {guideVisible ? (
          <PlatformDeploymentGuide
            service={service}
            serviceName={serviceName}
          />
        ) : null}
        <div
          className={`${style["step-flow"]} ${
            guideVisible ? style["with-guide"] : ""
          }`}
        >
          {children}
        </div>
      </Card>
    </div>
  );
}

function StepNumberIcon({
  className,
  index,
}: {
  className: string;
  index: number;
}) {
  const icon = stepNumberIcons[index];

  if (icon) {
    return <img src={icon} alt="" className={className} />;
  }

  return (
    <span className={`${style["fallback-step-number"]} ${className}`}>
      {index}
    </span>
  );
}

function PlatformDeploymentGuide({
  service,
  serviceName,
}: {
  service: PlatformServiceCardState;
  serviceName: string;
}) {
  const intl = useIntl();
  const prerequisiteItems = prerequisiteItemBuilders[service.serviceType]({
    intl,
    serviceName,
  });

  return (
    <div className={style.guide}>
      <div className={style["guide-title"]}>
        {intl.formatMessage(
          {
            id: "platformService.deploymentDrawer.guideTitle",
            defaultMessage: "只需两步，快速安装部署{serviceName}",
          },
          { serviceName },
        )}
      </div>
      <div className={style["step-flow-guide"]}>
        <div className={style["step-item"]}>
          <StepNumberIcon index={1} className={style["guide-step-number"]} />
          <span className={style["step-text"]}>
            {getStepTitle("upload", serviceName, intl)}
          </span>
        </div>
        <div className={style["step-connector"]} />
        <div className={style["step-item"]}>
          <StepNumberIcon index={2} className={style["guide-step-number"]} />
          <span className={style["step-text"]}>
            {getStepTitle("deploy", serviceName, intl)}
          </span>
        </div>
      </div>
      <div className={style.prerequisites}>
        <div className={style["prerequisites-title"]}>
          {intl.formatMessage({
            id: "platformService.deploymentDrawer.prerequisiteTitle",
            defaultMessage: "部署前请确认",
          })}
        </div>
        <div className={style["prerequisites-list"]}>
          {prerequisiteItems.map((item) => (
            <div key={item}>{item}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PlatformTaskStatus({
  progress,
  stage,
}: {
  progress?: number;
  stage?: ReactNode;
}) {
  const intl = useIntl();

  return (
    <div className={style["task-with-status"]}>
      <div className={style["task-status"]}>
        <span className={style["task-status-label"]}>
          {intl.formatMessage({
            id: "platformService.step.taskStatus",
            defaultMessage: "任务状态",
          })}
          :
        </span>
        <span className={style["task-status-value"]}>
          <State
            name={intl.formatMessage({
              id: "platformService.step.status.ongoing",
              defaultMessage: "进行中",
            })}
            type="progress"
          />
        </span>
      </div>
      {typeof progress === "number" ? (
        <div className={style["task-progress"]}>
          <Progress className="flex-1" value={progress} />
          <span className={style["task-progress-text"]}>{progress}%</span>
        </div>
      ) : null}
      {stage ? <span className={style["task-stage"]}>{stage}</span> : null}
    </div>
  );
}

interface PlatformStepAction {
  disabled?: boolean;
  label: ReactNode;
  loading?: boolean;
  onClick: () => void;
}

function PlatformStepCard({
  busyContent,
  description,
  error,
  index,
  primaryAction,
  secondaryAction,
  title,
  total,
}: {
  busyContent?: ReactNode;
  description: ReactNode;
  error?: ReactNode;
  index: number;
  primaryAction: PlatformStepAction;
  secondaryAction?: PlatformStepAction;
  title: ReactNode;
  total: number;
}) {
  const intl = useIntl();
  const errorTitle = typeof error === "string" ? error : undefined;

  return (
    <div className={style["step-card"]}>
      <div className={style["step-header"]}>
        <div className={style["step-icon"]}>
          <StepNumberIcon index={index} className={style["card-step-number"]} />
        </div>
        <div className={style["step-content"]}>
          <div className={style["step-title"]}>{title}</div>
          <div className={style["step-description"]}>
            {description}
            {error ? (
              <Alert
                className="mt-3 h-15 overflow-hidden"
                title={errorTitle}
                variant="danger"
              >
                <div className="line-clamp-2 text-sm break-all">{error}</div>
              </Alert>
            ) : null}
          </div>
          {busyContent ? (
            busyContent
          ) : (
            <div className={style["step-actions"]}>
              <div className={style["action-buttons"]}>
                <Button
                  disabled={primaryAction.disabled}
                  className="gap-1"
                  loading={primaryAction.loading}
                  onClick={primaryAction.onClick}
                >
                  {primaryAction.label}
                  <Icon className="shrink-0" type="arrow-right" size={12} />
                </Button>
                {secondaryAction ? (
                  <Button
                    className={style["action-link"]}
                    disabled={secondaryAction.disabled}
                    loading={secondaryAction.loading}
                    variant="link"
                    onClick={secondaryAction.onClick}
                  >
                    {secondaryAction.label}
                  </Button>
                ) : null}
              </div>
            </div>
          )}
        </div>
        <div className={style["step-meta"]}>
          <div className={style["step-number"]}>
            {intl.formatMessage({
              id: "platformService.step.number",
              defaultMessage: "步骤",
            })}
            &nbsp;{index}&nbsp;/&nbsp;{total}
          </div>
        </div>
      </div>
    </div>
  );
}

export function UploadStepPanel({
  busy,
  guideVisible,
  onOpenUpload,
  onRequestReupload,
  onToggleGuide,
  service,
  serviceName,
}: UploadStepPanelProps) {
  const intl = useIntl();
  const status = getCurrentStepStatus("upload", service);
  const taskStage = getDeploymentStageMessage(service.currentStage, intl);
  const shouldClearBeforeReupload =
    service.status === "upload-failed" && Boolean(service.packageUuid);
  const primaryActionLabel =
    service.status === "upload-failed"
      ? intl.formatMessage({
          id: "platformService.action.reupload",
          defaultMessage: "重新上传",
        })
      : getPrimaryActionLabel("upload", intl);

  return (
    <DrawerBody className="block">
      <DeploymentIntro
        guideVisible={guideVisible}
        service={service}
        serviceName={serviceName}
        onToggleGuide={onToggleGuide}
      >
        <PlatformStepCard
          index={1}
          total={2}
          title={getStepTitle("upload", serviceName, intl)}
          description={getStepDescription("upload", serviceName, intl)}
          error={status === "error" ? service.lastError : undefined}
          primaryAction={{
            label: primaryActionLabel,
            disabled: busy,
            loading: service.status === "uploading",
            onClick: shouldClearBeforeReupload
              ? onRequestReupload
              : onOpenUpload,
          }}
          busyContent={
            busy ? (
              <PlatformTaskStatus
                progress={service.progress}
                stage={taskStage}
              />
            ) : undefined
          }
        />
      </DeploymentIntro>
    </DrawerBody>
  );
}

export function DeployStepPanel({
  busy,
  guideVisible,
  onRequestReupload,
  onOpenDeploy,
  onToggleGuide,
  service,
  serviceName,
}: DeployStepPanelProps) {
  const intl = useIntl();
  const status = getCurrentStepStatus("deploy", service);
  const taskStage =
    getDeploymentStageMessage(service.currentStage, intl) ??
    (service.status === "deploying"
      ? intl.formatMessage({
          id: "platformService.status.deploying",
          defaultMessage: "部署中",
        })
      : undefined);

  return (
    <DrawerBody className="block">
      <DeploymentIntro
        guideVisible={guideVisible}
        service={service}
        serviceName={serviceName}
        onToggleGuide={onToggleGuide}
      >
        <PlatformStepCard
          index={2}
          total={2}
          title={getStepTitle("deploy", serviceName, intl)}
          description={getStepDescription("deploy", serviceName, intl)}
          error={status === "error" ? service.lastError : undefined}
          primaryAction={{
            label: getPrimaryActionLabel("deploy", intl),
            disabled: !service.packageUuid || busy,
            loading: service.status === "deploying",
            onClick: onOpenDeploy,
          }}
          busyContent={
            busy ? (
              <PlatformTaskStatus
                progress={service.progress}
                stage={taskStage}
              />
            ) : undefined
          }
          secondaryAction={
            !busy
              ? {
                  label: intl.formatMessage({
                    id: "platformService.action.reupload",
                    defaultMessage: "重新上传",
                  }),
                  onClick: onRequestReupload,
                }
              : undefined
          }
        />
      </DeploymentIntro>
    </DrawerBody>
  );
}
