import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  buildTerminateDraftData,
  exportTerminateActionData,
} from "./model/terminateDto";
import { TerminateConfigForm } from "./TerminateConfigForm";
import { RespondConfigForm } from "@/features/designer/components/actions/respond/RespondConfigForm";
import { normalizeWorkflowDtoJsonToTopology } from "@/features/designer/utils/workflowSerialization";
import { translationApi } from "@/features/translations";

vi.mock("@/components/common/editors", () => ({
  WeaverCodeEditor: ({
    className,
    value,
    onChange,
  }: {
    className?: string;
    value?: string;
    onChange?: (val: string) => void;
  }) => (
    <textarea
      data-testid={className || "code-editor"}
      value={value ?? ""}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
  toWeaverSuggestions: () => [],
}));

vi.mock("@/features/translations", () => ({
  translationApi: {
    fetchWorkflowTranslationsMap: vi.fn(),
  },
}));

describe("Terminate translations UI support", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(translationApi.fetchWorkflowTranslationsMap).mockResolvedValue({
      ORDER_CONFIRMED: { en: "Order confirmed", ar: "تم تأكيد الطلب" },
      PAYMENT_DECLINED: { en: "Payment declined" },
    });
  });

  it("exports plain TERMINATE without translation keys when messageCode is empty", () => {
    const exported = exportTerminateActionData({
      name: "Terminate",
      config: {
        name: "terminate_1",
        status: "COMPLETED",
        output: { ok: true },
      },
    });

    expect(exported.inputParameters).toEqual({
      terminationStatus: "COMPLETED",
      workflowOutput: { ok: true },
      terminationReason: "Workflow terminated",
    });
  });

  it("exports messageCode, languageCode, and variables and omits default reason when reason is blank", () => {
    const exported = exportTerminateActionData({
      name: "Terminate",
      config: {
        name: "end_failed_ref",
        status: "FAILED",
        reason: "",
        output: { orderId: "${workflow.input.orderId}" },
        messageCode: "PAYMENT_DECLINED",
        languageCode: "${workflow.input._language}",
        variables: { orderId: "${workflow.input.orderId}" },
      },
    });

    expect(exported.inputParameters).toEqual({
      terminationStatus: "FAILED",
      workflowOutput: { orderId: "${workflow.input.orderId}" },
      messageCode: "PAYMENT_DECLINED",
      languageCode: "${workflow.input._language}",
      variables: { orderId: "${workflow.input.orderId}" },
    });
    expect(exported.inputParameters).not.toHaveProperty("terminationReason");
  });

  it("preserves explicit terminationReason alongside messageCode", () => {
    const exported = exportTerminateActionData({
      name: "Terminate",
      config: {
        name: "end_failed_ref",
        status: "FAILED",
        reason: "Custom failure reason",
        messageCode: "PAYMENT_DECLINED",
      },
    });

    expect(exported.inputParameters.terminationReason).toBe("Custom failure reason");
    expect(exported.inputParameters.messageCode).toBe("PAYMENT_DECLINED");
  });

  it("deserializes TERMINATE translation fields from workflow DTO JSON", () => {
    const topology = normalizeWorkflowDtoJsonToTopology({
      name: "translation-test",
      version: 1,
      tasks: [
        {
          name: "terminate",
          taskReferenceName: "end_failed_ref",
          type: "TERMINATE",
          inputParameters: {
            terminationStatus: "FAILED",
            messageCode: "PAYMENT_DECLINED",
            languageCode: "ar-EG",
            variables: { orderId: "1001" },
            workflowOutput: { ok: false },
          },
        },
      ],
    });

    const terminateNode = topology.nodes.find((n: { type: string }) => n.type === "TERMINATE");
    expect(terminateNode).toBeDefined();
    expect(terminateNode.data.config.messageCode).toBe("PAYMENT_DECLINED");
    expect(terminateNode.data.config.languageCode).toBe("ar-EG");
    expect(terminateNode.data.config.variables).toEqual({ orderId: "1001" });
    expect(terminateNode.data.config.reason).toBe("");
  });

  it("builds draft without forcing default reason when messageCode is already present", () => {
    const draft = buildTerminateDraftData({
      name: "Terminate",
      config: {
        name: "t1",
        status: "FAILED",
        messageCode: "PAYMENT_DECLINED",
      },
    });

    expect(draft.config?.reason).toBe("");
    expect(draft.config?.messageCode).toBe("PAYMENT_DECLINED");
  });

  it("picks a message code in TerminateConfigForm, clears default reason, and opens translations modal", async () => {
    const onChange = vi.fn();
    const onOpenTranslationsModal = vi.fn();

    render(
      <TerminateConfigForm
        data={{
          name: "Terminate",
          config: {
            name: "t_ref",
            status: "FAILED",
            reason: "Workflow terminated",
            output: {},
            messageCode: "",
            languageCode: "",
            variables: {},
          },
        }}
        onChange={onChange}
        workflowName="order_flow"
        workflowVersion={1}
        onOpenTranslationsModal={onOpenTranslationsModal}
      />
    );

    expect(screen.getByLabelText("Message Code")).toBeInTheDocument();
    expect(screen.getByLabelText("Language Code")).toBeInTheDocument();
    expect(screen.queryByTestId("terminate-variables-json-editor")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pick from defined message codes" }));
    expect(await screen.findByText("ORDER_CONFIRMED")).toBeInTheDocument();
    fireEvent.click(screen.getByText("ORDER_CONFIRMED"));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith({
        config: expect.objectContaining({
          messageCode: "ORDER_CONFIRMED",
          reason: "",
        }),
      });
    });

    // Open menu again and launch Manage translations...
    fireEvent.click(screen.getByRole("button", { name: "Pick from defined message codes" }));
    fireEvent.click(await screen.findByText("Manage translations..."));
    expect(onOpenTranslationsModal).toHaveBeenCalledTimes(1);
  });

  it("renders Translation Variables editor when messageCode is set and keeps RespondConfigForm working", () => {
    render(
      <TerminateConfigForm
        data={{
          name: "Terminate",
          config: {
            name: "t_ref",
            status: "COMPLETED",
            messageCode: "ORDER_CONFIRMED",
            variables: { orderId: "123" },
            output: {},
          },
        }}
        onChange={vi.fn()}
        workflowName="order_flow"
        workflowVersion={1}
      />
    );

    expect(screen.getByTestId("terminate-variables-json-editor")).toBeInTheDocument();

    render(
      <RespondConfigForm
        data={{
          name: "Respond",
          config: {
            name: "respond_1",
            messageCode: "ORDER_CONFIRMED",
            languageCode: "${workflow.input._language}",
          },
        }}
        onChange={vi.fn()}
        workflowName="order_flow"
        workflowVersion={1}
      />
    );

    expect(screen.getByLabelText(/Message Code \*/i)).toBeInTheDocument();
  });
});
