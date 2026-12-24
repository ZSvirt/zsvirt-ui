interface CpuHardwareInfo {
  basic?: {
    cpu_model?: string | null;
  };
}

export function getCpuModel(hardwareInfos?: CpuHardwareInfo) {
  const cpuModel = hardwareInfos?.basic?.cpu_model;

  if (cpuModel == null || cpuModel === "") {
    return;
  }

  return cpuModel.replace(/\s+/g, " ").trim() || undefined;
}
