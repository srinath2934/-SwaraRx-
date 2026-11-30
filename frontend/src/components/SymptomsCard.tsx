import { useState, type KeyboardEvent } from "react";
import { Pencil, Check, X } from "lucide-react";
import type {
  FieldProvenance,
  ManualEditItem,
  ReviewFlag,
  SymptomsAndFindings,
} from "../types/consultation";
import { ReviewWarning } from "./ReviewWarning";

export interface SymptomsCardProps {
  data: SymptomsAndFindings;
  provenance: Record<string, FieldProvenance>;
  flags: ReviewFlag[];
  saving: boolean;
  onSaveEdits: (edits: ManualEditItem[]) => Promise<void>;
  onAcknowledgeFlag: (flagId: string) => Promise<void>;
}

type SymptomsFieldKey = keyof SymptomsAndFindings;

interface FieldConfig {
  key: SymptomsFieldKey;
  label: string;
  isList: boolean;
  group: "subjective" | "objective";
  placeholder: string;
}

const SYMPTOM_FIELDS: FieldConfig[] = [
  {
    key: "symptoms",
    label: "Symptoms",
    isList: true,
    group: "subjective",
    placeholder: "Comma or newline separated (e.g., Fever, Dry cough, No chest pain)",
  },
  {
    key: "symptom_duration",
    label: "Duration",
    isList: false,
    group: "subjective",
    placeholder: "Spoken duration (e.g., 3 days)",
  },
  {
    key: "clinical_findings",
    label: "Clinical Findings",
    isList: true,
    group: "objective",
    placeholder: "Comma or newline separated exam findings (e.g., Chest clear)",
  },
  {
    key: "vitals_stated",
    label: "Vitals Stated",
    isList: false,
    group: "objective",
    placeholder: "e.g., BP 124/80, Temp 101 F",
  },
  {
    key: "diagnosis_stated",
    label: "Diagnosis (only if explicitly stated)",
    isList: false,
    group: "objective",
    placeholder: "Enter only if clinician explicitly stated a diagnosis",
  },
  {
    key: "other_observations",
    label: "Other Observations",
    isList: true,
    group: "objective",
    placeholder: "Comma or newline separated observations",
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

function parseListInput(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function SymptomsCard({
  data,
  provenance,
  flags,
  saving,
  onSaveEdits,
  onAcknowledgeFlag,
}: SymptomsCardProps) {
  const [editingKey, setEditingKey] = useState<SymptomsFieldKey | null>(null);
  const [draftValue, setDraftValue] = useState<string>("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  const knownPaths = new Set(SYMPTOM_FIELDS.map((f) => `symptoms_and_findings.${f.key}`));
  const cardLevelFlags = flags.filter((f) => !knownPaths.has(f.field_path));

  const startEdit = (field: FieldConfig) => {
    setEditingKey(field.key);
    const current = data[field.key];
    setDraftValue(Array.isArray(current) ? current.join(", ") : current ?? "");
    setFieldError(null);
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setDraftValue("");
    setFieldError(null);
  };

  const saveEdit = async (field: FieldConfig) => {
    const path = `symptoms_and_findings.${field.key}`;
    const value: string | string[] | null = field.isList
      ? parseListInput(draftValue)
      : draftValue.trim()
        ? draftValue.trim()
        : null;

    setFieldError(null);
    try {
      await onSaveEdits([{ path, value }]);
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
    <section className="clinical-card" aria-labelledby="card-symptoms-title">
      <div className="card-header-row">
        <h2 id="card-symptoms-title">Symptoms &amp; Findings</h2>
        <span className="card-subtitle">Subjective complaints vs. exam findings</span>
      </div>

      <div className="card-fields">
        {SYMPTOM_FIELDS.map((field) => {
          const path = `symptoms_and_findings.${field.key}`;
          const rawVal = data[field.key];
          const isEditing = editingKey === field.key;
          const prov = provenanceLabel(provenance[path]);
          const fieldFlags = flags.filter((f) => f.field_path === path);
          const inputId = `input-${path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
          const hasValue = Array.isArray(rawVal) ? rawVal.length > 0 : Boolean(rawVal);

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
                      onClick={() => startEdit(field)}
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
                  {field.isList ? (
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
                      onClick={() => void saveEdit(field)}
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
              ) : Array.isArray(rawVal) ? (
                hasValue ? (
                  <ul className="field-tag-list">
                    {rawVal.map((entry, idx) => (
                      <li key={`${field.key}-${idx}`} className="field-tag">
                        {entry}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="field-value not-stated">Not stated</p>
                )
              ) : (
                <p className={`field-value ${hasValue ? "" : "not-stated"}`}>
                  {rawVal || "Not stated"}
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
