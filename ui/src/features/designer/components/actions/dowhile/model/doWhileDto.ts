import type { BaseActionConfig, WeaverActionNodeData } from "@/features/designer/types/nodeData";

export type DoWhileMode = "CONDITION" | "LIST";

export interface DoWhileActionConfig extends BaseActionConfig {
  loopCondition?: string;
  evaluatorType?: string;
  items?: string;
  loopMode?: DoWhileMode;
  keepLastN?: number | string;
  inputParameters?: Record<string, any>;
  loopOver?: any[];
}

export interface DoWhileNodeData extends WeaverActionNodeData<DoWhileActionConfig> {}

export interface NodePosition {
  x?: string | number;
  y?: string | number;
}

export const DEFAULT_DO_WHILE_CONDITION =
  "if ($.do_while['iteration'] < 3) { true; } else { false; }";

export const generateDoWhileReferenceName = (): string => {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let suffix = "";
  for (let i = 0; i < 8; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `do_while_${suffix}`;
};

export const resolveDoWhileMode = (cfg?: DoWhileActionConfig | null): DoWhileMode => {
  if (cfg?.loopMode === "LIST" || cfg?.loopMode === "CONDITION") {
    return cfg.loopMode;
  }
  return String(cfg?.items ?? "").trim() ? "LIST" : "CONDITION";
};

export const buildDoWhileDraftData = (data?: DoWhileNodeData | null): DoWhileNodeData => {
  const existingRefName = String(
    data?.config?.name ??
      data?.config?.referenceName ??
      data?.config?.reference ??
      data?.config?.taskReferenceName ??
      ""
  ).trim();
  const referenceName = existingRefName || generateDoWhileReferenceName();
  const loopMode = resolveDoWhileMode(data?.config);
  const defaultCondition = `if ($.${referenceName}['iteration'] < 3) { true; } else { false; }`;
  const loopCondition =
    data?.config?.loopCondition !== undefined
      ? String(data.config.loopCondition)
      : loopMode === "CONDITION"
        ? defaultCondition
        : "";
  const items =
    data?.config?.items !== undefined
      ? String(data.config.items)
      : loopMode === "LIST"
        ? "${workflow.input.items}"
        : "";

  return {
    ...(data ?? {}),
    name: data?.name || "Do While",
    kind: "DO_WHILE",
    config: {
      ...(data?.config ?? {}),
      name: referenceName,
      referenceName,
      reference: referenceName,
      taskReferenceName: referenceName,
      loopMode,
      evaluatorType: String(data?.config?.evaluatorType ?? "javascript").trim() || "javascript",
      loopCondition,
      items,
      keepLastN: data?.config?.keepLastN ?? "",
      inputParameters: data?.config?.inputParameters ?? {},
      loopOver: Array.isArray(data?.config?.loopOver) ? data.config.loopOver : [],
    },
  };
};

export const exportDoWhileActionData = (
  nodeData?: DoWhileNodeData | null,
  _nodeId?: string,
  _position: NodePosition = {}
) => {
  const cfg = nodeData?.config ?? {};
  const taskReferenceName =
    String(
      cfg.taskReferenceName ?? cfg.referenceName ?? cfg.reference ?? cfg.name ?? "do_while"
    ).trim() || "do_while";

  const loopMode = resolveDoWhileMode(cfg);
  const rawCondition =
    loopMode === "LIST"
      ? ""
      : cfg.loopCondition !== undefined
        ? String(cfg.loopCondition).trim()
        : `if ($.${taskReferenceName}['iteration'] < 3) { true; } else { false; }`;
  const rawItems = String(cfg.items ?? "").trim();

  const inputParameters: Record<string, any> = {
    ...(cfg.inputParameters && typeof cfg.inputParameters === "object" ? cfg.inputParameters : {}),
  };

  if (cfg.keepLastN !== undefined && cfg.keepLastN !== null && String(cfg.keepLastN).trim() !== "") {
    const parsedKeepLastN = Number(cfg.keepLastN);
    if (!Number.isNaN(parsedKeepLastN) && parsedKeepLastN > 0) {
      inputParameters.keepLastN = Math.floor(parsedKeepLastN);
    }
  } else {
    delete inputParameters.keepLastN;
  }

  const exported: Record<string, any> = {
    name: "do_while",
    taskReferenceName,
    type: "DO_WHILE",
    loopCondition: rawCondition,
    inputParameters,
    loopOver: Array.isArray(cfg.loopOver) ? cfg.loopOver : [],
  };

  if (cfg.evaluatorType && String(cfg.evaluatorType).trim() && String(cfg.evaluatorType).trim() !== "javascript") {
    exported.evaluatorType = String(cfg.evaluatorType).trim();
  }

  if (loopMode === "LIST" && rawItems) {
    exported.items = rawItems;
  }

  return exported;
};
