import { Icon } from "@zstack/icon";
import { ActionWrapper } from "@zstack/zsphere-components";
import type {
  VolumeSnapshot,
  VolumeSnapshotGroup,
} from "@zstack/zsphere-types/graphql";
import { useSize } from "ahooks";
import { Tree } from "antd";
import type { DirectoryTreeProps } from "antd/es/tree";
import React, { useCallback, useRef } from "react";

import { useActionConfig as useSnapshotActionConfig } from "../../config";
import useVmActionConfig from "../../config/useActionConfig-sub-vm";
import type { SnapshotTreeViewNode } from "../../types";
import TreeNodeTitle from "./tree-node";

import style from "./style.module.less";

interface IProps {
  expandedKeys: string[];
  selectedKeys: string[];
  onTreeNodeSelect: DirectoryTreeProps<SnapshotTreeViewNode>["onSelect"];
  onTreeNodeExpand: DirectoryTreeProps<SnapshotTreeViewNode>["onExpand"];
  onRightClick?: (key: string) => void;
  treeData: SnapshotTreeViewNode[];
  loadData?: DirectoryTreeProps<SnapshotTreeViewNode>["loadData"];
  onLoad?: DirectoryTreeProps<SnapshotTreeViewNode>["onLoad"];
  loadedKeys?: string[];
}

type SnapshotActionItem = VolumeSnapshot | VolumeSnapshotGroup;

const DirectoryTree: React.FC<IProps> = ({
  selectedKeys = ["-1"],
  expandedKeys = ["-1"],
  treeData = [],
  onTreeNodeSelect,
  onTreeNodeExpand,
  onRightClick,
  loadData,
  onLoad,
  loadedKeys,
}) => {
  const treeRef = useRef<HTMLDivElement>(null);
  const size = useSize(treeRef);
  const genKey = () => Math.random().toString(16).substring(2);
  const treeElementKey = useRef<string>(genKey());

  //不同视角，不同操作
  const view = useCallback((_: SnapshotActionItem[], type: string) => {
    if (type === "vm") {
      return "sub.virtualization.snapshot.dir";
    }
    return "virtualization.dir";
  }, []);

  //自渲染树节点
  const directoryItem = (nodeData: SnapshotTreeViewNode) => {
    const { title, key, attr = {}, resourceType } = nodeData;
    const isCurrent = resourceType === "snapshot" && nodeData.current;
    const snapshotCount =
      resourceType === "vm" ? nodeData.snapshotCount : undefined;
    const snapshotSize =
      resourceType === "vm" ? nodeData.snapshotSize : undefined;

    return (
      <TreeNodeTitle
        itemKey={key}
        type={resourceType}
        title={title}
        attr={attr}
        isCurrent={isCurrent}
        count={snapshotCount}
        size={snapshotSize}
      />
    );
  };

  return (
    <div className={style.tree} ref={treeRef}>
      {/*ActionWrapper:目录树的右键操作*/}
      <ActionWrapper<SnapshotActionItem>
        view={view}
        position="directory"
        actionConfig={{
          vm: useVmActionConfig() as any,
          snapshot: useSnapshotActionConfig(),
        }}
      >
        <Tree.DirectoryTree
          key={treeElementKey.current}
          height={size.height}
          titleRender={directoryItem}
          onRightClick={(e) => {
            onRightClick?.(String(e.node.key));
            onTreeNodeSelect?.([e.node.key], {
              event: "select",
              selected: true,
              node: e.node,
              selectedNodes: [e.node],
              nativeEvent: e.event.nativeEvent,
            });
          }}
          showIcon={false}
          itemHeight={32}
          blockNode
          showLine={false}
          treeData={treeData}
          onSelect={onTreeNodeSelect}
          onExpand={onTreeNodeExpand}
          switcherIcon={
            <span>
              <Icon type="arrow-down-fill" />
            </span>
          }
          expandedKeys={expandedKeys}
          expandAction={false}
          selectedKeys={selectedKeys}
          loadData={loadData}
          loadedKeys={loadedKeys}
          onLoad={onLoad}
        />
      </ActionWrapper>
    </div>
  );
};

export default DirectoryTree;
