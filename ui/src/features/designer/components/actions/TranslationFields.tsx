import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import InputAdornment from "@mui/material/InputAdornment";
import CircularProgress from "@mui/material/CircularProgress";
import Autocomplete from "@mui/material/Autocomplete";
import { RefreshCcw, Braces as BracesIcon, Plus } from "lucide-react";
import { WeaverTextField } from "@/components/common/fields";
import { translationApi } from "@/features/translations";
import type { WorkflowTranslationsMap } from "@/features/translations";

export const DEFAULT_LANGUAGE_EXPRESSION = "${workflow.input._language}";

export interface TranslationFieldsProps {
  messageCode: string;
  languageCode: string;
  onMessageCodeChange: (value: string) => void;
  onLanguageCodeChange: (value: string) => void;
  required?: boolean;
  defaultLanguageFallback?: string;
  messageCodeError?: string;
  messageCodeHelperText?: string;
  languageHelperText?: string;
  parameterOptions?: Array<string | { value?: string; label?: string; id?: string }>;
  workflowName?: string;
  workflowVersion?: number | string;
  onOpenTranslationsModal?: () => void;
  menuId?: string;
}

/**
 * Shared Message Code picker + Language Code expression selector for translation-aware
 * action nodes (Respond, Terminate).
 */
export function TranslationFields({
  messageCode,
  languageCode,
  onMessageCodeChange,
  onLanguageCodeChange,
  required = false,
  defaultLanguageFallback = "",
  messageCodeError,
  messageCodeHelperText,
  languageHelperText,
  parameterOptions = [],
  workflowName = "",
  workflowVersion = 1,
  onOpenTranslationsModal,
  menuId = "translation-message-code-menu",
}: TranslationFieldsProps) {
  const currentWorkflowName = workflowName || "";
  const currentWorkflowVersion = workflowVersion || 1;

  const [translationsMap, setTranslationsMap] = useState<WorkflowTranslationsMap>({});
  const [loadingTranslations, setLoadingTranslations] = useState(false);
  const [translationsError, setTranslationsError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const messageCodeFieldAnchorRef = useRef<HTMLDivElement>(null);

  const fetchTranslations = useCallback(async () => {
    if (!currentWorkflowName) return;
    setLoadingTranslations(true);
    setTranslationsError("");
    try {
      const map = await translationApi.fetchWorkflowTranslationsMap(
        currentWorkflowName,
        currentWorkflowVersion
      );
      setTranslationsMap(map || {});
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error ? err.message : "Failed to load translations.";
      setTranslationsError(errorMsg);
      setTranslationsMap({});
    } finally {
      setLoadingTranslations(false);
    }
  }, [currentWorkflowName, currentWorkflowVersion]);

  useEffect(() => {
    void fetchTranslations();
  }, [fetchTranslations]);

  const handleReloadTranslations = (e?: React.MouseEvent) => {
    e?.stopPropagation?.();
    void fetchTranslations();
  };

  const openMenu = (e?: React.MouseEvent) => {
    e?.stopPropagation?.();
    setMenuOpen(true);
    void fetchTranslations();
  };

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const handleMessageCodeSelect = (code: string) => {
    onMessageCodeChange(code);
    closeMenu();
  };

  const messageCodes = useMemo(() => Object.keys(translationsMap), [translationsMap]);

  const languageOptions = useMemo<string[]>(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    const add = (val: string) => {
      const trimmed = String(val ?? "").trim();
      if (!trimmed || seen.has(trimmed)) return;
      seen.add(trimmed);
      result.push(trimmed);
    };

    add(DEFAULT_LANGUAGE_EXPRESSION);

    if (Array.isArray(parameterOptions)) {
      parameterOptions.forEach((opt) => {
        const raw = typeof opt === "string" ? opt : opt?.value || opt?.label || "";
        if (raw) {
          const str = String(raw).trim();
          const formatted = str.startsWith("${") && str.endsWith("}") ? str : `\${${str}}`;
          add(formatted);
        }
      });
    }

    return result;
  }, [parameterOptions]);

  const resolvedHelperText =
    messageCodeHelperText ??
    (!messageCodes.length && !loadingTranslations ? "No message codes available." : "");

  return (
    <>
      <Box ref={messageCodeFieldAnchorRef}>
        <WeaverTextField
          label={required ? "Message Code *" : "Message Code"}
          value={messageCode}
          onChange={onMessageCodeChange}
          placeholder={required ? "" : "Optional, e.g. ORDER_CONFIRMED"}
          errorMessage={messageCodeError}
          helperText={resolvedHelperText}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <Stack direction="row" spacing={0.5}>
                  <Tooltip title="Reload message codes">
                    <span>
                      <IconButton
                        size="small"
                        aria-label="Reload message codes"
                        onClick={handleReloadTranslations}
                        disabled={loadingTranslations}
                        sx={{ color: "var(--color-fg-muted)" }}
                      >
                        {loadingTranslations ? (
                          <CircularProgress size={14} />
                        ) : (
                          <RefreshCcw size={14} />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="Pick from defined message codes">
                    <IconButton
                      size="small"
                      aria-label="Pick from defined message codes"
                      onClick={openMenu}
                      sx={{ color: "var(--color-fg-default)" }}
                    >
                      <BracesIcon size={16} />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </InputAdornment>
            ),
          }}
        />
        {translationsError && (
          <Typography variant="caption" color="error" sx={{ mt: 0.5, display: "block" }}>
            {translationsError}
          </Typography>
        )}
      </Box>

      <Box>
        <Autocomplete
          freeSolo
          options={languageOptions}
          value={
            languageCode && languageCode !== "default"
              ? languageCode
              : defaultLanguageFallback
          }
          onChange={(_, newValue) => {
            const resolved = typeof newValue === "string" ? newValue.trim() : "";
            onLanguageCodeChange(resolved || defaultLanguageFallback);
          }}
          onInputChange={(_, newInputValue, reason) => {
            if (reason === "input" || reason === "clear") {
              onLanguageCodeChange(newInputValue?.trim() || defaultLanguageFallback);
            }
          }}
          renderOption={(props, option) => (
            <li {...props} key={option}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    fontFamily: "monospace",
                  }}
                >
                  {option}
                </Typography>
                {option === DEFAULT_LANGUAGE_EXPRESSION && (
                  <Typography
                    variant="caption"
                    sx={{
                      color: "var(--color-accent-fg)",
                      ml: 1,
                      fontSize: "11px",
                      fontWeight: 600,
                    }}
                  >
                    default
                  </Typography>
                )}
              </Box>
            </li>
          )}
          renderInput={(params) => (
            <WeaverTextField
              {...params}
              label="Language Code"
              placeholder={DEFAULT_LANGUAGE_EXPRESSION}
              helperText={languageHelperText}
            />
          )}
        />
      </Box>

      <Menu
        id={menuId}
        anchorEl={messageCodeFieldAnchorRef.current}
        open={menuOpen}
        onClose={closeMenu}
        PaperProps={{
          sx: {
            width: messageCodeFieldAnchorRef.current
              ? messageCodeFieldAnchorRef.current.offsetWidth
              : undefined,
            maxHeight: 320,
          },
        }}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
      >
        {loadingTranslations && (
          <MenuItem disabled>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent="center">
              <CircularProgress size={16} />
              <span>Loading message codes...</span>
            </Stack>
          </MenuItem>
        )}
        {!loadingTranslations && translationsError && (
          <MenuItem disabled>Failed to load message codes.</MenuItem>
        )}
        {!loadingTranslations && !translationsError && messageCodes.length === 0 && (
          <MenuItem disabled>No message codes available</MenuItem>
        )}
        {messageCodes.map((code) => (
          <MenuItem
            key={code}
            selected={code === messageCode}
            onClick={() => handleMessageCodeSelect(code)}
          >
            {code}
          </MenuItem>
        ))}
        {onOpenTranslationsModal
          ? [
              <Divider key="translations-divider" />,
              <MenuItem
                key="manage-translations"
                onClick={() => {
                  closeMenu();
                  onOpenTranslationsModal();
                }}
                sx={{
                  color: "var(--color-accent-fg)",
                  fontSize: "0.85rem",
                  fontWeight: 500,
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <Plus size={14} />
                  <span>Manage translations...</span>
                </Stack>
              </MenuItem>,
            ]
          : null}
      </Menu>
    </>
  );
}
