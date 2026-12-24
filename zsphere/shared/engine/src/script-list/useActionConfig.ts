import type { IMenuItem, ITableListProps } from "@zstack/zsphere-components";
import type { Item } from "@zstack/zsphere-types";
import { useMemo } from "react";
import { useIntl } from "react-intl";

import { handleActionList } from "../../utils";

const actions = [
  { key: "create.script", defaultMessage: "Create Script", icon: "plus" },
  { key: "edit.nameAndDescription", defaultMessage: "Edit Name and Description" },
  { key: "execute.script", defaultMessage: "Execute Script" },
  { key: "modify.script", defaultMessage: "Modify Script" },
  { key: "delete", defaultMessage: "Delete", icon: "trash" },
] as const;

type ScriptActionKey = (typeof actions)[number]["key"];

export type IActionOption<T extends Item> = Array<
  Omit<IMenuItem<T>, "key"> & { key: ScriptActionKey }
>;

const rowActions: ScriptActionKey[] = [
  "edit.nameAndDescription",
  "execute.script",
  "modify.script",
  "delete",
];

export default function useActionConfig<T extends Item>(
  options: IActionOption<T>,
): NonNullable<ITableListProps<T>["actionConfig"]> {
  const intl = useIntl();

  return useMemo(() => {
    const list: IMenuItem<T>[] = actions.map((action) => ({
      key: action.key,
      name: intl.formatMessage({
        id: action.key,
        defaultMessage: action.defaultMessage,
      }),
      icon: "icon" in action ? action.icon : undefined,
      auth: { resource: "script", type: "action", authKey: action.key },
    }));

    return {
      list: handleActionList(options, list) as IMenuItem<T>[],
      viewMap: {
        "main/toolbar": { extraKeys: ["create.script", "delete"] },
        "main/row": { activeKeys: rowActions },
        "main/header": {
          extraKeys: ["execute.script"],
          activeKeys: ["edit.nameAndDescription", "modify.script", "delete"],
        },
      },
    };
  }, [intl, options]);
}
