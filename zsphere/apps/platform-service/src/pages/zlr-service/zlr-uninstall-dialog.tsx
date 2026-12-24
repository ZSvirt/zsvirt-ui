import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Spin,
} from "@zstack/design";
import { IconAlertTriangleFill, IconClose } from "@zstack/icon";
import { useEffect, useState, type ReactNode } from "react";
import { useIntl } from "react-intl";

export type ZlrUninstallStage =
  | "closed"
  | "checking"
  | "blocked"
  | "check-failed"
  | "confirm"
  | "uninstalling"
  | "uninstall-failed";

interface ZlrUninstallDialogProps {
  stage: ZlrUninstallStage;
  taskCount: number;
  onClose: () => void;
  onRetry: () => void;
  onConfirm: () => void;
}

export function ZlrUninstallDialog({
  stage,
  taskCount,
  onClose,
  onRetry,
  onConfirm,
}: ZlrUninstallDialogProps) {
  const intl = useIntl();
  const [confirmation, setConfirmation] = useState("");

  useEffect(() => {
    if (stage !== "confirm") {
      setConfirmation("");
    }
  }, [stage]);

  const isChecking = stage === "checking";
  const isUninstalling = stage === "uninstalling";
  const isBusy = isChecking || isUninstalling;
  const isFailure = stage === "check-failed" || stage === "uninstall-failed";
  const title =
    isChecking || stage === "blocked" || stage === "check-failed"
      ? intl.formatMessage({
          id: "platformService.zlrUninstall.checkTitle",
          defaultMessage: "卸载检查",
        })
      : isUninstalling || stage === "uninstall-failed"
        ? intl.formatMessage({
            id: "platformService.zlrUninstall.uninstallingTitle",
            defaultMessage: "卸载中",
          })
        : intl.formatMessage({
            id: "platformService.zlrUninstall.confirmTitle",
            defaultMessage: "卸载ZLR服务",
          });

  return (
    <Dialog open={stage !== "closed"}>
      <DialogContent className="box-border flex min-h-[200px] w-[480px] flex-col p-0">
        <DialogHeader
          className="h-12 justify-between border-b border-solid border-neutral-200 px-6"
          variant="secondary"
        >
          <DialogTitle className="font-semibold">{title}</DialogTitle>
          {!isBusy ? (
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
          {isBusy ? (
            <div className="flex min-h-20 items-center justify-center">
              <Spin
                fullscreen={false}
                spinning
                tip={
                  isChecking
                    ? intl.formatMessage({
                        id: "platformService.zlrUninstall.checking",
                        defaultMessage: "正在检查...",
                      })
                    : intl.formatMessage({
                        id: "platformService.zlrUninstall.uninstalling",
                        defaultMessage: "卸载中...",
                      })
                }
              />
            </div>
          ) : null}
          {stage === "blocked" ? (
            <div className="flex items-start gap-3">
              <IconAlertTriangleFill className="text-alert-500 mt-0.5 size-5 shrink-0" />
              <div>
                <p className="m-0 text-sm leading-6 font-semibold text-neutral-800">
                  {intl.formatMessage({
                    id: "platformService.zlrUninstall.blockedTitle",
                    defaultMessage: "无法卸载ZLR服务",
                  })}
                </p>
                <p className="mt-2 mb-0 text-sm leading-6 text-neutral-600">
                  {intl.formatMessage(
                    {
                      id: "platformService.zlrUninstall.blocked",
                      defaultMessage:
                        "当前存在{count}个复制任务无法卸载，请先清理所有复制任务，再执行卸载操作",
                    },
                    { count: taskCount },
                  )}
                </p>
              </div>
            </div>
          ) : null}
          {stage === "confirm" ? (
            <div>
              <div className="flex items-start gap-3">
                <IconAlertTriangleFill className="text-alert-500 mt-0.5 size-5 shrink-0" />
                <div>
                  <p className="m-0 text-sm leading-6 font-semibold text-neutral-800">
                    {intl.formatMessage({
                      id: "platformService.zlrUninstall.confirmQuestion",
                      defaultMessage: "确认卸载ZLR服务？",
                    })}
                  </p>
                  <p className="mt-2 mb-0 text-sm leading-6 text-neutral-600">
                    {intl.formatMessage({
                      id: "platformService.zlrUninstall.warning",
                      defaultMessage:
                        "平台将删除创建的虚拟机资源，若有需要请提前完成数据备份，并确认相关业务已停止使用。",
                    })}
                  </p>
                </div>
              </div>
              <div className="mt-5">
                <label
                  className="block text-sm leading-5 text-neutral-600"
                  htmlFor="zlr-uninstall-confirmation"
                >
                  {intl.formatMessage(
                    {
                      id: "platformService.zlrUninstall.typeToConfirm",
                      defaultMessage:
                        "请输入 <keyword>uninstall</keyword> 以确认卸载",
                    },
                    {
                      keyword: (chunks: ReactNode[]) => (
                        <span className="text-danger-500 font-semibold">
                          {chunks}
                        </span>
                      ),
                    },
                  )}
                </label>
                <Input
                  id="zlr-uninstall-confirmation"
                  className="mt-2 w-full"
                  value={confirmation}
                  placeholder="uninstall"
                  onChange={(event) => setConfirmation(event.target.value)}
                />
              </div>
            </div>
          ) : null}
          {isFailure ? (
            <p className="m-0 text-sm leading-6 text-neutral-700">
              {stage === "check-failed"
                ? intl.formatMessage({
                    id: "platformService.zlrUninstall.checkFailed",
                    defaultMessage: "卸载检查失败，请重试。",
                  })
                : intl.formatMessage({
                    id: "platformService.zlrUninstall.uninstallFailed",
                    defaultMessage: "卸载失败，请重试。",
                  })}
            </p>
          ) : null}
        </DialogBody>
        {!isBusy ? (
          <DialogFooter
            className="h-14 gap-2 border-t border-solid border-neutral-200 px-6"
            variant="secondary"
          >
            {stage === "confirm" ? (
              <>
                <Button type="button" variant="subtle" onClick={onClose}>
                  {intl.formatMessage({
                    id: "common.cancel",
                    defaultMessage: "取消",
                  })}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={confirmation !== "uninstall"}
                  onClick={onConfirm}
                >
                  {intl.formatMessage({
                    id: "platformService.zlrUninstall.confirm",
                    defaultMessage: "确认",
                  })}
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="subtle" onClick={onClose}>
                  {intl.formatMessage({
                    id: "platformService.zlrUninstall.acknowledge",
                    defaultMessage: "知道了",
                  })}
                </Button>
                {isFailure ? (
                  <Button type="button" variant="primary" onClick={onRetry}>
                    {intl.formatMessage({
                      id: "platformService.zlrUninstall.retry",
                      defaultMessage: "重试",
                    })}
                  </Button>
                ) : null}
              </>
            )}
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
