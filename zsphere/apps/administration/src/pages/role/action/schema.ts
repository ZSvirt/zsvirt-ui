import {
  commonDescriptionString,
  commonNameString,
  type IntlLike,
} from "@zstack/form";
import { z } from "zod";

export const createCloneRoleSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
  });

export type CloneRoleFormValues = z.infer<
  ReturnType<typeof createCloneRoleSchema>
>;

export const createRoleConfigSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl),
    description: commonDescriptionString(intl),
    uiPrivilege: z.any(),
  });

export type RoleConfigFormValues = z.infer<
  ReturnType<typeof createRoleConfigSchema>
>;
