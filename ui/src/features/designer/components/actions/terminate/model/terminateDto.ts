import type { BaseActionConfig, WeaverActionNodeData } from "@/features/designer/types/nodeData";

export type TerminationStatus = "COMPLETED" | "FAILED" | "TERMINATED";

export interface TerminateActionConfig extends BaseActionConfig {
  status?: string;
  reason?: string;
  output?: unknown;
  messageCode?: string;
  languageCode?: string;
  variables?: unknown;
}

export type TerminateNodeData = WeaverActionNodeData<TerminateActionConfig>;

export interface NodePosition {
  x?: string | number;
  y?: string | number;
}

export const TERMINATION_STATUSES: TerminationStatus[] = [
  "COMPLETED",
  "FAILED",
  "TERMINATED",
];

export const generateTerminateReferenceName = (): string => {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let suffix = "";
  for (let i = 0; i < 8; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `terminate_${suffix}`;
};

export const normalizeTerminateWorkflowOutput = (output: unknown): Record<string, unknown> => {
  if (output && typeof output === "object" && !Array.isArray(output)) {
    return output as Record<string, unknown>;
  }
  if (typeof output !== "string" || !output.trim()) return {};

  try {
    const parsed = JSON.parse(output);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
};

export const buildTerminateDraftData = (data?: TerminateNodeData | null): TerminateNodeData => {
  const existingRefName = String(
    data?.config?.name ?? data?.config?.referenceName ?? data?.config?.reference ?? ""
  ).trim();
  const referenceName = existingRefName || generateTerminateReferenceName();
  const messageCode = String(data?.config?.messageCode ?? "").trim();
  const hasReason = data?.config?.reason !== undefined;

  return {
    ...(data ?? {}),
    name: data?.name || "Terminate",
    config: {
      ...(data?.config ?? {}),
      name: referenceName,
      referenceName,
      reference: referenceName,
      status: String(data?.config?.status || "COMPLETED").toUpperCase(),
      reason: hasReason ? data?.config?.reason : messageCode ? "" : "Workflow terminated",
      output: data?.config?.output ?? {},
      messageCode,
      languageCode: String(data?.config?.languageCode ?? "").trim(),
      variables: data?.config?.variables ?? {},
    },
  };
};

export const exportTerminateActionData = (
  nodeData?: TerminateNodeData | null,
  ..._meta: [nodeId?: string, position?: NodePosition]
) => {
  void _meta;
  const cfg = nodeData?.config ?? {};
  const taskReferenceName =
    String(cfg.taskReferenceName ?? cfg.referenceName ?? cfg.name ?? "terminate").trim() ||
    "terminate";
  const messageCode = String(cfg.messageCode ?? "").trim();
  const languageCode = String(cfg.languageCode ?? "").trim();
  const rawReason = cfg.reason !== undefined ? String(cfg.reason).trim() : "";
  const variables = normalizeTerminateWorkflowOutput(cfg.variables);

  const inputParameters: Record<string, unknown> = {
    terminationStatus: String(cfg.status || "COMPLETED").toUpperCase(),
    workflowOutput: normalizeTerminateWorkflowOutput(cfg.output),
  };

  if (rawReason) {
    inputParameters.terminationReason = rawReason;
  } else if (!messageCode) {
    inputParameters.terminationReason = "Workflow terminated";
  }

  if (messageCode) {
    inputParameters.messageCode = messageCode;
    if (languageCode && languageCode !== "default") {
      inputParameters.languageCode = languageCode;
    }
    if (Object.keys(variables).length > 0) {
      inputParameters.variables = variables;
    }
  }

  return {
    name: "terminate",
    taskReferenceName,
    inputParameters,
    type: "TERMINATE",
  };
};
