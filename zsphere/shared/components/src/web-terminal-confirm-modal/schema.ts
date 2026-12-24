import type { IntlShape } from "react-intl";
import { z } from "zod";

export const createWebTerminalConfirmSchema = (intl: IntlShape) =>
  z.object({
    username: z.string().min(1, {
      message: intl.formatMessage({
        id: "host.web.terminal.confirm.field.username",
        defaultMessage: "请输入用户名",
      }),
    }),
    password: z.string().min(1, {
      message: intl.formatMessage({
        id: "host.web.terminal.confirm.field.password",
        defaultMessage: "请输入密码",
      }),
    }),
  });

export type WebTerminalConfirmFormValues = z.infer<
  ReturnType<typeof createWebTerminalConfirmSchema>
>;
