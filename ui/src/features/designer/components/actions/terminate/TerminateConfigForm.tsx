import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { WeaverSelectField, WeaverTextField } from "@/components/common/fields";
import { WeaverCodeEditor, toWeaverSuggestions } from "@/components/common/editors";
import { TranslationFields } from "@/features/designer/components/actions/TranslationFields";
import {
  TERMINATION_STATUSES,
} from "@/features/designer/components/actions/terminate/model/terminateDto";
import type { TerminateActionConfig, TerminateNodeData } from "@/features/designer/components/actions/terminate/model/terminateDto";

export interface TerminateConfigFormProps {
  data?: TerminateNodeData | null;
  onChange?: (patch: Partial<TerminateNodeData>) => void;
  validationErrors?: Record<string, string>;
  parameterOptions?: Array<string | { value?: string; label?: string; id?: string }>;
  workflowName?: string;
  workflowVersion?: number | string;
  onOpenTranslationsModal?: () => void;
}

type InputChangeValue = string | number | { target: { value?: string | number } };

const hasInputTarget = (value: InputChangeValue): value is { target: { value?: string | number } } =>
  typeof value === "object" && value !== null && "target" in value;

const formatJsonDraft = (value: unknown): string => {
  if (typeof value === "string") return value;
  return JSON.stringify(value ?? {}, null, 2);
};

export function TerminateConfigForm({
  data,
  onChange,
  validationErrors = {},
  parameterOptions = [],
  workflowName = "",
  workflowVersion = 1,
  onOpenTranslationsModal,
}: TerminateConfigFormProps) {
  const cfg = data?.config ?? {
    status: "COMPLETED",
    reason: "Workflow terminated",
    output: {},
  };

  const [outputText, setOutputText] = useState(() => formatJsonDraft(cfg.output));
  const [variablesText, setVariablesText] = useState(() => formatJsonDraft(cfg.variables));

  useEffect(() => {
    const formatted = formatJsonDraft(cfg.output);
    setOutputText((prev) => (prev === formatted ? prev : formatted));
  }, [cfg.output]);

  useEffect(() => {
    const formatted = formatJsonDraft(cfg.variables);
    setVariablesText((prev) => (prev === formatted ? prev : formatted));
  }, [cfg.variables]);

  const completionOptions = useMemo(() => {
    if (!Array.isArray(parameterOptions)) return [];
    const seen = new Set<string>();
    return parameterOptions.reduce<string[]>((acc, option) => {
      const raw =
        typeof option === "string"
          ? option
          : typeof option?.value === "string"
            ? option.value
            : "";
      const normalized = String(raw ?? "").trim();
      if (!normalized || seen.has(normalized)) return acc;
      seen.add(normalized);
      acc.push(normalized);
      return acc;
    }, []);
  }, [parameterOptions]);

  const updateConfig = (patch: TerminateActionConfig) => {
    if (!onChange) return;
    onChange({
      config: {
        ...cfg,
        ...patch,
      },
    });
  };

  const updateConfigField = (key: keyof TerminateActionConfig) => (valueOrEvent: InputChangeValue) => {
    const value = hasInputTarget(valueOrEvent) ? valueOrEvent.target.value : valueOrEvent;
    updateConfig({ [key]: value });
  };

  const showReason = cfg.status === "FAILED" || cfg.status === "TERMINATED";
  const hasMessageCode = Boolean(String(cfg.messageCode ?? "").trim());
  const hasVariables =
    typeof cfg.variables === "string"
      ? cfg.variables.trim().length > 0 && cfg.variables.trim() !== "{}"
      : Boolean(
          cfg.variables &&
            typeof cfg.variables === "object" &&
            !Array.isArray(cfg.variables) &&
            Object.keys(cfg.variables).length > 0
        );

  return (
    <Box className="database-config-grid">
      <Box>
        <WeaverSelectField
          label="Status"
          value={cfg.status ?? "COMPLETED"}
          onChange={(value) => updateConfigField("status")(value as string)}
          options={TERMINATION_STATUSES.map((status) => ({ label: status, value: status }))}
        />
      </Box>
      <Box>
        <WeaverTextField
          className=""
          label="Reference Name"
          value={cfg?.name ?? ""}
          placeholder="terminate_action"
          onChange={updateConfigField("name")}
          disabled={false}
          errorMessage={validationErrors.referenceName || undefined}
        />
      </Box>

      {showReason ? (
        <Box sx={{ gridColumn: { xs: "1", md: "1 / span 2" } }}>
          <WeaverTextField
            className=""
            label="Reason"
            value={cfg?.reason ?? ""}
            placeholder={hasMessageCode ? "Leave blank to use translated message" : "Workflow termination"}
            onChange={updateConfigField("reason")}
            disabled={false}
            helperText={
              hasMessageCode
                ? "Optional when Message Code is set; translated message is used if blank."
                : ""
            }
          />
        </Box>
      ) : null}

      <TranslationFields
        messageCode={cfg.messageCode ?? ""}
        languageCode={cfg.languageCode ?? ""}
        onMessageCodeChange={(value) => {
          const patch: TerminateActionConfig = { messageCode: value };
          if (value.trim() && cfg.reason === "Workflow terminated") {
            patch.reason = "";
          }
          updateConfig(patch);
        }}
        onLanguageCodeChange={(value) => updateConfig({ languageCode: value })}
        messageCodeHelperText={
          hasMessageCode
            ? "Adds responseCode, languageCode, and message to workflow output."
            : "Optional — pick or enter a translation code for localized output."
        }
        languageHelperText="Optional; falls back to workflow _language, then defaultLanguage."
        parameterOptions={parameterOptions}
        workflowName={workflowName}
        workflowVersion={workflowVersion}
        onOpenTranslationsModal={onOpenTranslationsModal}
        menuId="terminate-message-code-menu"
      />

      {hasMessageCode || hasVariables ? (
        <Box sx={{ gridColumn: { xs: "1", md: "1 / span 2" } }}>
          <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
            Translation Variables (JSON)
          </Typography>
          <WeaverCodeEditor
            className="terminate-variables-json-editor"
            language="json"
            value={variablesText}
            suggestions={toWeaverSuggestions(completionOptions)}
            height="140px"
            onChange={(nextValue) => {
              const safeValue = nextValue ?? "";
              setVariablesText(safeValue);
              try {
                const parsed = JSON.parse(safeValue);
                updateConfig({ variables: parsed });
              } catch {
                updateConfig({ variables: safeValue });
              }
            }}
            options={{ lineNumbers: "on" }}
          />
        </Box>
      ) : null}

      <Box sx={{ gridColumn: { xs: "1", md: "1 / span 2" } }}>
        <Typography variant="subtitle2">Output (JSON)</Typography>
        <WeaverCodeEditor
          className="terminate-output-json-editor"
          language="json"
          value={outputText}
          suggestions={toWeaverSuggestions(completionOptions)}
          height="240px"
          onChange={(nextValue) => {
            const safeValue = nextValue ?? "";
            setOutputText(safeValue);
            try {
              const parsed = JSON.parse(safeValue);
              updateConfig({ output: parsed });
            } catch {
              updateConfig({ output: safeValue });
            }
          }}
          options={{ lineNumbers: "on" }}
        />
      </Box>
    </Box>
  );
}
