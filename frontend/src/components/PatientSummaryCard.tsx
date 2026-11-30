import { useState, type KeyboardEvent } from "react";
import { Pencil, Check, X } from "lucide-react";
import type {
  FieldProvenance,
  ManualEditItem,
  PatientSummary,
  ReviewFlag,
} from "../types/consultation";
import { ReviewWarning } from "./ReviewWarning";

export interface PatientSummaryCardProps {
  data: PatientSummary;
  provenance: Record<string, FieldProvenance>;
  flags: ReviewFlag[];
  saving: boolean;
  onSaveEdits: (edits: ManualEditItem[]) => Promise<void>;
  onAcknowledgeFlag: (flagId: string) => Promise<void>;
}

type PatientFieldKey = keyof PatientSummary;

interface FieldConfig {
  key: PatientFieldKey;
  label: string;
  multiline?: boolean;
  placeholder: string;
}

const PATIENT_FIELDS: FieldConfig[] = [
  { key: "patient_name", label: "Patient Name", placeholder: "e.g., Arjun Nair" },
  { key: "age_text", label: "Age", placeholder: "e.g., 42 years" },
  { key: "sex_or_gender", label: "Sex / Gender", placeholder: "e.g., Male" },
  {
    key: "summary_text",
    label: "Consultation Summary",
    multiline: true,
    placeholder: "Brief clinical summary as stated",
  },
  {
    key: "relevant_context",
    label: "Relevant Context / Allergies",
    multiline: true,
    placeholder: "Allergies, comorbidities, or history stated",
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

export function PatientSummaryCard({
  data,
  provenance,
  flags,
  saving,
  onSaveEdits,
  onAcknowledgeFlag,
}: PatientSummaryCardProps) {
  const [editingKey, setEditingKey] = useState<PatientFieldKey | null>(null);
  const [draftValue, setDraftValue] = useState<string>("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  const knownPaths = new Set(PATIENT_FIELDS.map((f) => `patient_summary.${f.key}`));
  const cardLevelFlags = flags.filter((f) => !knownPaths.has(f.field_path));

  const startEdit = (key: PatientFieldKey) => {
    setEditingKey(key);
    setDraftValue(data[key] ?? "");
    setFieldError(null);
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setDraftValue("");
    setFieldError(null);
  };

  const saveEdit = async (key: PatientFieldKey) => {
    const path = `patient_summary.${key}`;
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
    <section className="clinical-card" aria-labelledby="card-patient-summary-title">
      <div className="card-header-row">
        <h2 id="card-patient-summary-title">Patient Summary</h2>
        <span className="card-subtitle">Demographics &amp; spoken context</span>
      </div>

      <div className="card-fields">
        {PATIENT_FIELDS.map((field) => {
          const path = `patient_summary.${field.key}`;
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
