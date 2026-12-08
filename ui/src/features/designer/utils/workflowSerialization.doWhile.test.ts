import { describe, expect, it } from "vitest";
import {
  buildNestedWorkflowTasksFromGraph,
  normalizeWorkflowDtoJsonToTopology,
} from "./workflowSerialization";

describe("workflowSerialization DO_WHILE", () => {
  it("serializes DO_WHILE container with inner parentId nodes into loopOver and next edge into sequential tasks", () => {
    const nodes = [
      {
        id: "start",
        type: "startFlag",
        position: { x: 0, y: 0 },
        data: { name: "Start" },
      },
      {
        id: "dw-1",
        type: "DO_WHILE",
        position: { x: 0, y: 120 },
        data: {
          name: "Do While",
          kind: "DO_WHILE",
          config: {
            taskReferenceName: "my_loop",
            loopMode: "CONDITION",
            loopCondition: "if ($.my_loop['iteration'] < 3) { true; } else { false; }",
            keepLastN: 2,
          },
        },
      },
      {
        id: "loop-task-1",
        type: "HTTP_ACTION",
        parentId: "dw-1",
        extent: "parent",
        position: { x: 28, y: 76 },
        data: {
          name: "Call API",
          config: {
            taskReferenceName: "call_api",
            method: "GET",
            url: "https://example.com/status",
          },
        },
      },
      {
        id: "loop-task-2",
        type: "SCRIPT_ACTION",
        parentId: "dw-1",
        extent: "parent",
        position: { x: 28, y: 180 },
        data: {
          name: "Check Status",
          config: {
            taskReferenceName: "check_status",
            expression: "true",
          },
        },
      },
      {
        id: "next-task-1",
        type: "TERMINATE",
        position: { x: 0, y: 400 },
        data: {
          name: "Done",
          config: {
            taskReferenceName: "done_step",
            terminationStatus: "COMPLETED",
          },
        },
      },
    ];

    const edges = [
      { id: "e1", source: "start", target: "dw-1" },
      { id: "e-inner", source: "loop-task-1", target: "loop-task-2" },
      { id: "e3", source: "dw-1", sourceHandle: "next", target: "next-task-1" },
    ];

    const tasks = buildNestedWorkflowTasksFromGraph(nodes, edges);

    expect(tasks).toHaveLength(2);
    expect(tasks[0].type).toBe("DO_WHILE");
    expect(tasks[0].taskReferenceName).toBe("my_loop");
    expect(tasks[0].inputParameters.keepLastN).toBe(2);
    expect(tasks[0].loopOver).toHaveLength(2);
    expect(tasks[0].loopOver[0].taskReferenceName).toBe("call_api");
    expect(tasks[0].loopOver[1].taskReferenceName).toBe("check_status");
    expect(tasks[1].type).toBe("TERMINATE");
    expect(tasks[1].taskReferenceName).toBe("done_step");
  });

  it("imports Conductor DO_WHILE task JSON into DO_WHILE container with parentId inner nodes and next edge", () => {
    const workflowDto = {
      name: "loop_wf",
      version: 1,
      tasks: [
        {
          name: "do_while",
          taskReferenceName: "item_loop",
          type: "DO_WHILE",
          loopCondition: "",
          items: "${workflow.input.items}",
          inputParameters: { keepLastN: 5 },
          loopOver: [
            {
              name: "httpworker",
              taskReferenceName: "process_item",
              type: "SIMPLE",
              inputParameters: { url: "https://example.com/item", method: "POST" },
            },
            {
              name: "scriptworker",
              taskReferenceName: "log_item",
              type: "SIMPLE",
              inputParameters: { script: "true" },
            },
          ],
        },
        {
          name: "terminate",
          taskReferenceName: "finish",
          type: "TERMINATE",
          inputParameters: { terminationStatus: "COMPLETED" },
        },
      ],
    };

    const topology = normalizeWorkflowDtoJsonToTopology(workflowDto);
    const doWhileNode = topology.nodes.find((n: any) => n.type === "DO_WHILE");
    const processNode = topology.nodes.find((n: any) => n.data?.config?.taskReferenceName === "process_item");
    const logNode = topology.nodes.find((n: any) => n.data?.config?.taskReferenceName === "log_item");
    const finishNode = topology.nodes.find((n: any) => n.data?.config?.taskReferenceName === "finish");

    expect(doWhileNode).toBeDefined();
    expect(doWhileNode.data.config.loopMode).toBe("LIST");
    expect(doWhileNode.data.config.items).toBe("${workflow.input.items}");
    expect(doWhileNode.data.config.keepLastN).toBe(5);

    // Inner nodes have parentId pointing to doWhileNode, and are NOT connected from doWhileNode
    expect(processNode.parentId).toBe(doWhileNode.id);
    expect(logNode.parentId).toBe(doWhileNode.id);
    expect(
      topology.edges.some((e: any) => e.source === doWhileNode.id && e.target === processNode.id)
    ).toBe(false);
    expect(
      topology.edges.some((e: any) => e.source === processNode.id && e.target === logNode.id)
    ).toBe(true);

    // Only next edge goes out from doWhileNode to finishNode
    expect(
      topology.edges.some(
        (e: any) => e.source === doWhileNode.id && e.sourceHandle === "next" && e.target === finishNode.id
      )
    ).toBe(true);
  });
});
