import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@zstack/design";
import { IconCheckmarkCircleFill } from "@zstack/icon";
import { useIntl } from "react-intl";

interface PlatformServiceSuccessDialogProps {
  errorMessage?: string | null;
  loading?: boolean;
  open: boolean;
  serviceName: string;
  onCancel: () => void;
  onOpenOverview: () => void | Promise<void>;
}

export function PlatformServiceSuccessDialog({
  errorMessage,
  loading = false,
  open,
  serviceName,
  onCancel,
  onOpenOverview,
}: PlatformServiceSuccessDialogProps) {
  const intl = useIntl();

  return (
    <Dialog open={open}>
      <DialogContent className="box-border flex min-h-[200px] w-[400px] flex-col p-8">
        <DialogHeader className="h-auto items-start" variant="secondary">
          <IconCheckmarkCircleFill className="mt-0.5 mr-3 size-4 shrink-0 text-green-500" />
          <DialogTitle
            className="text-base leading-6 font-medium text-neutral-800"
            variant="weak"
          >
            {intl.formatMessage(
              {
                id: "platformService.deploymentDrawer.completedTitle",
                defaultMessage: "{serviceName}部署成功",
              },
              { serviceName },
            )}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="flex-1 pt-4 pb-4 pl-7" variant="secondary">
          <p className="m-0 text-sm leading-[22px] text-neutral-700">
            {intl.formatMessage(
              {
                id: "platformService.deploymentDrawer.completedDescription",
                defaultMessage:
                  "{serviceName}已部署完成，可前往 {serviceName} 功能菜单查看服务信息并进行管理。",
              },
              { serviceName },
            )}
          </p>
        </DialogBody>
        <DialogFooter className="h-8 gap-2" variant="secondary">
          <Button
            variant="subtle"
            type="button"
            disabled={loading}
            onClick={onCancel}
          >
            {intl.formatMessage({
              id: "common.cancel",
              defaultMessage: "取消",
            })}
          </Button>
          <Button
            variant="primary"
            type="button"
            loading={loading}
            onClick={onOpenOverview}
          >
            {intl.formatMessage({
              id: "platformService.action.goToView",
              defaultMessage: "前往查看",
            })}
          </Button>
        </DialogFooter>
        {errorMessage ? (
          <div className="text-alert-600 pt-3 pl-7 text-xs leading-5">
            {errorMessage}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
