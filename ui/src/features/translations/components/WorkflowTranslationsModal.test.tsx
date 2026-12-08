import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { WorkflowTranslationsModal } from "./WorkflowTranslationsModal";
import { translationApi } from "@/features/translations/services/translationApi";
import { supportedLanguagesApi } from "@/features/settings";
import { useDesignerStore } from "@/features/designer/store/useDesignerStore";
import { START_NODE_ID } from "@/features/designer/constants/workflowNodes";

const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();

vi.mock("@/components/common/notifications", () => ({
  useWeaverNotification: () => ({
    success: mockShowSuccess,
    error: mockShowError,
  }),
}));

vi.mock("@/features/translations/services/translationApi", () => ({
  translationApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("@/features/settings", () => ({
  supportedLanguagesApi: {
    list: vi.fn(),
  },
}));

const sampleItems = [
  {
    id: "t-1",
    workflowName: "order_flow",
    workflowVersion: 1,
    messageCode: "order_confirmed",
    translations: {
      en: "Order confirmed",
      ar: "تم تأكيد الطلب",
    },
  },
  {
    id: "t-2",
    workflowName: "order_flow",
    workflowVersion: 1,
    messageCode: "payment_pending",
    translations: {
      en: "Payment pending",
    },
  },
  {
    id: "t-3",
    workflowName: "order_flow",
    workflowVersion: 1,
    messageCode: "missing_default_code",
    translations: {
      ar: "نص عربي فقط",
    },
  },
];

describe("WorkflowTranslationsModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useDesignerStore.setState({
      workflowName: "order_flow",
      workflowVersion: 1,
      workflowSupportedLanguages: ["en", "ar"],
      workflowLanguage: "en",
      nodes: [
        {
          id: START_NODE_ID,
          type: "startFlag",
          data: {
            name: "Start",
            config: {
              language: "en",
              supportedLanguages: ["en", "ar"],
            },
          },
          position: { x: 0, y: 0 },
        },
      ],
    });
    vi.mocked(supportedLanguagesApi.list).mockResolvedValue([
      { id: "1", code: "en", name: "English", active: true } as never,
      { id: "2", code: "ar", name: "Arabic", active: true } as never,
    ]);
    vi.mocked(translationApi.list).mockResolvedValue({
      content: sampleItems,
      totalElements: sampleItems.length,
      totalPages: 1,
      size: 100,
      number: 0,
    } as never);
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
      configurable: true,
    });
  });

  it("renders coverage statuses and selects the first translation on open", async () => {
    render(
      <WorkflowTranslationsModal
        open
        onClose={vi.fn()}
        workflowName="order_flow"
        workflowVersion={1}
      />
    );

    const list = screen.getByRole("list", { name: "Message codes" });
    expect(
      await within(list).findByRole("button", { name: /^order_confirmed/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Complete")).toBeInTheDocument();
    expect(screen.getByText("1/2")).toBeInTheDocument();
    expect(screen.getByText("Missing default")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Order confirmed")).toBeInTheDocument();
    expect(screen.getByDisplayValue("تم تأكيد الطلب")).toBeInTheDocument();
  });

  it("validates required message code and default translation before saving", async () => {
    render(
      <WorkflowTranslationsModal
        open
        onClose={vi.fn()}
        workflowName="order_flow"
        workflowVersion={1}
      />
    );

    const list = screen.getByRole("list", { name: "Message codes" });
    await within(list).findByRole("button", { name: /^order_confirmed/i });
    fireEvent.click(screen.getByRole("button", { name: /add code/i }));

    fireEvent.click(screen.getByRole("button", { name: /save translation/i }));

    expect(await screen.findByText("Message code is required")).toBeInTheDocument();
    expect(
      screen.getByText("Default language (EN) translation is required")
    ).toBeInTheDocument();
    expect(translationApi.create).not.toHaveBeenCalled();
  });

  it("guards unsaved edits with an in-app confirmation dialog when switching or closing", async () => {
    const onClose = vi.fn();
    render(
      <WorkflowTranslationsModal
        open
        onClose={onClose}
        workflowName="order_flow"
        workflowVersion={1}
      />
    );

    const list = screen.getByRole("list", { name: "Message codes" });
    await within(list).findByRole("button", { name: /^order_confirmed/i });
    const enInput = screen.getByLabelText(/english/i, { selector: "textarea" });
    fireEvent.change(enInput, { target: { value: "Updated order text" } });

    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    // Try switching to another code
    fireEvent.click(within(list).getByRole("button", { name: /^payment_pending/i }));
    expect(await screen.findByText("Discard unsaved changes?")).toBeInTheDocument();

    // Keep editing preserves dirty changes
    fireEvent.click(screen.getByRole("button", { name: /keep editing/i }));
    await waitFor(() =>
      expect(screen.queryByText("Discard unsaved changes?")).not.toBeInTheDocument()
    );
    expect(screen.getByDisplayValue("Updated order text")).toBeInTheDocument();

    // Try closing -> confirm discard -> closes
    fireEvent.click(screen.getByRole("button", { name: /close dialog/i }));
    expect(await screen.findByText("Discard unsaved changes?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^discard$/i }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("uses WeaverConfirmDialog for delete instead of window.confirm", async () => {
    const confirmSpy = vi.fn();
    Object.defineProperty(window, "confirm", {
      value: confirmSpy,
      configurable: true,
    });
    vi.mocked(translationApi.delete).mockResolvedValue(undefined as never);

    render(
      <WorkflowTranslationsModal
        open
        onClose={vi.fn()}
        workflowName="order_flow"
        workflowVersion={1}
      />
    );

    const list = screen.getByRole("list", { name: "Message codes" });
    await within(list).findByRole("button", { name: /^order_confirmed/i });
    fireEvent.click(within(list).getByRole("button", { name: "Delete order_confirmed" }));

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(await screen.findByText("Delete translation?")).toBeInTheDocument();

    const confirmButtons = screen.getAllByRole("button", { name: /^delete$/i });
    fireEvent.pointerDown(confirmButtons[confirmButtons.length - 1], { button: 0 });

    await waitFor(
      () => {
        expect(translationApi.delete).toHaveBeenCalledWith("t-1");
      },
      { timeout: 2500 }
    );
  });

  it("copies workflow translation expression to clipboard", async () => {
    render(
      <WorkflowTranslationsModal
        open
        onClose={vi.fn()}
        workflowName="order_flow"
        workflowVersion={1}
      />
    );

    const list = screen.getByRole("list", { name: "Message codes" });
    await within(list).findByRole("button", { name: /^order_confirmed/i });
    fireEvent.click(screen.getByText("Copy Expression"));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "${workflow.translations.order_confirmed}"
    );
    expect(screen.getByText("Copied")).toBeInTheDocument();
  });
});
