import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DoWhileNodeConfig } from "./DoWhileNodeConfig";
import { DoWhileNodeDefinition } from "./DoWhileNodeDefinition";
import { getNodeDefinition } from "../../nodeDefinitionRegistry";

vi.mock("@/components/common/editors", () => ({
  WeaverCodeEditor: ({ value, onChange, language }: any) => (
    <textarea
      data-testid={`code-editor-${language}`}
      value={value ?? ""}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
}));

describe("DoWhileNodeConfig", () => {
  const baseNode: any = {
    id: "dw-1",
    type: "DO_WHILE",
    position: { x: 0, y: 0 },
    data: { name: "Do While", kind: "DO_WHILE", config: {} },
  };

  it("is registered in nodeDefinitionRegistry under DO_WHILE", () => {
    expect(getNodeDefinition("DO_WHILE")).toBe(DoWhileNodeDefinition);
  });

  it("renders Condition mode by default and switches to List Iteration mode via select", () => {
    const onChange = vi.fn();
    render(
      <DoWhileNodeConfig
        node={baseNode}
        value={{
          taskReferenceName: "my_loop",
          loopMode: "CONDITION",
          loopCondition: "if ($.my_loop['iteration'] < 3) { true; } else { false; }",
        }}
        onChange={onChange}
      />
    );

    expect(screen.getByText("Loop Condition")).toBeInTheDocument();
    expect(screen.getByTestId("code-editor-javascript")).toHaveValue(
      "if ($.my_loop['iteration'] < 3) { true; } else { false; }"
    );

    fireEvent.mouseDown(screen.getByRole("combobox", { name: /loop mode/i }));
    fireEvent.click(screen.getByRole("option", { name: /list iteration/i }));

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        loopMode: "LIST",
        items: "${workflow.input.items}",
        loopCondition: "",
      })
    );
  });

  it("renders Items Expression and loopItem/loopIndex guidance in List Iteration mode without condition fields", () => {
    const onChange = vi.fn();
    render(
      <DoWhileNodeConfig
        node={baseNode}
        value={{
          taskReferenceName: "order_loop",
          loopMode: "LIST",
          items: "${workflow.input.orders}",
        }}
        onChange={onChange}
      />
    );

    expect(screen.getByDisplayValue("${workflow.input.orders}")).toBeInTheDocument();
    expect(screen.getByText("${order_loop.output.loopItem}")).toBeInTheDocument();
    expect(screen.getByText("${order_loop.output.loopIndex}")).toBeInTheDocument();
    expect(screen.queryByTestId("code-editor-javascript")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /evaluator type/i })).not.toBeInTheDocument();
  });
});
