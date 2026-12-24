import {
  commitResourceActionSelection,
  ensureResourceCheckedForSelectedActions,
  getPrivilegeTreeCheckState,
  setResourcesSelected,
  type UIPrivilegeMap,
} from "../privilege-selection";

const createPrivilegeMap = (): UIPrivilegeMap => ({
  vm: {
    actions: [
      {
        key: "virtualization.console",
        name: "打开控制台",
        selected: true,
      },
    ],
    views: [
      { key: "list", name: "列表页", selected: false },
      { key: "detail", name: "详情页", selected: false },
    ],
  },
});

const createPartiallySelectedPrivilegeMap = (): UIPrivilegeMap => ({
  vm: {
    actions: [
      {
        key: "virtualization.console",
        name: "打开控制台",
        selected: true,
      },
      {
        key: "virtualization.stop",
        name: "关机",
        selected: false,
      },
    ],
    views: [
      { key: "list", name: "列表页", selected: true },
      { key: "detail", name: "详情页", selected: true },
    ],
  },
});

describe("ensureResourceCheckedForSelectedActions", () => {
  it("selects the resource and its views when an action is selected", () => {
    const uiPrivilege = createPrivilegeMap();

    const result = ensureResourceCheckedForSelectedActions(
      { uiPrivilege, checkedKeys: ["dashboard"] },
      "vm",
      true,
    );

    expect(result.checkedKeys).toEqual(["dashboard", "vm"]);
    expect(result.uiPrivilege.vm.actions).toEqual(uiPrivilege.vm.actions);
    expect(result.uiPrivilege.vm.views).toEqual([
      { key: "list", name: "列表页", selected: true },
      { key: "detail", name: "详情页", selected: true },
    ]);
    expect(uiPrivilege.vm.views.every((view) => !view.selected)).toBe(true);
  });

  it("does not select a resource when all actions are cleared", () => {
    const uiPrivilege = createPrivilegeMap();

    const result = ensureResourceCheckedForSelectedActions(
      { uiPrivilege, checkedKeys: ["dashboard"] },
      "vm",
      false,
    );

    expect(result).toEqual({ uiPrivilege, checkedKeys: ["dashboard"] });
  });

  it("does not add a duplicated checked key", () => {
    const result = ensureResourceCheckedForSelectedActions(
      { uiPrivilege: createPrivilegeMap(), checkedKeys: ["dashboard", "vm"] },
      "vm",
      true,
    );

    expect(result.checkedKeys).toEqual(["dashboard", "vm"]);
  });

  it("renders a resource with a subset of actions as half checked", () => {
    const checkState = getPrivilegeTreeCheckState(
      [
        {
          key: "resource",
          children: [{ key: "vm" }],
        },
      ],
      createPartiallySelectedPrivilegeMap(),
      ["vm"],
    );

    expect(checkState.checked).toEqual([]);
    expect(checkState.halfChecked).toEqual(["resource", "vm"]);
  });

  it("only renders a half checked resource after action changes are confirmed", () => {
    const state = {
      uiPrivilege: createPartiallySelectedPrivilegeMap(),
      checkedKeys: ["dashboard"],
    };
    const treeData = [
      {
        key: "resource",
        children: [{ key: "vm" }],
      },
    ];

    expect(
      getPrivilegeTreeCheckState(treeData, state.uiPrivilege, state.checkedKeys)
        .halfChecked,
    ).toEqual([]);

    const confirmedState = commitResourceActionSelection(state, "vm", [
      "virtualization.console",
    ]);

    expect(state.checkedKeys).toEqual(["dashboard"]);
    expect(
      getPrivilegeTreeCheckState(
        treeData,
        confirmedState.uiPrivilege,
        confirmedState.checkedKeys,
      ).halfChecked,
    ).toEqual(["resource", "vm"]);
  });

  it("clears the resource selection when all actions are removed and confirmed", () => {
    const state = {
      uiPrivilege: createPartiallySelectedPrivilegeMap(),
      checkedKeys: ["vm"],
    };
    const treeData = [
      {
        key: "resource",
        children: [{ key: "vm" }],
      },
    ];

    const confirmedState = commitResourceActionSelection(state, "vm", []);

    expect(confirmedState.checkedKeys).toEqual([]);
    expect(
      confirmedState.uiPrivilege.vm.actions.every((action) => !action.selected),
    ).toBe(true);
    expect(
      confirmedState.uiPrivilege.vm.views.every((view) => !view.selected),
    ).toBe(true);
    expect(
      getPrivilegeTreeCheckState(
        treeData,
        confirmedState.uiPrivilege,
        confirmedState.checkedKeys,
      ),
    ).toEqual({ checked: [], halfChecked: [] });
  });

  it("renders no selection when a stale checked key has zero selected actions", () => {
    const uiPrivilege = createPartiallySelectedPrivilegeMap();
    uiPrivilege.vm.actions.forEach((action) => {
      action.selected = false;
    });
    const treeData = [
      {
        key: "resource",
        children: [{ key: "vm" }],
      },
    ];

    expect(getPrivilegeTreeCheckState(treeData, uiPrivilege, ["vm"])).toEqual({
      checked: [],
      halfChecked: [],
    });
  });

  it("selects every action and view when a tree node is checked", () => {
    const result = setResourcesSelected(
      {
        uiPrivilege: createPartiallySelectedPrivilegeMap(),
        checkedKeys: ["dashboard"],
      },
      ["vm"],
      true,
    );

    expect(result.checkedKeys).toEqual(["dashboard", "vm"]);
    expect(
      result.uiPrivilege.vm.actions.every((action) => action.selected),
    ).toBe(true);
    expect(result.uiPrivilege.vm.views.every((view) => view.selected)).toBe(
      true,
    );
  });
});
