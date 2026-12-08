import { memo, type MouseEvent } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import Tooltip from "@mui/material/Tooltip";
import { ChevronDown, ChevronRight, Plus, Repeat } from "lucide-react";
import { useDesignerStore } from "@/features/designer/store/useDesignerStore";
import { resolveDoWhileMode } from "./model/doWhileDto";
import "./DoWhileNode.css";

function DoWhileNodeBase({ id, data, selected }: NodeProps) {
  const layoutDirection = useDesignerStore((state) => state.layoutDirection);
  const nodes = useDesignerStore((state) => state.nodes);
  const pendingConnectionSource = useDesignerStore((state) => state.pendingConnectionSource);
  const setPendingConnectionSource = useDesignerStore((state) => state.setPendingConnectionSource);
  const setActionsPanelOpen = useDesignerStore((state) => state.setActionsPanelOpen);
  const setSelectedId = useDesignerStore((state) => state.setSelectedId);
  const setSelectedNodeIds = useDesignerStore((state) => state.setSelectedNodeIds);
  const setNodePanelCollapsed = useDesignerStore((state) => state.setNodePanelCollapsed);
  const toggleDoWhileCollapsed = useDesignerStore((state) => state.toggleDoWhileCollapsed);

  const isLR = layoutDirection === "LR";
  const cfg = (data as any)?.config ?? {};
  const collapsed = Boolean((data as any)?.collapsed);
  const mode = resolveDoWhileMode(cfg);
  const taskReferenceName = String(
    cfg.taskReferenceName ?? cfg.referenceName ?? cfg.reference ?? cfg.name ?? "do_while"
  ).trim();

  const childCount = nodes.filter((n) => n.parentId === id).length;

  const detailExpression =
    mode === "LIST"
      ? `Items: ${String(cfg.items || "${workflow.input.items}").trim()}`
      : `Condition: ${String(cfg.loopCondition || "(none)").trim()}`;

  const loopPending = pendingConnectionSource === `${id}::loopBody`;
  const nextPending = pendingConnectionSource === `${id}::next`;

  const handleToggleCollapse = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    toggleDoWhileCollapsed(id);
  };

  const handleAddLoopStep = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const key = `${id}::loopBody`;
    if (pendingConnectionSource === key) {
      setPendingConnectionSource?.(null);
    } else {
      setPendingConnectionSource?.(key);
      setActionsPanelOpen?.(true);
    }
  };

  const handleNextClick = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const key = `${id}::next`;
    if (pendingConnectionSource === key) {
      setPendingConnectionSource?.(null);
    } else {
      setPendingConnectionSource?.(key);
      setActionsPanelOpen?.(true);
    }
  };

  const handleDoubleClick = (e: MouseEvent) => {
    e.stopPropagation();
    setSelectedId(id);
    setSelectedNodeIds([id]);
    setNodePanelCollapsed?.(false);
  };

  return (
    <div
      className={`dowhile-container ${collapsed ? "dowhile-container--collapsed" : ""} ${
        selected ? "dowhile-container--selected" : ""
      }`.trim()}
      onDoubleClick={handleDoubleClick}
    >
      <Handle
        type="target"
        id="target"
        position={isLR ? Position.Left : Position.Top}
        style={{ opacity: 0, pointerEvents: "auto" }}
      />

      <div
        className={`dowhile-container-header ${
          collapsed ? "dowhile-container-header--collapsed" : ""
        }`.trim()}
      >
        <div className="dowhile-container-header-left">
          <Tooltip
            title={collapsed ? "Expand loop body" : "Collapse loop body"}
            arrow
            enterDelay={300}
            enterNextDelay={300}
            disableInteractive
          >
            <button
              type="button"
              className="dowhile-collapse-btn"
              onClick={handleToggleCollapse}
              aria-label={collapsed ? "Expand loop body" : "Collapse loop body"}
              aria-expanded={!collapsed}
            >
              {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          </Tooltip>

          <div className="dowhile-container-icon">
            <Repeat size={15} />
          </div>
          <Tooltip
            title={detailExpression}
            arrow
            placement="top"
            enterDelay={300}
            enterNextDelay={300}
            disableInteractive
          >
            <div className="dowhile-container-title-group">
              <div className="dowhile-container-title-row">
                <span className="dowhile-container-title">Do While</span>
                {collapsed && childCount > 0 ? (
                  <span className="dowhile-step-count">
                    {childCount} {childCount === 1 ? "step" : "steps"}
                  </span>
                ) : null}
              </div>
              <span className="dowhile-container-ref" title={taskReferenceName}>
                {taskReferenceName}
              </span>
            </div>
          </Tooltip>
        </div>

        <Tooltip
          title={loopPending ? "Click to cancel adding loop step" : "Add task inside loop body"}
          arrow
          enterDelay={300}
          enterNextDelay={300}
          disableInteractive
        >
          <button
            type="button"
            className={`dowhile-add-step-btn ${loopPending ? "dowhile-add-step-btn--active" : ""}`}
            onClick={handleAddLoopStep}
            aria-label={loopPending ? "Cancel adding loop step" : "Add step to loop body"}
          >
            <Plus size={12} strokeWidth={2.5} />
            <span>{loopPending ? "Cancel" : "Add Step"}</span>
          </button>
        </Tooltip>
      </div>

      {!collapsed ? (
        <div className="dowhile-container-body">
          {childCount === 0 ? (
            <div className="dowhile-empty-body">
              <span>Loop Body</span>
              <span className="dowhile-empty-sub">
                Click <strong>+ Add Step</strong> to add tasks inside the loop
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <Tooltip
        title={nextPending ? "Click to cancel connection" : "Add next node after Do While"}
        arrow
        placement={isLR ? "right" : "bottom"}
        enterDelay={300}
        enterNextDelay={300}
        disableInteractive
      >
        <Handle
          type="source"
          position={isLR ? Position.Right : Position.Bottom}
          id="next"
          className={`dowhile-handle-plus dowhile-handle-plus--next ${
            nextPending ? "dowhile-handle-plus--active" : ""
          }`}
          onClick={handleNextClick}
          aria-label="Add next node after Do While"
          style={{
            position: "absolute",
            zIndex: 10,
            bottom: isLR ? "auto" : -9,
            top: isLR ? "50%" : "auto",
            left: isLR ? "auto" : "50%",
            right: isLR ? -9 : "auto",
            transform: isLR ? "translateY(-50%)" : "translateX(-50%)",
          }}
        >
          <Plus size={11} strokeWidth={2.8} style={{ pointerEvents: "none" }} />
        </Handle>
      </Tooltip>
    </div>
  );
}

export const DoWhileNode = memo(DoWhileNodeBase);
export default DoWhileNode;
