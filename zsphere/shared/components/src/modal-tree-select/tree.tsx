import { Icon } from "@zstack/icon";
import { NodeType } from "@zstack/zsphere-types";
import { Tree } from "antd";
import React from "react";
import { useIntl } from "react-intl";

import { Empty } from "../empty";
import TreeNodeTitle from "./tree-node";
import type { TreeItem } from "./type";

import "./style.less";
import style from "./migration-style.module.less";

interface RunPathTreeProps<T> {
  onSelectNode: (selected: T[], event?: unknown) => void;
  onRightClick?: (key: React.Key) => void;
  selectType: "radio" | "checkbox";
  selectedKeys: React.Key[];
  treeData: TreeItem[];
  treeHeight: number;
}

function RunPathTree<T>({
  onRightClick,
  onSelectNode,
  selectType,
  selectedKeys,
  treeData = [],
  treeHeight,
}: RunPathTreeProps<T>) {
  const intl = useIntl();

  if (!treeData.length) {
    return <Empty style={{ margin: "unset", paddingTop: 84 }} />;
  }

  const renderTreeNode = (nodeData: TreeItem) => {
    const { attr, disabled, extra, icon, key, name, state, title, tooltip } =
      nodeData;
    const type = nodeData.type;
    const managementNodeExtra =
      type === "host" &&
      attr?.hostNodeInfo?.nodeType === NodeType.ManagementNode ? (
        <span className={style.extraWrapper}>
          {intl.formatMessage({
            id: "mangementNode",
            defaultMessage: "Management Node",
          })}
        </span>
      ) : null;

    return (
      <TreeNodeTitle
        attr={attr}
        disabled={disabled}
        extra={extra ?? managementNodeExtra}
        icon={icon}
        itemKey={String(key)}
        state={state}
        title={name ?? title}
        tooltip={tooltip}
        type={type}
      />
    );
  };

  const onSelect = (
    _keys: React.Key[],
    event: { node?: { attr?: unknown } },
  ) => {
    onSelectNode(event.node?.attr ? [event.node.attr as T] : [], event);
  };

  const onCheck = (
    _keys: unknown,
    event: { checkedNodes?: Array<{ attr?: unknown }> },
  ) => {
    onSelectNode(
      (event.checkedNodes?.map((item) => item.attr).filter(Boolean) ??
        []) as T[],
      event,
    );
  };

  return (
    <div className={style.tree}>
      <Tree.DirectoryTree
        blockNode
        checkable={selectType === "checkbox"}
        checkedKeys={selectType === "checkbox" ? selectedKeys : undefined}
        defaultExpandAll
        expandAction={false}
        height={treeHeight}
        itemHeight={32}
        selectable={selectType !== "checkbox"}
        selectedKeys={selectType === "radio" ? selectedKeys : undefined}
        showIcon={false}
        showLine={false}
        switcherIcon={<Icon type="arrow-down-fill" />}
        titleRender={renderTreeNode}
        treeData={treeData}
        onCheck={selectType === "checkbox" ? onCheck : undefined}
        onRightClick={(event) => onRightClick?.(event.node.key)}
        onSelect={selectType === "radio" ? onSelect : undefined}
      />
    </div>
  );
}

export default RunPathTree;
