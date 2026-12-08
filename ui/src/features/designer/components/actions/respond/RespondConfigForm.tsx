import { useEffect } from "react";
import Box from "@mui/material/Box";
import { WeaverTextField } from "@/components/common/fields";
import {
  DEFAULT_LANGUAGE_EXPRESSION,
  TranslationFields,
} from "@/features/designer/components/actions/TranslationFields";
import type {
  RespondNodeData,
  RespondActionConfig,
} from "@/features/designer/components/actions/respond/model/respondDto";

export interface RespondConfigFormProps {
  data?: RespondNodeData | null;
  onChange?: (patch: Partial<RespondNodeData>) => void;
  validationErrors?: Record<string, string>;
  parameterOptions?: Array<string | { value?: string; label?: string; id?: string }>;
  workflowName?: string;
  workflowVersion?: number | string;
  onOpenTranslationsModal?: () => void;
}

export function RespondConfigForm({
  data,
  onChange,
  validationErrors = {},
  parameterOptions = [],
  workflowName = "",
  workflowVersion = 1,
  onOpenTranslationsModal,
}: RespondConfigFormProps) {
  const cfg = data?.config ?? {};
  const actionName = data?.name || "Respond";

  const updateConfig = (patch: Partial<RespondActionConfig>) => {
    if (!onChange) return;
    onChange({
      config: {
        ...cfg,
        ...patch,
      },
    });
  };

  useEffect(() => {
    if (!cfg.languageCode || cfg.languageCode === "default") {
      updateConfig({ languageCode: DEFAULT_LANGUAGE_EXPRESSION });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Box>
      <Box className="database-config-grid">
        <Box>
          <WeaverTextField
            label="Node Name *"
            value={actionName}
            onChange={(value) => onChange?.({ name: value })}
            disabled={false}
            helperText=""
            placeholder="Respond"
          />
        </Box>
        <Box>
          <WeaverTextField
            label="Reference Name"
            value={cfg.referenceName || cfg.name || ""}
            onChange={(value) =>
              updateConfig({
                name: value,
                referenceName: value,
                taskReferenceName: value,
              })
            }
            disabled={false}
            errorMessage={validationErrors.referenceName || undefined}
            placeholder="respond_xxxxxxxx"
          />
        </Box>
        <TranslationFields
          required
          messageCode={cfg.messageCode || ""}
          languageCode={cfg.languageCode || ""}
          defaultLanguageFallback={DEFAULT_LANGUAGE_EXPRESSION}
          onMessageCodeChange={(value) => updateConfig({ messageCode: value })}
          onLanguageCodeChange={(value) => updateConfig({ languageCode: value })}
          messageCodeError={validationErrors.messageCode || undefined}
          parameterOptions={parameterOptions}
          workflowName={workflowName}
          workflowVersion={workflowVersion}
          onOpenTranslationsModal={onOpenTranslationsModal}
          menuId="respond-message-code-menu"
        />
      </Box>
    </Box>
  );
}
