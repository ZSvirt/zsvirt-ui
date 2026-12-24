import type { OperationApi } from "@zstack/zsphere-types/graphql";

const baremetalImportJobName = "APIBatchCreateBaremetalChassisMsg";

interface LongJobResponse {
  jobName?: string;
  jobResult?: unknown;
}

interface OperationResponse extends LongJobResponse {
  inventory?: LongJobResponse;
}

interface ImportRowResult {
  success?: boolean | string;
  error?: { details?: unknown };
}

export function getBaremetalImportFailureReason(
  response: OperationResponse | null | undefined,
  api: Pick<OperationApi, "req" | "longjob">,
): string {
  const inventory = response?.inventory;
  const jobResult = response?.jobResult ?? inventory?.jobResult;
  if (!jobResult) {
    return "";
  }

  try {
    const jobName =
      response?.jobName ??
      inventory?.jobName ??
      api.longjob?.jobName ??
      (api.req ? JSON.parse(api.req)?.jobName : undefined);
    if (jobName !== baremetalImportJobName) {
      return "";
    }
    const rows: unknown =
      typeof jobResult === "string" ? JSON.parse(jobResult) : jobResult;
    if (!Array.isArray(rows)) {
      return "";
    }
    const details: string[] = [];
    for (const row of rows as (ImportRowResult | null)[]) {
      if (row?.success === false || row?.success === "false") {
        const detail = row.error?.details;
        const message = typeof detail === "string" ? detail.trim() : "";
        if (message) {
          details.push(message);
        }
      }
    }
    return details.join("\n");
  } catch {
    return "";
  }
}
