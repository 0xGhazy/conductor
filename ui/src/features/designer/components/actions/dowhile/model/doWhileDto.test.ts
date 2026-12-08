import { describe, expect, it } from "vitest";
import {
  buildDoWhileDraftData,
  exportDoWhileActionData,
  resolveDoWhileMode,
} from "./doWhileDto";

describe("doWhileDto", () => {
  it("builds default draft data in CONDITION mode with DO_WHILE kind", () => {
    const draft = buildDoWhileDraftData();
    expect(draft.kind).toBe("DO_WHILE");
    expect(draft.name).toBe("Do While");
    expect(draft.config?.loopMode).toBe("CONDITION");
    expect(draft.config?.taskReferenceName).toMatch(/^do_while_/);
    expect(draft.config?.loopCondition).toContain("iteration");
  });

  it("resolves LIST mode when items expression is present", () => {
    expect(resolveDoWhileMode({ items: "${workflow.input.orders}" })).toBe("LIST");
    expect(resolveDoWhileMode({ loopCondition: "true" })).toBe("CONDITION");
  });

  it("exports canonical Conductor DO_WHILE JSON in CONDITION mode", () => {
    const exported = exportDoWhileActionData({
      name: "Do While",
      kind: "DO_WHILE",
      config: {
        taskReferenceName: "retry_loop",
        loopMode: "CONDITION",
        loopCondition: "if ($.retry_loop['iteration'] < 5) { true; } else { false; }",
        keepLastN: 2,
        inputParameters: { limit: 5 },
        loopOver: [{ name: "httpworker", taskReferenceName: "call_api", type: "SIMPLE" }],
      },
    });

    expect(exported).toEqual({
      name: "do_while",
      taskReferenceName: "retry_loop",
      type: "DO_WHILE",
      loopCondition: "if ($.retry_loop['iteration'] < 5) { true; } else { false; }",
      inputParameters: {
        limit: 5,
        keepLastN: 2,
      },
      loopOver: [{ name: "httpworker", taskReferenceName: "call_api", type: "SIMPLE" }],
    });
    expect(exported.items).toBeUndefined();
  });

  it("exports items field in LIST mode and keeps loopCondition as string", () => {
    const exported = exportDoWhileActionData({
      name: "Do While",
      kind: "DO_WHILE",
      config: {
        taskReferenceName: "order_loop",
        loopMode: "LIST",
        items: "${workflow.input.orders}",
        loopCondition: "",
        loopOver: [],
      },
    });

    expect(exported.type).toBe("DO_WHILE");
    expect(exported.items).toBe("${workflow.input.orders}");
    expect(exported.loopCondition).toBe("");
  });
});
