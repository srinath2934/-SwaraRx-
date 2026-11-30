import type { SessionDocumentState } from "../types/consultation";

/**
 * Formats extracted clinical cards into a clean, doctor-friendly plain-text note
 * suitable for pasting directly into Notepad, EMRs, or messaging tools.
 * Never fabricates missing values.
 */
export function formatClinicalNotepadText(session: SessionDocumentState): string {
  const { patient_summary, symptoms_and_findings, prescription, follow_up } = session.clinical_data;
  const lines: string[] = [];

  if (session.is_demo || session.mode === "DEMO") {
    lines.push("[DEMO / SYNTHETIC DATA — NOT REAL PATIENT DATA]");
  }

  const headerParts: string[] = [];
  if (patient_summary.patient_name) headerParts.push(`Patient: ${patient_summary.patient_name}`);
  if (patient_summary.age_text) headerParts.push(`Age: ${patient_summary.age_text}`);
  if (patient_summary.sex_or_gender) headerParts.push(`Sex: ${patient_summary.sex_or_gender}`);
  if (headerParts.length > 0) {
    lines.push(headerParts.join(" | "));
  }
  if (patient_summary.summary_text) {
    lines.push(`Summary: ${patient_summary.summary_text}`);
  }
  if (patient_summary.relevant_context) {
    lines.push(`Context/Allergies: ${patient_summary.relevant_context}`);
  }

  const sfLines: string[] = [];
  if (symptoms_and_findings.symptoms.length > 0) {
    const dur = symptoms_and_findings.symptom_duration ? ` (${symptoms_and_findings.symptom_duration})` : "";
    sfLines.push(`- Symptoms: ${symptoms_and_findings.symptoms.join(", ")}${dur}`);
  } else if (symptoms_and_findings.symptom_duration) {
    sfLines.push(`- Duration: ${symptoms_and_findings.symptom_duration}`);
  }
  if (symptoms_and_findings.clinical_findings.length > 0) {
    sfLines.push(`- Findings: ${symptoms_and_findings.clinical_findings.join(", ")}`);
  }
  if (symptoms_and_findings.vitals_stated) {
    sfLines.push(`- Vitals: ${symptoms_and_findings.vitals_stated}`);
  }
  if (symptoms_and_findings.diagnosis_stated) {
    sfLines.push(`- Diagnosis: ${symptoms_and_findings.diagnosis_stated}`);
  }
  if (symptoms_and_findings.other_observations.length > 0) {
    sfLines.push(`- Notes: ${symptoms_and_findings.other_observations.join(", ")}`);
  }
  if (sfLines.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push("SYMPTOMS & FINDINGS:");
    lines.push(...sfLines);
  }

  if (prescription.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push("RX:");
    prescription.forEach((item, idx) => {
      const main = [item.medicine_name, item.strength, item.dose].filter(Boolean).join(" ");
      const schedule = [item.route, item.frequency, item.duration ? `for ${item.duration}` : null]
        .filter(Boolean)
        .join(" ");
      const instr = item.instructions ? ` (${item.instructions})` : "";
      lines.push(`${idx + 1}. ${[main, schedule].filter(Boolean).join(" — ")}${instr}`);
    });
  }

  const fuParts = [follow_up.timing_text, follow_up.review_date_stated, follow_up.instructions].filter(Boolean);
  if (fuParts.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push(`FOLLOW-UP: ${fuParts.join(" — ")}`);
  }

  if (lines.length === 0 && session.transcript.combined_final_text.trim()) {
    return session.transcript.combined_final_text.trim();
  }

  return lines.join("\n").trim();
}
