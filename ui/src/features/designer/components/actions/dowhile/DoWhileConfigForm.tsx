import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Repeat } from "lucide-react";
import { DoWhileNodeConfig } from "@/features/designer/components/node-panel/definitions/dowhile/DoWhileNodeConfig";
import type {
  DoWhileActionConfig,
  DoWhileNodeData,
} from "@/features/designer/components/actions/dowhile/model/doWhileDto";

export interface DoWhileConfigFormProps {
  data?: DoWhileNodeData | null;
  onChange?: (patch: Partial<DoWhileNodeData>) => void;
  validationErrors?: Record<string, string>;
}

export function DoWhileConfigForm({
  data,
  onChange,
}: DoWhileConfigFormProps) {
  const cfg = data?.config ?? {};

  const handleConfigChange = (patch: Partial<DoWhileActionConfig>) => {
    if (!onChange) return;
    const nextPatch: Partial<DoWhileNodeData> = {
      config: {
        ...cfg,
        ...patch,
      },
    };
    if (patch.nodeName !== undefined) {
      nextPatch.name = String(patch.nodeName);
    }
    onChange(nextPatch);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box
        sx={{
          p: 2,
          borderRadius: 2,
          border: "1px solid var(--color-border-default)",
          background: "var(--color-surface-soft, #EEF1F4)",
          display: "flex",
          flexDirection: "column",
          gap: 1,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Repeat size={18} color="#ea580c" />
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#c2410c" }}>
            Native Conductor Sequential Loop
          </Typography>
          <Chip
            size="small"
            label="DO_WHILE"
            sx={{
              height: 20,
              fontSize: "0.72rem",
              fontWeight: 600,
              bgcolor: "rgba(234, 88, 12, 0.15)",
              color: "#c2410c",
            }}
          />
        </Stack>
        <Typography variant="body2" sx={{ color: "text.secondary", fontSize: "0.84rem", lineHeight: 1.5 }}>
          Executes the connected <strong>Loop Body</strong> tasks sequentially on each iteration while the condition
          evaluates to <code>true</code> (or for each item in List Iteration mode).
        </Typography>
      </Box>

      <DoWhileNodeConfig
        node={{ id: "do-while-modal", type: "DO_WHILE", position: { x: 0, y: 0 }, data: data ?? {} } as any}
        value={cfg}
        onChange={handleConfigChange}
      />
    </Box>
  );
}
