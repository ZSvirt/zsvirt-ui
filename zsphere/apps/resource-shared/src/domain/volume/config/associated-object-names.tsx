import { Text } from "@zstack/design";
import { Link } from "@zstack/zsphere-components";
import { Fragment } from "react";

export interface AssociatedObjectItem {
  uuid?: string | null;
  name?: string | null;
}

export interface AssociatedObjectLink {
  to: string;
  microAppName: string;
  uuid?: string;
  leftnav?: string;
  navView?: string;
  zoneUuid?: string;
  from?: string;
}

interface AssociatedObjectNamesProps {
  items: AssociatedObjectItem[];
  getLink?: (item: AssociatedObjectItem) => AssociatedObjectLink | undefined;
}

function getAssociatedObjectTooltipTitle(items: AssociatedObjectItem[]) {
  const title = items
    .map((item) => item?.name?.trim())
    .filter((name): name is string => Boolean(name))
    .join("\n");

  return title || undefined;
}

export function AssociatedObjectNames({
  items,
  getLink,
}: AssociatedObjectNamesProps) {
  const tooltipTitle = getAssociatedObjectTooltipTitle(items);
  const resolvedTooltipTitle = tooltipTitle ? (
    <span className="whitespace-pre-line">{tooltipTitle}</span>
  ) : undefined;

  return (
    <Text tooltipTitle={resolvedTooltipTitle}>
      {items.map((item, index) => {
        const link = getLink?.(item);
        const name = item?.name;

        return (
          <Fragment key={item?.uuid ?? `${name ?? "item"}-${index}`}>
            {index > 0 && <span>, </span>}
            {link ? <Link.Detail {...link}>{name}</Link.Detail> : name}
          </Fragment>
        );
      })}
    </Text>
  );
}
