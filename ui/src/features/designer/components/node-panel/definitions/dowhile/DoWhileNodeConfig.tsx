import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import type { WeaverNodeConfigProps } from "../../nodeDefinition.types";
import {
  WeaverSelectField,
  WeaverTextField,
  WeaverNumberField,
} from "@/components/common/fields";
import { WeaverCodeEditor } from "@/components/common/editors";
import { NodeConfigSection } from "../../common/NodeConfigSection";
import { NodeIdentityFields } from "../../common/NodeIdentityFields";
import {
  resolveDoWhileMode,
  type DoWhileMode,
} from "@/features/designer/components/actions/dowhile/model/doWhileDto";

const LOOP_MODE_OPTIONS = [
  { value: "CONDITION", label: "Condition-based (while true)" },
  { value: "LIST", label: "List Iteration (for each item)" },
];

const EVALUATOR_OPTIONS = [
  { value: "javascript", label: "JavaScript" },
  { value: "graaljs", label: "GraalJS" },
];

export const DoWhileNodeConfig: React.FC<WeaverNodeConfigProps> = ({
  node,
  value,
  onChange,
  readOnly = false,
  disabled = false,
}) => {
  const cfg = value || {};
  const loopMode: DoWhileMode = resolveDoWhileMode(cfg);
  const refName =
    String(cfg.taskReferenceName || cfg.referenceName || cfg.reference || cfg.name || "do_while").trim() ||
    "do_while";

  const handleFieldChange = (field: string, val: any) => {
    onChange({ [field]: val });
  };

  const handleModeChange = (nextMode: string | string[]) => {
    const resolved = Array.isArray(nextMode) ? nextMode[0] : nextMode;
    const mode: DoWhileMode = resolved === "LIST" ? "LIST" : "CONDITION";
    if (mode === "LIST") {
      onChange({
        loopMode: "LIST",
        items: String(cfg.items || "").trim() || "${workflow.input.items}",
        loopCondition: "",
      });
    } else {
      onChange({
        loopMode: "CONDITION",
        loopCondition:
          String(cfg.loopCondition || "").trim() ||
          `if ($.${refName}['iteration'] < 3) { true; } else { false; }`,
      });
    }
  };

  const formatInputParameters = (val: any): string => {
    if (typeof val === "string") return val;
    try {
      return JSON.stringify(val || {}, null, 2);
    } catch {
      return "{}";
    }
  };

  const handleInputParametersChange = (text: string) => {
    try {
      const parsed = JSON.parse(text || "{}");
      onChange({ inputParameters: parsed });
    } catch {
      onChange({ inputParameters: text });
    }
  };

  const keepLastNVal: number | null =
    cfg.keepLastN !== undefined &&
    cfg.keepLastN !== null &&
    String(cfg.keepLastN).trim() !== "" &&
    !Number.isNaN(Number(cfg.keepLastN))
      ? Number(cfg.keepLastN)
      : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <NodeConfigSection title="General" defaultExpanded={true}>
        <NodeIdentityFields
          node={node}
          value={cfg}
          onChange={onChange}
          defaultNodeName="Do While"
          readOnly={readOnly}
          disabled={disabled}
        />

        <WeaverSelectField
          label="Loop Mode"
          value={loopMode}
          options={LOOP_MODE_OPTIONS}
          onChange={handleModeChange}
          readOnly={readOnly}
          disabled={disabled}
          helperText="Choose condition-based repetition or sequential iteration over a list"
        />

        {loopMode === "CONDITION" ? (
          <WeaverSelectField
            label="Evaluator Type"
            value={cfg.evaluatorType || "javascript"}
            options={EVALUATOR_OPTIONS}
            onChange={(v) => handleFieldChange("evaluatorType", v)}
            readOnly={readOnly}
            disabled={disabled}
          />
        ) : null}
      </NodeConfigSection>

      {loopMode === "LIST" ? (
        <NodeConfigSection title="List Iteration" defaultExpanded={true}>
          <WeaverTextField
            label="Items Expression"
            value={cfg.items || ""}
            onChange={(v) => handleFieldChange("items", v)}
            readOnly={readOnly}
            disabled={disabled}
            placeholder="${workflow.input.items}"
            helperText="Array or collection expression to iterate sequentially"
          />

          <Alert severity="info" sx={{ fontSize: "0.78rem", py: 0.5 }}>
            Inside the loop body, reference the current item and 0-based index via{" "}
            <code>{`\${${refName}.output.loopItem}`}</code> and{" "}
            <code>{`\${${refName}.output.loopIndex}`}</code>.
          </Alert>
        </NodeConfigSection>
      ) : (
        <NodeConfigSection title="Loop Condition" defaultExpanded={true}>
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 0.75 }}>
            JavaScript expression evaluated after each iteration. Return <code>true</code> to continue or{" "}
            <code>false</code> to exit. Current iteration count is <code>{`$.${refName}['iteration']`}</code>.
          </Typography>
          <div style={{ height: 180 }}>
            <WeaverCodeEditor
              language="javascript"
              value={cfg.loopCondition || ""}
              onChange={(v) => handleFieldChange("loopCondition", v)}
              readOnly={readOnly}
              height="100%"
              options={{
                minimap: { enabled: false },
                fontSize: 12,
                wordWrap: "on",
              }}
            />
          </div>
        </NodeConfigSection>
      )}

      <NodeConfigSection title="Retention & Input Parameters" defaultExpanded={false}>
        <WeaverNumberField
          label="Keep Last N Iterations"
          value={keepLastNVal}
          onChange={(v) => handleFieldChange("keepLastN", v === null || v === undefined ? "" : v)}
          min={1}
          step={1}
          readOnly={readOnly}
          disabled={disabled}
          helperText="Optional: prune older iterations from persistence, keeping only the last N"
        />

        <Box sx={{ mt: 1 }}>
          <Typography variant="caption" sx={{ fontWeight: 600, color: "text.secondary", display: "block", mb: 0.5 }}>
            Input Parameters (JSON)
          </Typography>
          <div style={{ height: 180 }}>
            <WeaverCodeEditor
              language="json"
              value={formatInputParameters(cfg.inputParameters || {})}
              onChange={handleInputParametersChange}
              readOnly={readOnly}
              height="100%"
              options={{ minimap: { enabled: false }, fontSize: 12 }}
            />
          </div>
        </Box>
      </NodeConfigSection>
    </div>
  );
};
