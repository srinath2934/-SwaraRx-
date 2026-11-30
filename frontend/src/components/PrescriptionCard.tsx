import { useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertOctagon, Check, Pencil, Plus, ShieldAlert, Trash2, X } from "lucide-react";
import type {
  FieldProvenance,
  ManualEditItem,
  NewPrescriptionPayload,
  PrescriptionItem,
  ReviewFlag,
} from "../types/consultation";
import { ReviewWarning } from "./ReviewWarning";

export interface PrescriptionCardProps {
  items: PrescriptionItem[];
  provenance: Record<string, FieldProvenance>;
  flags: ReviewFlag[];
  saving: boolean;
  onSaveEdits: (edits: ManualEditItem[]) => Promise<void>;
  onAddItem: (item: NewPrescriptionPayload) => Promise<void>;
  onRemoveItem: (itemId: string) => Promise<void>;
  onAcknowledgeFlag: (flagId: string) => Promise<void>;
}

type RxClinicalFieldKey =
  | "medicine_name"
  | "strength"
  | "dose"
  | "route"
  | "frequency"
  | "duration"
  | "instructions";

interface RxFieldConfig {
  key: RxClinicalFieldKey;
  label: string;
  placeholder: string;
}

const RX_FIELDS: RxFieldConfig[] = [
  { key: "medicine_name", label: "Medicine Name", placeholder: "e.g., Augmentin" },
  { key: "strength", label: "Strength", placeholder: "e.g., 625 mg" },
  { key: "dose", label: "Dose", placeholder: "e.g., 1 tablet" },
  { key: "route", label: "Route", placeholder: "e.g., Oral" },
  { key: "frequency", label: "Frequency", placeholder: "e.g., BD" },
  { key: "duration", label: "Duration", placeholder: "e.g., 5 days" },
  { key: "instructions", label: "Instructions", placeholder: "e.g., after food" },
];

const EMPTY_ADD_DRAFT: Record<RxClinicalFieldKey, string> = {
  medicine_name: "",
  strength: "",
  dose: "",
  route: "",
  frequency: "",
  duration: "",
  instructions: "",
};

function provenanceLabel(prov: FieldProvenance | undefined): {
  text: string;
  className: string;
} {
  if (prov === "DOCTOR_EDITED") {
    return { text: "Doctor Edited", className: "provenance-doctor" };
  }
  if (prov === "AI_EXTRACTED") {
    return { text: "AI Extracted", className: "provenance-ai" };
  }
  return { text: "Not stated", className: "provenance-none" };
}

export function PrescriptionCard({
  items,
  provenance,
  flags,
  saving,
  onSaveEdits,
  onAddItem,
  onRemoveItem,
  onAcknowledgeFlag,
}: PrescriptionCardProps) {
  const [editingTarget, setEditingTarget] = useState<{
    itemId: string;
    fieldKey: RxClinicalFieldKey;
  } | null>(null);
  const [draftValue, setDraftValue] = useState<string>("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [addDraft, setAddDraft] = useState<Record<RxClinicalFieldKey, string>>(EMPTY_ADD_DRAFT);
  const [addError, setAddError] = useState<string | null>(null);

  const allItemIds = new Set(items.map((item) => item.item_id));
  const cardLevelFlags = flags.filter((flag) => {
    const match = /^prescription\[([a-zA-Z0-9_-]+)\]\./.exec(flag.field_path);
    return !match || !allItemIds.has(match[1]);
  });

  const startEdit = (item: PrescriptionItem, fieldKey: RxClinicalFieldKey) => {
    setEditingTarget({ itemId: item.item_id, fieldKey });
    setDraftValue(item[fieldKey] ?? "");
    setFieldError(null);
  };

  const cancelEdit = () => {
    setEditingTarget(null);
    setDraftValue("");
    setFieldError(null);
  };

  const saveEdit = async (itemId: string, fieldKey: RxClinicalFieldKey) => {
    const path = `prescription[${itemId}].${fieldKey}`;
    const trimmed = draftValue.trim();
    const nextValue = trimmed ? trimmed : null;
    setFieldError(null);
    try {
      await onSaveEdits([{ path, value: nextValue }]);
      setEditingTarget(null);
      setDraftValue("");
    } catch (err) {
      setFieldError(
        err instanceof Error
          ? err.message
          : "Unable to save change. Previous valid value preserved."
      );
    }
  };

  const handleEditKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
    }
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const medName = addDraft.medicine_name.trim();
    if (!medName) {
      setAddError("Medicine name is required when adding a prescription row.");
      return;
    }

    const cleanOrNull = (val: string): string | null => {
      const trimmed = val.trim();
      return trimmed ? trimmed : null;
    };

    setAddError(null);
    try {
      await onAddItem({
        medicine_name: medName,
        strength: cleanOrNull(addDraft.strength),
        dose: cleanOrNull(addDraft.dose),
        route: cleanOrNull(addDraft.route),
        frequency: cleanOrNull(addDraft.frequency),
        duration: cleanOrNull(addDraft.duration),
        instructions: cleanOrNull(addDraft.instructions),
        source_text: "Manually added by doctor",
      });
      setAddDraft(EMPTY_ADD_DRAFT);
      setShowAddForm(false);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Failed to add medicine row.");
    }
  };

  return (
    <section
      className="clinical-card clinical-card-wide"
      aria-labelledby="card-prescription-title"
    >
      <div className="card-header-row">
        <div>
          <h2 id="card-prescription-title">Prescription</h2>
          <p className="card-subtitle">
            Separate fields only — missing dose, strength, frequency, or duration are never inferred.
          </p>
        </div>
        <button
          type="button"
          className="btn-add-medicine no-print"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setAddError(null);
          }}
          disabled={saving}
        >
          <Plus size={15} />
          <span>{showAddForm ? "Close Form" : "Add Medicine"}</span>
        </button>
      </div>

      <div className="confidence-disclosure-banner" role="note">
        <ShieldAlert size={16} />
        <span>
          <strong>Manual Verification Required:</strong> Confidence unavailable — verify manually.
          Candidate matching unavailable — verify manually.
        </span>
      </div>

      {showAddForm && (
        <form className="add-medicine-form no-print" onSubmit={(e) => void handleAddSubmit(e)}>
          <h3>Add Prescription Row</h3>
          <div className="add-medicine-grid">
            {RX_FIELDS.map((field) => {
              const id = `add-rx-${field.key}`;
              return (
                <div key={field.key} className="add-medicine-field">
                  <label htmlFor={id}>{field.label}</label>
                  <input
                    id={id}
                    type="text"
                    value={addDraft[field.key]}
                    placeholder={field.placeholder}
                    onChange={(e) =>
                      setAddDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    disabled={saving}
                  />
                </div>
              );
            })}
          </div>
          {addError && (
            <p className="inline-field-error" role="alert">
              {addError}
            </p>
          )}
          <div className="inline-editor-actions">
            <button type="submit" className="btn-save-edit" disabled={saving}>
              <Check size={14} />
              <span>Save Medicine</span>
            </button>
            <button
              type="button"
              className="btn-cancel-edit"
              onClick={() => {
                setShowAddForm(false);
                setAddDraft(EMPTY_ADD_DRAFT);
                setAddError(null);
              }}
              disabled={saving}
            >
              <X size={14} />
              <span>Cancel</span>
            </button>
          </div>
        </form>
      )}

      {items.length === 0 ? (
        <p className="field-value not-stated">No medications extracted or added yet.</p>
      ) : (
        <div className="rx-list">
          {items.map((item, idx) => {
            const itemPrefix = `prescription[${item.item_id}].`;
            const itemFlags = flags.filter((f) => f.field_path.startsWith(itemPrefix));
            const openBlockingRowFlags = itemFlags.filter(
              (f) => f.blocking && f.resolution === "OPEN"
            );
            const knownRxPaths = new Set(RX_FIELDS.map((f) => `${itemPrefix}${f.key}`));
            const rowResidualFlags = itemFlags.filter((f) => !knownRxPaths.has(f.field_path));

            return (
              <article
                key={item.item_id}
                className={`rx-row ${openBlockingRowFlags.length > 0 ? "rx-row-blocking" : ""}`}
                data-testid={`rx-row-${item.item_id}`}
              >
                <div className="rx-row-header">
                  <div className="rx-row-title-group">
                    <span className="rx-index-badge">Rx #{idx + 1}</span>
                    <strong className="rx-medicine-heading">
                      {item.medicine_name || "Medicine name not stated"}
                    </strong>
                    {openBlockingRowFlags.length > 0 && (
                      <span className="blocking-pill">
                        <AlertOctagon size={13} />
                        <span>Blocking</span>
                      </span>
                    )}
                    {item.confidence_status === "CONFIDENCE_UNAVAILABLE" && (
                      <span className="confidence-unavailable-pill">
                        Confidence unavailable — verify manually
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn-remove-rx no-print"
                    onClick={() => void onRemoveItem(item.item_id)}
                    disabled={saving}
                    aria-label={`Remove ${item.medicine_name || `Rx #${idx + 1}`}`}
                  >
                    <Trash2 size={14} />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="rx-fields-grid">
                  {RX_FIELDS.map((field) => {
                    const path = `${itemPrefix}${field.key}`;
                    const value = item[field.key];
                    const isEditing =
                      editingTarget?.itemId === item.item_id &&
                      editingTarget?.fieldKey === field.key;
                    const prov = provenanceLabel(provenance[path]);
                    const fieldFlags = itemFlags.filter((f) => f.field_path === path);
                    const inputId = `input-${item.item_id}-${field.key}`;

                    return (
                      <div key={field.key} className="rx-field-cell" data-field-path={path}>
                        <div className="field-top-row">
                          <label className="field-label" htmlFor={isEditing ? inputId : undefined}>
                            {field.label}
                          </label>
                          <div className="field-meta-actions">
                            <span className={`provenance-badge ${prov.className}`}>
                              {prov.text}
                            </span>
                            {!isEditing && (
                              <button
                                type="button"
                                className="btn-inline-edit no-print"
                                onClick={() => startEdit(item, field.key)}
                                disabled={saving}
                                aria-label={`Edit ${field.label} for ${item.medicine_name || item.item_id}`}
                              >
                                <Pencil size={12} />
                                <span>Edit</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="inline-editor no-print">
                            <input
                              id={inputId}
                              type="text"
                              value={draftValue}
                              placeholder={field.placeholder}
                              onChange={(e) => setDraftValue(e.target.value)}
                              onKeyDown={handleEditKeyDown}
                              disabled={saving}
                              autoFocus
                            />
                            {fieldError && (
                              <p className="inline-field-error" role="alert">
                                {fieldError}
                              </p>
                            )}
                            <div className="inline-editor-actions">
                              <button
                                type="button"
                                className="btn-save-edit"
                                onClick={() => void saveEdit(item.item_id, field.key)}
                                disabled={saving}
                              >
                                <Check size={14} />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                className="btn-cancel-edit"
                                onClick={cancelEdit}
                                disabled={saving}
                              >
                                <X size={14} />
                                <span>Cancel</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className={`field-value ${value ? "" : "not-stated"}`}>
                            {value || "Not stated"}
                          </p>
                        )}

                        <ReviewWarning
                          flags={fieldFlags}
                          onAcknowledge={onAcknowledgeFlag}
                          compact
                        />
                      </div>
                    );
                  })}
                </div>

                {item.source_text && (
                  <p className="rx-source-excerpt">
                    <span className="rx-source-label">Spoken excerpt:</span> &ldquo;{item.source_text}&rdquo;
                  </p>
                )}

                <ReviewWarning
                  flags={rowResidualFlags}
                  onAcknowledge={onAcknowledgeFlag}
                  compact
                />
              </article>
            );
          })}
        </div>
      )}

      <ReviewWarning flags={cardLevelFlags} onAcknowledge={onAcknowledgeFlag} compact />
    </section>
  );
}
