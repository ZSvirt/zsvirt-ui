import {
  commonDescriptionString,
  commonNameString,
  type IntlLike,
  uniqueResourceName,
} from "@zstack/form";
import { ResourceQueryType } from "@zstack/zsphere-types";
import { z } from "zod";

export const createRootNodeSchema = (intl: IntlLike) =>
  z.object({
    name: commonNameString(intl).and(
      uniqueResourceName(
        intl,
        ResourceQueryType.Zone,
        undefined,
        intl.formatMessage({
          id: "zone.name.by.used",
          defaultMessage: "该名称已被其他数据中心使用，请重新输入",
        }),
      ),
    ),
    description: commonDescriptionString(intl).optional(),
  });

export type RootNodeFormValues = z.infer<
  ReturnType<typeof createRootNodeSchema>
>;
