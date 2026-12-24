import type { VGpuDevice as IVGpuDevice } from "@zstack/zsphere-types/graphql";
// 单选
export const verifySingleSelect = (selectedList: IVGpuDevice[]): boolean => {
  return selectedList.length === 1;
};

// 没有选择
export const verifyNoSelect = (selectedList: IVGpuDevice[]): boolean => {
  return selectedList.length === 0;
};

// 启动
export const verifyEnabled = async (current: IVGpuDevice) => {
  return current.state !== "Enabled";
};

// 停止
export const verifyDisabled = async (current: IVGpuDevice) => {
  return current.state !== "Disabled";
};
