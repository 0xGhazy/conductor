import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Modal from "@mui/material/Modal";
import Fade from "@mui/material/Fade";
import Backdrop from "@mui/material/Backdrop";
import Tooltip from "@mui/material/Tooltip";
import Autocomplete from "@mui/material/Autocomplete";
import Chip from "@mui/material/Chip";
import Checkbox from "@mui/material/Checkbox";
import MuiTextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import MenuItem from "@mui/material/MenuItem";
import {
  Search,
  Plus,
  RefreshCw,
  Trash2,
  Copy,
  Check,
  Languages,
  X,
  Layers,
} from "lucide-react";
import { WeaverTextField } from "@/components/common/fields";
import { WeaverButton } from "@/components/common/buttons";
import { WeaverConfirmDialog } from "@/components/common/dialogs";
import { useWeaverNotification } from "@/components/common/notifications";
import { translationApi } from "@/features/translations/services/translationApi";
import type {
  WorkflowTranslation,
  WorkflowTranslationPayload,
} from "@/features/translations/types/translationTypes";
import { QueryClientContext } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { translationKeys } from "@/features/translations/hooks/queryKeys";
import { isStartNode, useDesignerStore } from "@/features/designer";
import { supportedLanguagesApi } from "@/features/settings";
import type { SupportedLanguage } from "@/features/settings";
import styles from "./WorkflowTranslationsModal.module.css";

export interface WorkflowTranslationsModalProps {
  open: boolean;
  onClose: () => void;
  workflowName: string;
  workflowVersion: number | string;
}

interface FormSnapshot {
  selectedId: string | null;
  messageCode: string;
  translations: Record<string, string>;
}

function normalizeTranslationsMap(
  translations: Record<string, string>,
  languages: string[]
): Record<string, string> {
  const normalized: Record<string, string> = {};
  const keys = new Set([...languages, ...Object.keys(translations)]);
  Array.from(keys)
    .filter((k) => k && k.toLowerCase() !== "default")
    .sort()
    .forEach((key) => {
      normalized[key] = translations[key] ?? "";
    });
  return normalized;
}

export function WorkflowTranslationsModal({
  open,
  onClose,
  workflowName,
  workflowVersion,
}: WorkflowTranslationsModalProps) {
  const { success: showSuccess, error: showError } = useWeaverNotification();
  // Read the client via context (not useQueryClient) so the modal still renders
  // without a QueryClientProvider (e.g. isolated designer tests).
  const queryClient = useContext(QueryClientContext);
  const invalidateTranslationLists = () => {
    void queryClient?.invalidateQueries({ queryKey: translationKeys.all });
  };

  const [translations, setTranslations] = useState<WorkflowTranslation[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Selection & form state (null selectedId = Add New mode)
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messageCode, setMessageCode] = useState("");
  const [formTranslations, setFormTranslations] = useState<Record<string, string>>({});
  const [snapshot, setSnapshot] = useState<FormSnapshot>({
    selectedId: null,
    messageCode: "",
    translations: {},
  });
  const [saving, setSaving] = useState(false);
  const [copiedExpression, setCopiedExpression] = useState(false);
  const [codeError, setCodeError] = useState<string | undefined>(undefined);
  const [defaultTextError, setDefaultTextError] = useState<string | undefined>(undefined);

  // Confirmation dialogs (delete & discard unsaved changes)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; code: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingDiscardAction, setPendingDiscardAction] = useState<{
    action: () => void;
  } | null>(null);

  const copyTimerRef = useRef<number | null>(null);

  // Select only the slices this modal needs (not the whole store / nodes array),
  // so node drags and unrelated designer updates don't re-render the modal.
  const {
    workflowSupportedLanguages,
    setWorkflowSupportedLanguages,
    workflowLanguage,
    setWorkflowLanguage,
    setNodes,
  } = useDesignerStore(
    useShallow((state) => ({
      workflowSupportedLanguages: state.workflowSupportedLanguages,
      setWorkflowSupportedLanguages: state.setWorkflowSupportedLanguages,
      workflowLanguage: state.workflowLanguage,
      setWorkflowLanguage: state.setWorkflowLanguage,
      setNodes: state.setNodes,
    }))
  );

  const [availableLanguages, setAvailableLanguages] = useState<SupportedLanguage[]>([]);
  const [loadingLanguages, setLoadingLanguages] = useState(false);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const fetchLangs = async () => {
      try {
        setLoadingLanguages(true);
        const data = await supportedLanguagesApi.list();
        if (active && Array.isArray(data) && data.length > 0) {
          setAvailableLanguages(data);
        }
      } catch (err) {
        console.warn("Could not load supported languages in WorkflowTranslationsModal:", err);
      } finally {
        if (active) setLoadingLanguages(false);
      }
    };
    void fetchLangs();
    return () => {
      active = false;
    };
  }, [open]);

  const languageOptions = useMemo(() => {
    const list = new Set<string>();
    availableLanguages.forEach((l) => {
      if (l.code) list.add(l.code.toLowerCase());
    });
    (workflowSupportedLanguages || []).forEach((c) => {
      if (c) list.add(String(c).toLowerCase());
    });
    if (list.size === 0) {
      list.add("en");
      list.add("ar");
    }
    return Array.from(list);
  }, [availableLanguages, workflowSupportedLanguages]);

  const effectiveDefaultLanguage = useMemo(() => {
    const current = (workflowLanguage || "").trim().toLowerCase();
    const supported = (workflowSupportedLanguages || []).map((l) =>
      String(l).trim().toLowerCase()
    );
    if (supported.length > 0) {
      if (current && supported.includes(current)) {
        return current;
      }
      return supported[0];
    }
    return current || "en";
  }, [workflowLanguage, workflowSupportedLanguages]);

  // Ensure default language is selected and synced to the Start node when supported languages exist
  useEffect(() => {
    if (!open) return;
    const supported = (workflowSupportedLanguages || []).map((l) =>
      String(l).trim().toLowerCase()
    );
    if (supported.length > 0) {
      const current = (workflowLanguage || "").trim().toLowerCase();
      if (!current || !supported.includes(current)) {
        const autoDefault = supported[0];
        setWorkflowLanguage(autoDefault);
        setNodes((nds) =>
          nds.map((n) =>
            isStartNode(n)
              ? {
                  ...n,
                  data: {
                    ...(n.data || {}),
                    config: {
                      ...(n.data?.config || {}),
                      language: autoDefault,
                    },
                  },
                }
              : n
          )
        );
      }
    }
  }, [open, workflowSupportedLanguages, workflowLanguage, setWorkflowLanguage, setNodes]);

  const handleSupportedLanguagesChange = (newValues: string[]) => {
    const cleaned = (newValues || [])
      .map((l) => String(l).trim().toLowerCase())
      .filter(Boolean);
    setWorkflowSupportedLanguages(cleaned);

    let nextDefault = (workflowLanguage || "").trim().toLowerCase();
    if (cleaned.length > 0) {
      if (!nextDefault || !cleaned.includes(nextDefault)) {
        nextDefault = cleaned[0];
      }
    } else {
      nextDefault = "";
    }
    setWorkflowLanguage(nextDefault);

    setNodes((nds) =>
      nds.map((n) =>
        isStartNode(n)
          ? {
              ...n,
              data: {
                ...(n.data || {}),
                config: {
                  ...(n.data?.config || {}),
                  language: nextDefault,
                  supportedLanguages: cleaned,
                },
              },
            }
          : n
      )
    );
  };

  const handleDefaultLanguageChange = (newDefault: string) => {
    const cleaned = String(newDefault || "").trim().toLowerCase();
    if (!cleaned) return;
    setWorkflowLanguage(cleaned);
    setNodes((nds) =>
      nds.map((n) =>
        isStartNode(n)
          ? {
              ...n,
              data: {
                ...(n.data || {}),
                config: {
                  ...(n.data?.config || {}),
                  language: cleaned,
                },
              },
            }
          : n
      )
    );
  };

  const selectedTranslation = useMemo(() => {
    if (!selectedId) return null;
    return translations.find((t) => t.id === selectedId) || null;
  }, [selectedId, translations]);

  const activeWorkflowLanguages = useMemo(() => {
    const list =
      workflowSupportedLanguages && workflowSupportedLanguages.length > 0
        ? workflowSupportedLanguages
        : [];
    const set = new Set(list.map((l) => l.trim().toLowerCase()).filter(Boolean));
    if (set.size === 0) {
      set.add("en");
    }
    return Array.from(set);
  }, [workflowSupportedLanguages]);

  const effectiveSupported = useMemo(() => {
    const set = new Set(activeWorkflowLanguages);
    if (selectedTranslation?.translations) {
      Object.keys(selectedTranslation.translations).forEach((k) => {
        if (k && k.toLowerCase() !== "default") {
          set.add(k.trim().toLowerCase());
        }
      });
    }
    return Array.from(set);
  }, [activeWorkflowLanguages, selectedTranslation]);

  const applySelection = useCallback(
    (item: WorkflowTranslation) => {
      const raw = { ...(item.translations || {}) };
      if (raw.default && !raw[effectiveDefaultLanguage]) {
        raw[effectiveDefaultLanguage] = raw.default;
      }
      delete raw.default;

      const next: Record<string, string> = {};
      activeWorkflowLanguages.forEach((lang) => {
        next[lang] = raw[lang] || "";
      });
      Object.keys(raw).forEach((k) => {
        if (k && k !== "default" && next[k] === undefined) {
          next[k] = raw[k] || "";
        }
      });

      setSelectedId(item.id);
      setMessageCode(item.messageCode);
      setFormTranslations(next);
      setSnapshot({
        selectedId: item.id,
        messageCode: item.messageCode,
        translations: next,
      });
      setCodeError(undefined);
      setDefaultTextError(undefined);
      setCopiedExpression(false);
    },
    [activeWorkflowLanguages, effectiveDefaultLanguage]
  );

  const applyCreateMode = useCallback(() => {
    const next: Record<string, string> = {};
    activeWorkflowLanguages.forEach((lang) => {
      next[lang] = "";
    });
    setSelectedId(null);
    setMessageCode("");
    setFormTranslations(next);
    setSnapshot({
      selectedId: null,
      messageCode: "",
      translations: next,
    });
    setCodeError(undefined);
    setDefaultTextError(undefined);
    setCopiedExpression(false);
  }, [activeWorkflowLanguages]);

  const isDirty = useMemo(() => {
    if (messageCode !== snapshot.messageCode) return true;
    const currentNorm = normalizeTranslationsMap(formTranslations, effectiveSupported);
    const snapshotNorm = normalizeTranslationsMap(snapshot.translations, effectiveSupported);
    const allKeys = new Set([...Object.keys(currentNorm), ...Object.keys(snapshotNorm)]);
    for (const key of allKeys) {
      if ((currentNorm[key] ?? "") !== (snapshotNorm[key] ?? "")) {
        return true;
      }
    }
    return false;
  }, [messageCode, formTranslations, snapshot, effectiveSupported]);

  const runGuarded = useCallback(
    (action: () => void) => {
      if (saving || deleting) return;
      if (isDirty) {
        setPendingDiscardAction({ action });
        return;
      }
      action();
    },
    [isDirty, saving, deleting]
  );

  const loadTranslations = useCallback(
    async (preferredSelectId?: string) => {
      if (!workflowName) return;
      setLoading(true);
      try {
        const page = await translationApi.list({
          page: 0,
          size: 100,
          workflowName,
          workflowVersion: Number(workflowVersion) || 1,
        });
        const items = page.content || [];
        setTranslations(items);

        if (items.length > 0) {
          let targetItem: WorkflowTranslation | undefined;
          if (preferredSelectId) {
            targetItem = items.find(
              (t) => t.id === preferredSelectId || t.messageCode === preferredSelectId
            );
          }
          if (!targetItem && selectedId) {
            targetItem = items.find((t) => t.id === selectedId);
          }
          if (targetItem) {
            applySelection(targetItem);
          } else if (selectedId === null && !preferredSelectId) {
            applySelection(items[0]);
          } else {
            applyCreateMode();
          }
        } else {
          applyCreateMode();
        }
      } catch {
        showError("Failed to load workflow translations");
      } finally {
        setLoading(false);
      }
    },
    [workflowName, workflowVersion, selectedId, applySelection, applyCreateMode, showError]
  );

  useEffect(() => {
    if (open) {
      setSearchQuery("");
      setPendingDiscardAction(null);
      setDeleteTarget(null);
      if (workflowName) {
        void loadTranslations();
      } else {
        setTranslations([]);
        applyCreateMode();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, workflowName, workflowVersion]);

  const handleTranslationTextChange = (lang: string, value: string) => {
    setFormTranslations((prev) => ({
      ...prev,
      [lang]: value,
    }));
    if (lang.toLowerCase() === effectiveDefaultLanguage.toLowerCase() && value.trim()) {
      setDefaultTextError(undefined);
    }
  };

  const handleSaveTranslation = async () => {
    if (!workflowName.trim()) {
      showError("Workflow name is missing");
      return;
    }
    const trimmedCode = messageCode.trim();
    let hasValidationError = false;
    if (!trimmedCode) {
      setCodeError("Message code is required");
      hasValidationError = true;
    } else {
      setCodeError(undefined);
    }

    const defaultText = (formTranslations[effectiveDefaultLanguage] || "").trim();
    if (!defaultText) {
      setDefaultTextError(
        `Default language (${effectiveDefaultLanguage.toUpperCase()}) translation is required`
      );
      hasValidationError = true;
    } else {
      setDefaultTextError(undefined);
    }

    if (hasValidationError) {
      return;
    }

    // Clean up translations: only non-empty strings and NEVER include "default"
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(formTranslations)) {
      if (k !== "default" && v && v.trim()) {
        cleaned[k] = v.trim();
      }
    }

    const payload: WorkflowTranslationPayload = {
      workflowName: workflowName.trim(),
      workflowVersion: Number(workflowVersion) || 1,
      messageCode: trimmedCode,
      translations: cleaned,
    };

    setSaving(true);
    try {
      if (selectedId) {
        await translationApi.update(selectedId, payload);
        invalidateTranslationLists();
        showSuccess(`Translation '${trimmedCode}' updated successfully`);
        await loadTranslations(selectedId);
      } else {
        const created = await translationApi.create(payload);
        invalidateTranslationLists();
        showSuccess(`Translation '${trimmedCode}' created successfully`);
        if (created?.id) {
          await loadTranslations(created.id);
        } else {
          await loadTranslations(trimmedCode);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save translation";
      showError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await translationApi.delete(deleteTarget.id);
      invalidateTranslationLists();
      showSuccess(`Deleted translation '${deleteTarget.code}'`);
      const wasSelected = selectedId === deleteTarget.id;
      setDeleteTarget(null);
      if (wasSelected) {
        applyCreateMode();
      }
      await loadTranslations();
    } catch {
      showError("Failed to delete translation");
    } finally {
      setDeleting(false);
    }
  };

  const handleResetForm = () => {
    if (selectedId) {
      setMessageCode(snapshot.messageCode);
      setFormTranslations({ ...snapshot.translations });
    } else {
      applyCreateMode();
    }
    setCodeError(undefined);
    setDefaultTextError(undefined);
  };

  const handleCopyExpression = (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    void navigator.clipboard.writeText(`\${workflow.translations.${trimmed}}`);
    setCopiedExpression(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopiedExpression(false), 1800);
  };

  const filteredTranslations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return translations.filter((t) => {
      if (!q) return true;
      if (t.messageCode.toLowerCase().includes(q)) return true;
      const msgs = Object.values(t.translations || {}).join(" ").toLowerCase();
      return msgs.includes(q);
    });
  }, [translations, searchQuery]);

  const filledCount = useMemo(() => {
    return effectiveSupported.filter((lang) => (formTranslations[lang] || "").trim().length > 0)
      .length;
  }, [effectiveSupported, formTranslations]);

  const handleRequestClose = () => {
    runGuarded(onClose);
  };

  return (
    <>
      <Modal
        open={open}
        onClose={handleRequestClose}
        closeAfterTransition
        slots={{ backdrop: Backdrop }}
        slotProps={{ backdrop: { timeout: 200 } }}
        aria-labelledby="workflow-translations-modal-title"
      >
        <Fade in={open}>
          <Box
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className={styles.modalHeader}>
              <div className={styles.headerTitleGroup}>
                <div className={styles.titleRow}>
                  <Languages size={18} className={styles.headerIcon} aria-hidden="true" />
                  <h2 id="workflow-translations-modal-title" className={styles.titleText}>
                    Workflow Translations
                  </h2>
                  <span className={styles.workflowBadge}>
                    <Layers size={12} aria-hidden="true" />
                    {workflowName || "untitled"} · v{workflowVersion}
                  </span>
                </div>
                <span className={styles.headerSubtitle}>
                  Manage multilingual message codes and template expressions for this workflow
                </span>
              </div>

              <div className={styles.headerActions}>
                <Tooltip title="Refresh translations">
                  <span>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => runGuarded(() => void loadTranslations())}
                      disabled={loading || saving}
                      aria-label="Refresh translations"
                    >
                      <RefreshCw size={16} className={loading ? "spin-animation" : ""} />
                    </button>
                  </span>
                </Tooltip>
                <Tooltip title="Close">
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={handleRequestClose}
                    aria-label="Close dialog"
                  >
                    <X size={18} />
                  </button>
                </Tooltip>
              </div>
            </div>

            {/* Languages Configuration Bar */}
            <div className={styles.configBar}>
              <div className={styles.configFieldSupported}>
                <Autocomplete
                  multiple
                  id="workflow-translations-supported-languages"
                  options={languageOptions}
                  getOptionLabel={(code) => {
                    const match = availableLanguages.find(
                      (l) => l.code.toLowerCase() === String(code).toLowerCase()
                    );
                    return match
                      ? `${match.name} (${match.code.toUpperCase()})`
                      : String(code).toUpperCase();
                  }}
                  value={workflowSupportedLanguages || []}
                  onChange={(_, newValues) => handleSupportedLanguagesChange(newValues)}
                  loading={loadingLanguages}
                  disableCloseOnSelect
                  renderOption={(props, option, { selected }) => {
                    const match = availableLanguages.find(
                      (l) => l.code.toLowerCase() === String(option).toLowerCase()
                    );
                    return (
                      <li {...props} key={option}>
                        <Checkbox size="small" style={{ marginRight: 8 }} checked={selected} />
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {match ? match.name : option} ({String(option).toUpperCase()})
                        </Typography>
                      </li>
                    );
                  }}
                  renderTags={(tagValue, getTagProps) =>
                    tagValue.map((code, index) => {
                      const match = availableLanguages.find(
                        (l) => l.code.toLowerCase() === String(code).toLowerCase()
                      );
                      return (
                        <Chip
                          label={
                            match
                              ? `${match.name} (${match.code.toUpperCase()})`
                              : String(code).toUpperCase()
                          }
                          size="small"
                          {...getTagProps({ index })}
                          key={code}
                          sx={{
                            fontWeight: 500,
                            fontSize: "12px",
                            backgroundColor: "var(--color-surface-soft)",
                            color: "var(--color-fg-default)",
                            border: "1px solid var(--color-border-default)",
                            "& .MuiChip-deleteIcon": {
                              color: "var(--color-fg-muted)",
                              "&:hover": {
                                color: "var(--color-fg-default)",
                              },
                            },
                          }}
                        />
                      );
                    })
                  }
                  renderInput={(params) => (
                    <MuiTextField
                      {...params}
                      label="Supported Languages"
                      placeholder={
                        (workflowSupportedLanguages?.length || 0) === 0
                          ? "Select supported languages..."
                          : ""
                      }
                      size="small"
                      fullWidth
                    />
                  )}
                  size="small"
                  sx={{ width: "100%" }}
                />
              </div>

              <div className={styles.configFieldDefault}>
                <MuiTextField
                  select
                  id="workflow-translations-default-language"
                  label="Default Language *"
                  size="small"
                  value={(workflowSupportedLanguages || []).length > 0 ? effectiveDefaultLanguage : ""}
                  onChange={(e) => handleDefaultLanguageChange(e.target.value)}
                  disabled={(workflowSupportedLanguages || []).length === 0}
                  fullWidth
                  error={(workflowSupportedLanguages || []).length > 0 && !effectiveDefaultLanguage}
                  helperText={
                    (workflowSupportedLanguages || []).length === 0
                      ? "Select supported languages first"
                      : undefined
                  }
                >
                  {(workflowSupportedLanguages || []).map((code) => {
                    const match = availableLanguages.find(
                      (l) => l.code.toLowerCase() === String(code).toLowerCase()
                    );
                    return (
                      <MenuItem key={code} value={code.toLowerCase()}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {match ? match.name : code} ({code.toUpperCase()})
                        </Typography>
                      </MenuItem>
                    );
                  })}
                </MuiTextField>
              </div>
            </div>

            {/* Master-Detail Split */}
            <div className={styles.splitLayout}>
              {/* Left Pane: Message Codes List */}
              <div className={styles.listPane}>
                <div className={styles.listPaneHeader}>
                  <div className={styles.listTitleGroup}>
                    <span className={styles.listTitle}>Message Codes</span>
                    <span className={styles.countBadge}>{translations.length}</span>
                  </div>
                  <WeaverButton
                    variant="contained"
                    color="primary"
                    size="small"
                    icon={<Plus size={14} />}
                    onClick={() => runGuarded(applyCreateMode)}
                  >
                    Add Code
                  </WeaverButton>
                </div>

                {/* Search */}
                <div className={styles.listSearchArea}>
                  <div className={styles.searchWrapper}>
                    <Search size={14} className={styles.searchIcon} aria-hidden="true" />
                    <input
                      type="text"
                      className={styles.searchInput}
                      placeholder="Filter by code or text..."
                      aria-label="Filter message codes"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className={styles.clearSearchBtn}
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Items List */}
                <div className={styles.itemsList} role="list" aria-label="Message codes">
                  {loading && translations.length === 0 ? (
                    <div className={styles.skeletonList} aria-label="Loading translations">
                      <div className={styles.skeletonCard} />
                      <div className={styles.skeletonCard} />
                      <div className={styles.skeletonCard} />
                      <div className={styles.skeletonCard} />
                    </div>
                  ) : filteredTranslations.length === 0 ? (
                    <div className={styles.emptyState}>
                      <div className={styles.emptyIcon}>
                        <Languages size={18} aria-hidden="true" />
                      </div>
                      <span className={styles.emptyTitle}>
                        {searchQuery ? "No matching codes" : "No translations yet"}
                      </span>
                      <span className={styles.emptyDesc}>
                        {searchQuery
                          ? "Try another message code or phrase, or clear the search filter."
                          : "Add your first message code to localize responses for this workflow."}
                      </span>
                      {searchQuery ? (
                        <WeaverButton
                          variant="text"
                          color="primary"
                          size="small"
                          onClick={() => setSearchQuery("")}
                        >
                          Clear filter
                        </WeaverButton>
                      ) : (
                        <WeaverButton
                          variant="outlined"
                          color="primary"
                          size="small"
                          icon={<Plus size={14} />}
                          onClick={() => runGuarded(applyCreateMode)}
                        >
                          Add first code
                        </WeaverButton>
                      )}
                    </div>
                  ) : (
                    filteredTranslations.map((item) => {
                      const isSelected = item.id === selectedId;
                      const map = item.translations || {};
                      const hasDefaultText = Boolean(
                        (map[effectiveDefaultLanguage] || map.default || "").trim()
                      );
                      const filledLangsCount = activeWorkflowLanguages.filter(
                        (lang) => Boolean((map[lang] || "").trim())
                      ).length;
                      const isComplete =
                        hasDefaultText && filledLangsCount === activeWorkflowLanguages.length;

                      const defaultMsg =
                        map[effectiveDefaultLanguage] ||
                        map.default ||
                        Object.entries(map).find(
                          ([k, v]) => k.toLowerCase() !== "default" && Boolean(v?.trim())
                        )?.[1] ||
                        "";

                      return (
                        <div
                          key={item.id}
                          role="listitem"
                          className={`${styles.itemRow} ${isSelected ? styles.itemRowActive : ""}`}
                        >
                          <button
                            type="button"
                            className={styles.itemSelectBtn}
                            aria-current={isSelected ? "true" : undefined}
                            onClick={() => runGuarded(() => applySelection(item))}
                          >
                            <div className={styles.itemHeaderLine}>
                              <span className={styles.codeTitle}>{item.messageCode}</span>
                            </div>

                            <div className={styles.itemPreview} title={defaultMsg}>
                              {defaultMsg || (
                                <span className={styles.itemPreviewEmpty}>
                                  No {effectiveDefaultLanguage.toUpperCase()} text
                                </span>
                              )}
                            </div>

                            <div className={styles.itemFooter}>
                              <div className={styles.itemLangPills}>
                                {activeWorkflowLanguages.map((lang) => {
                                  const present = Boolean((map[lang] || "").trim());
                                  return (
                                    <span
                                      key={lang}
                                      className={`${styles.langPillSmall} ${
                                        !present ? styles.langPillMissing : ""
                                      }`}
                                      title={
                                        present
                                          ? `${lang.toUpperCase()} translated`
                                          : `${lang.toUpperCase()} missing`
                                      }
                                    >
                                      {lang.toUpperCase()}
                                    </span>
                                  );
                                })}
                              </div>

                              <span
                                className={`${styles.coverageStatus} ${
                                  !hasDefaultText ? styles.coverageDangerText : ""
                                }`}
                              >
                                <span
                                  className={`${styles.statusDot} ${
                                    !hasDefaultText
                                      ? styles.statusDotDanger
                                      : isComplete
                                        ? styles.statusDotSuccess
                                        : styles.statusDotWarn
                                  }`}
                                  aria-hidden="true"
                                />
                                {!hasDefaultText
                                  ? "Missing default"
                                  : isComplete
                                    ? "Complete"
                                    : `${filledLangsCount}/${activeWorkflowLanguages.length}`}
                              </span>
                            </div>
                          </button>

                          <Tooltip title={`Delete ${item.messageCode}`}>
                            <button
                              type="button"
                              className={styles.deleteItemBtn}
                              onClick={() =>
                                setDeleteTarget({ id: item.id, code: item.messageCode })
                              }
                              aria-label={`Delete ${item.messageCode}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </Tooltip>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Pane: Add / Edit Form */}
              <div className={styles.formPane}>
                <div className={styles.formPaneHeader}>
                  <div className={styles.formTitleGroup}>
                    <h3 className={styles.formTitle}>
                      {selectedId ? (
                        <>
                          <span>Edit</span>
                          <span className={styles.formTitleCode}>
                            {selectedTranslation?.messageCode || messageCode}
                          </span>
                        </>
                      ) : (
                        "Add Translation"
                      )}
                    </h3>
                    {isDirty && (
                      <span className={styles.unsavedIndicator}>
                        <span
                          className={`${styles.statusDot} ${styles.statusDotWarn}`}
                          aria-hidden="true"
                        />
                        Unsaved changes
                      </span>
                    )}
                  </div>

                  <div className={styles.formHeaderActions}>
                    {messageCode.trim() && (
                      <Tooltip
                        title={
                          copiedExpression
                            ? "Copied!"
                            : `Copy \${workflow.translations.${messageCode.trim()}}`
                        }
                      >
                        <button
                          type="button"
                          className={styles.copyExpressionBtn}
                          onClick={() => handleCopyExpression(messageCode)}
                        >
                          {copiedExpression ? (
                            <Check size={13} className={styles.copyIconSuccess} />
                          ) : (
                            <Copy size={13} />
                          )}
                          <span>{copiedExpression ? "Copied" : "Copy Expression"}</span>
                        </button>
                      </Tooltip>
                    )}

                    {selectedId && (
                      <WeaverButton
                        variant="outlined"
                        color="primary"
                        size="small"
                        icon={<Plus size={14} />}
                        onClick={() => runGuarded(applyCreateMode)}
                      >
                        New Code
                      </WeaverButton>
                    )}
                  </div>
                </div>

                {/* Form Pane Body */}
                <div className={styles.formPaneBody}>
                  <div>
                    <WeaverTextField
                      label="Message Code"
                      required
                      placeholder="e.g. transfer_success, insufficient_balance"
                      value={messageCode}
                      errorMessage={codeError}
                      onChange={(value) => {
                        setMessageCode(value || "");
                        if ((value || "").trim()) {
                          setCodeError(undefined);
                        }
                      }}
                    />
                    {messageCode.trim() && (
                      <div className={styles.expressionHint}>
                        <span>Expression:</span>
                        <code className={styles.expressionCode}>
                          {`\${workflow.translations.${messageCode.trim()}}`}
                        </code>
                      </div>
                    )}
                  </div>

                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionTitle}>Translations</span>
                    <span className={styles.sectionMeta}>
                      {filledCount} of {effectiveSupported.length} filled
                    </span>
                  </div>

                  <div className={styles.langInputsList}>
                    {effectiveSupported.map((lang) => {
                      const isDefault =
                        lang.toLowerCase() === effectiveDefaultLanguage.toLowerCase();
                      const isRtl = lang.toLowerCase() === "ar";
                      const match = availableLanguages.find(
                        (l) => l.code.toLowerCase() === lang.toLowerCase()
                      );
                      const langName = match ? match.name : lang.toUpperCase();
                      const value = formTranslations[lang] || "";
                      const hasDefaultError = isDefault && Boolean(defaultTextError);
                      const textareaId = `workflow-translation-input-${lang}`;

                      return (
                        <div key={lang} className={styles.langFieldGroup}>
                          <div className={styles.langFieldHeader}>
                            <label htmlFor={textareaId} className={styles.langFieldLabel}>
                              <span>{langName}</span>
                              <span className={styles.langCodeTag}>{lang.toUpperCase()}</span>
                              {isDefault && <span className={styles.defaultTag}>Default *</span>}
                            </label>
                            {!isDefault && !value.trim() && (
                              <span className={styles.langMissingNote}>Optional</span>
                            )}
                          </div>

                          <textarea
                            id={textareaId}
                            className={`${styles.textarea} ${isRtl ? styles.textareaRtl : ""} ${
                              hasDefaultError ? styles.textareaError : ""
                            }`}
                            rows={3}
                            placeholder={`Enter ${langName} translation...`}
                            value={value}
                            aria-invalid={hasDefaultError ? "true" : undefined}
                            onChange={(e) => handleTranslationTextChange(lang, e.target.value)}
                          />
                          {hasDefaultError && (
                            <span className={styles.fieldErrorText} role="alert">
                              {defaultTextError}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Form Pane Footer */}
                <div className={styles.formPaneFooter}>
                  <div className={styles.footerLeft}>
                    {selectedId && (
                      <WeaverButton
                        variant="outlined"
                        color="error"
                        size="small"
                        icon={<Trash2 size={14} />}
                        onClick={() =>
                          setDeleteTarget({
                            id: selectedId,
                            code: selectedTranslation?.messageCode || messageCode,
                          })
                        }
                        disabled={saving || deleting}
                      >
                        Delete
                      </WeaverButton>
                    )}
                  </div>

                  <div className={styles.footerRight}>
                    <WeaverButton
                      variant="text"
                      color="primary"
                      onClick={handleResetForm}
                      disabled={!isDirty || saving || deleting}
                    >
                      {selectedId ? "Discard Changes" : "Clear"}
                    </WeaverButton>

                    <WeaverButton
                      variant="contained"
                      color="primary"
                      mode={selectedId ? "update" : "save"}
                      loading={saving}
                      disabled={deleting}
                      onAction={handleSaveTranslation}
                    >
                      {selectedId ? "Update Translation" : "Save Translation"}
                    </WeaverButton>
                  </div>
                </div>
              </div>
            </div>
          </Box>
        </Fade>
      </Modal>

      <WeaverConfirmDialog
        open={Boolean(deleteTarget)}
        intent="danger"
        title="Delete translation?"
        message={
          deleteTarget ? (
            <>
              Remove message code{" "}
              <code className={styles.expressionCode}>{deleteTarget.code}</code> from{" "}
              {workflowName}? Workflows referencing{" "}
              <code className={styles.expressionCode}>
                {`\${workflow.translations.${deleteTarget.code}}`}
              </code>{" "}
              will no longer resolve it.
            </>
          ) : undefined
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />

      <WeaverConfirmDialog
        open={Boolean(pendingDiscardAction)}
        intent="warning"
        title="Discard unsaved changes?"
        message={
          messageCode.trim()
            ? `You have unsaved edits for '${messageCode.trim()}'. Discard them and continue?`
            : "You have unsaved edits in this translation. Discard them and continue?"
        }
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          const pending = pendingDiscardAction;
          setPendingDiscardAction(null);
          pending?.action();
        }}
        onCancel={() => setPendingDiscardAction(null)}
      />
    </>
  );
}
