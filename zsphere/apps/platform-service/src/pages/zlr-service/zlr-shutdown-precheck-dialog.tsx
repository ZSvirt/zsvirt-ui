import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Spin,
} from "@zstack/design";
import { IconAlertTriangleFill, IconClose } from "@zstack/icon";
import { useIntl } from "react-intl";

export type ZlrShutdownPrecheckStage =
  | "closed"
  | "checking"
  | "blocked"
  | "check-failed";

interface ZlrShutdownPrecheckDialogProps {
  stage: ZlrShutdownPrecheckStage;
  onClose: () => void;
  onRetry: () => void;
}

export function ZlrShutdownPrecheckDialog({
  stage,
  onClose,
  onRetry,
}: ZlrShutdownPrecheckDialogProps) {
  const intl = useIntl();
  const isChecking = stage === "checking";

  return (
    <Dialog open={stage !== "closed"}>
      <DialogContent className="box-border flex min-h-[200px] w-[480px] flex-col p-0">
        <DialogHeader
          className="h-12 justify-between border-b border-solid border-neutral-200 px-6"
          variant="secondary"
        >
          <DialogTitle className="font-semibold">
            {intl.formatMessage({
              id: "platformService.zlrShutdown.checkTitle",
              defaultMessage: "关机检查",
            })}
          </DialogTitle>
          {!isChecking ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label={intl.formatMessage({
                id: "common.close",
                defaultMessage: "关闭",
              })}
              onClick={onClose}
            >
              <IconClose className="size-4" />
            </Button>
          ) : null}
        </DialogHeader>
        <DialogBody className="flex-1 px-6 py-6" variant="secondary">
          {isChecking ? (
            <div className="flex min-h-20 items-center justify-center">
              <Spin
                fullscreen={false}
                spinning
                tip={intl.formatMessage({
                  id: "platformService.zlrShutdown.checking",
                  defaultMessage: "正在检查...",
                })}
              />
            </div>
          ) : null}
          {stage === "blocked" ? (
            <div className="flex items-start gap-3">
              <IconAlertTriangleFill className="text-alert-500 mt-0.5 size-5 shrink-0" />
              <div>
                <p className="m-0 text-sm leading-6 font-semibold text-neutral-800">
                  {intl.formatMessage({
                    id: "platformService.zlrShutdown.blockedTitle",
                    defaultMessage: "无法关闭ZLR服务",
                  })}
                </p>
                <p className="mt-2 mb-0 text-sm leading-6 text-neutral-600">
                  {intl.formatMessage({
                    id: "platformService.zlrShutdown.blocked",
                    defaultMessage:
                      "当前有运行中的复制任务或业务，无法关闭ZLR服务。请先暂停复制任务并结束相关业务，再执行关机操作。",
                  })}
                </p>
              </div>
            </div>
          ) : null}
          {stage === "check-failed" ? (
            <p className="m-0 text-sm leading-6 text-neutral-700">
              {intl.formatMessage({
                id: "platformService.zlrShutdown.checkFailed",
                defaultMessage: "关机检查失败，请重试。",
              })}
            </p>
          ) : null}
        </DialogBody>
        {!isChecking ? (
          <DialogFooter
            className="h-14 gap-2 border-t border-solid border-neutral-200 px-6"
            variant="secondary"
          >
            <Button type="button" variant="subtle" onClick={onClose}>
              {intl.formatMessage({
                id: "platformService.zlrShutdown.acknowledge",
                defaultMessage: "知道了",
              })}
            </Button>
            {stage === "check-failed" ? (
              <Button type="button" variant="primary" onClick={onRetry}>
                {intl.formatMessage({
                  id: "platformService.zlrShutdown.retry",
                  defaultMessage: "重试",
                })}
              </Button>
            ) : null}
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
