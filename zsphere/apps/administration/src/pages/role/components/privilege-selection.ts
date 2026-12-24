export interface PrivilegeAction {
  key: string;
  name: string;
  selected?: boolean;
}

export interface PrivilegeView {
  key: string;
  name?: string;
  selected?: boolean;
}

export interface UIPrivilegeResource {
  actions: PrivilegeAction[];
  views: PrivilegeView[];
}

export type UIPrivilegeMap = Record<string, UIPrivilegeResource>;

export interface PrivilegeSelectionState {
  uiPrivilege: UIPrivilegeMap;
  checkedKeys: string[];
}

export interface PrivilegeTreeNode {
  key: string;
  children?: PrivilegeTreeNode[];
}

export interface PrivilegeTreeCheckState {
  checked: string[];
  halfChecked: string[];
}

/**
 * 已确认的操作权限依赖资源页面入口。提交任一操作时，同步选中资源节点，
 * 并开启该资源的视图权限，避免提交时被 checkedKeys 过滤掉。
 */
export const ensureResourceCheckedForSelectedActions = (
  state: PrivilegeSelectionState,
  resourceKey: string,
  hasSelectedActions: boolean,
): PrivilegeSelectionState => {
  const resource = state.uiPrivilege[resourceKey];

  if (!resource || !hasSelectedActions) {
    return state;
  }

  return {
    checkedKeys: state.checkedKeys.includes(resourceKey)
      ? state.checkedKeys
      : [...state.checkedKeys, resourceKey],
    uiPrivilege: {
      ...state.uiPrivilege,
      [resourceKey]: {
        ...resource,
        views: resource.views.map((view) => ({
          ...view,
          selected: true,
        })),
      },
    },
  };
};

/**
 * 将弹窗中的操作选择提交到角色权限。弹窗编辑期间只维护草稿，调用此方法时
 * 才会影响树节点的选中和半选状态。
 */
export const commitResourceActionSelection = (
  state: PrivilegeSelectionState,
  resourceKey: string,
  selectedActionKeys: string[],
): PrivilegeSelectionState => {
  const resource = state.uiPrivilege[resourceKey];

  if (!resource) {
    return state;
  }

  const selectedActionKeySet = new Set(selectedActionKeys);
  const actions = resource.actions.map((action) => ({
    ...action,
    selected: selectedActionKeySet.has(action.key),
  }));

  if (!actions.some((action) => action.selected)) {
    return {
      checkedKeys: state.checkedKeys.filter((key) => key !== resourceKey),
      uiPrivilege: {
        ...state.uiPrivilege,
        [resourceKey]: {
          ...resource,
          actions,
          views: resource.views.map((view) => ({
            ...view,
            selected: false,
          })),
        },
      },
    };
  }

  return ensureResourceCheckedForSelectedActions(
    {
      checkedKeys: state.checkedKeys,
      uiPrivilege: {
        ...state.uiPrivilege,
        [resourceKey]: {
          ...resource,
          actions,
        },
      },
    },
    resourceKey,
    true,
  );
};

/**
 * 树节点点击时，将该节点及其后代资源统一设为全选或取消，保留原有的
 * 父子级联交互；操作弹窗内的部分选择则不会走这条路径。
 */
export const setResourcesSelected = (
  state: PrivilegeSelectionState,
  resourceKeys: string[],
  selected: boolean,
): PrivilegeSelectionState => {
  const resourceKeySet = new Set(resourceKeys);
  const nextCheckedKeySet = new Set(state.checkedKeys);
  const uiPrivilege = { ...state.uiPrivilege };

  resourceKeySet.forEach((resourceKey) => {
    const resource = uiPrivilege[resourceKey];

    if (!resource) {
      return;
    }

    uiPrivilege[resourceKey] = {
      ...resource,
      actions: resource.actions.map((action) => ({
        ...action,
        selected,
      })),
      views: resource.views.map((view) => ({
        ...view,
        selected,
      })),
    };

    if (selected) {
      nextCheckedKeySet.add(resourceKey);
    } else {
      nextCheckedKeySet.delete(resourceKey);
    }
  });

  return {
    checkedKeys: Array.from(nextCheckedKeySet),
    uiPrivilege,
  };
};

/** 返回目标树节点下可配置的资源键。 */
export const getResourceKeysInSubtree = (
  treeData: PrivilegeTreeNode[],
  targetKey: string,
  uiPrivilege: UIPrivilegeMap,
): string[] => {
  const findNode = (
    nodes: PrivilegeTreeNode[],
  ): PrivilegeTreeNode | undefined => {
    for (const node of nodes) {
      if (node.key === targetKey) {
        return node;
      }

      const matchedNode = node.children ? findNode(node.children) : undefined;

      if (matchedNode) {
        return matchedNode;
      }
    }

    return undefined;
  };
  const collectResourceKeys = (node: PrivilegeTreeNode): string[] => [
    ...(uiPrivilege[node.key] ? [node.key] : []),
    ...(node.children?.flatMap(collectResourceKeys) ?? []),
  ];
  const targetNode = findNode(treeData);

  return targetNode ? collectResourceKeys(targetNode) : [];
};

type NodeCheckStatus = "checked" | "halfChecked" | "unchecked";

interface NodeCheckResult {
  selectable: boolean;
  status: NodeCheckStatus;
}

/**
 * checkedKeys 用于保存资源已启用；树的视觉状态则依据视图和操作的选择数量派生。
 * 这让“打开控制台 1/65”既会随 vm 一起提交，又会显示为 vm 的半勾选状态。
 */
export const getPrivilegeTreeCheckState = (
  treeData: PrivilegeTreeNode[],
  uiPrivilege: UIPrivilegeMap,
  checkedKeys: string[],
): PrivilegeTreeCheckState => {
  const checkedKeySet = new Set(checkedKeys);
  const checked: string[] = [];
  const halfChecked: string[] = [];

  const getNodeCheckResult = (node: PrivilegeTreeNode): NodeCheckResult => {
    const resource = uiPrivilege[node.key];

    if (resource) {
      const hasSelectedAction = resource.actions.some(
        (action) => action.selected,
      );

      // 对存在操作项的资源，0 个操作即代表该资源未授权。这样即使
      // checkedKeys 因受控表单更新时序暂时保留旧键，也不会显示半选。
      if (
        !checkedKeySet.has(node.key) ||
        (resource.actions.length > 0 && !hasSelectedAction)
      ) {
        return { selectable: true, status: "unchecked" };
      }

      const isFullySelected =
        resource.actions.every((action) => action.selected) &&
        resource.views.every((view) => view.selected);

      return {
        selectable: true,
        status: isFullySelected ? "checked" : "halfChecked",
      };
    }

    const childResults = (node.children ?? [])
      .map(getNodeCheckResult)
      .filter((result) => result.selectable);

    if (childResults.length === 0) {
      return { selectable: false, status: "unchecked" };
    }

    if (childResults.every((result) => result.status === "checked")) {
      return { selectable: true, status: "checked" };
    }

    if (childResults.some((result) => result.status !== "unchecked")) {
      return { selectable: true, status: "halfChecked" };
    }

    return { selectable: true, status: "unchecked" };
  };

  const collectCheckState = (node: PrivilegeTreeNode) => {
    const result = getNodeCheckResult(node);

    if (result.status === "checked") {
      checked.push(node.key);
    } else if (result.status === "halfChecked") {
      halfChecked.push(node.key);
    }

    node.children?.forEach(collectCheckState);
  };

  treeData.forEach(collectCheckState);

  return { checked, halfChecked };
};
