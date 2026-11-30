import { useState, type KeyboardEvent } from "react";
import { Pencil, Check, X } from "lucide-react";
import type {
  FieldProvenance,
  FollowUp,
  ManualEditItem,
  ReviewFlag,
} from "../types/consultation";
import { ReviewWarning } from "./ReviewWarning";

export interface FollowUpCardProps {
  data: FollowUp;
  provenance: Record<string, FieldProvenance>;
  flags: ReviewFlag[];
  saving: boolean;
  onSaveEdits: (edits: ManualEditItem[]) => Promise<void>;
  onAcknowledgeFlag: (flagId: string) => Promise<void>;
}

type FollowUpFieldKey = keyof FollowUp;

interface FieldConfig {
  key: FollowUpFieldKey;
  label: string;
  multiline?: boolean;
  placeholder: string;
}

const FOLLOW_UP_FIELDS: FieldConfig[] = [
  {
    key: "timing_text",
    label: "Follow-up Timing",
    placeholder: "Spoken timing verbatim (e.g., After 5 days)",
  },
  {
    key: "review_date_stated",
    label: "Review Date Stated",
    placeholder: "Only if an explicit calendar date was spoken",
  },
  {
    key: "instructions",
    label: "Follow-up Instructions",
    multiline: true,
    placeholder: "Return precautions and follow-up guidance",
  },
];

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

export function FollowUpCard({
  data,
  provenance,
  flags,
  saving,
  onSaveEdits,
  onAcknowledgeFlag,
}: FollowUpCardProps) {
  const [editingKey, setEditingKey] = useState<FollowUpFieldKey | null>(null);
  const [draftValue, setDraftValue] = useState<string>("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  const knownPaths = new Set(FOLLOW_UP_FIELDS.map((f) => `follow_up.${f.key}`));
  const cardLevelFlags = flags.filter((f) => !knownPaths.has(f.field_path));

  const startEdit = (key: FollowUpFieldKey) => {
    setEditingKey(key);
    setDraftValue(data[key] ?? "");
    setFieldError(null);
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setDraftValue("");
    setFieldError(null);
  };

  const saveEdit = async (key: FollowUpFieldKey) => {
    const path = `follow_up.${key}`;
    const trimmed = draftValue.trim();
    const nextValue = trimmed ? trimmed : null;
    setFieldError(null);
    try {
      await onSaveEdits([{ path, value: nextValue }]);
      setEditingKey(null);
      setDraftValue("");
    } catch (err) {
      setFieldError(
        err instanceof Error
          ? err.message
          : "Unable to save change. Previous valid value preserved."
      );
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
    }
  };

  return (
    <section className="clinical-card" aria-labelledby="card-follow-up-title">
      <div className="card-header-row">
        <h2 id="card-follow-up-title">Follow-up</h2>
        <span className="card-subtitle">Relative phrasing preserved verbatim</span>
      </div>

      <div className="card-fields">
        {FOLLOW_UP_FIELDS.map((field) => {
          const path = `follow_up.${field.key}`;
          const value = data[field.key];
          const isEditing = editingKey === field.key;
          const prov = provenanceLabel(provenance[path]);
          const fieldFlags = flags.filter((f) => f.field_path === path);
          const inputId = `input-${path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;

          return (
            <div key={field.key} className="clinical-field" data-field-path={path}>
              <div className="field-top-row">
                <label className="field-label" htmlFor={isEditing ? inputId : undefined}>
                  {field.label}
                </label>
                <div className="field-meta-actions">
                  <span className={`provenance-badge ${prov.className}`}>{prov.text}</span>
                  {!isEditing && (
                    <button
                      type="button"
                      className="btn-inline-edit no-print"
                      onClick={() => startEdit(field.key)}
                      disabled={saving}
                      aria-label={`Edit ${field.label}`}
                    >
                      <Pencil size={13} />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="inline-editor no-print">
                  {field.multiline ? (
                    <textarea
                      id={inputId}
                      rows={3}
                      value={draftValue}
                      placeholder={field.placeholder}
                      onChange={(e) => setDraftValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={saving}
                      autoFocus
                    />
                  ) : (
                    <input
                      id={inputId}
                      type="text"
                      value={draftValue}
                      placeholder={field.placeholder}
                      onChange={(e) => setDraftValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={saving}
                      autoFocus
                    />
                  )}
                  {fieldError && (
                    <p className="inline-field-error" role="alert">
                      {fieldError}
                    </p>
                  )}
                  <div className="inline-editor-actions">
                    <button
                      type="button"
                      className="btn-save-edit"
                      onClick={() => void saveEdit(field.key)}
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

      <ReviewWarning flags={cardLevelFlags} onAcknowledge={onAcknowledgeFlag} compact />
    </section>
  );
}
