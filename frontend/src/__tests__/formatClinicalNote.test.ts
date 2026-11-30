import { describe, expect, it } from "vitest";
import { formatClinicalNotepadText } from "../utils/formatClinicalNote";
import { makeDemoSession } from "./fixtures";

describe("formatClinicalNotepadText", () => {
  it("formats extracted clinical data into a clean Notepad/EMR note without inventing missing fields", () => {
    const session = makeDemoSession();
    const note = formatClinicalNotepadText(session);

    expect(note).toContain("Patient: Arjun Nair (Demo) | Age: 42 years | Sex: Male");
    expect(note).toContain("SYMPTOMS & FINDINGS:");
    expect(note).toContain("RX:");
    expect(note).toContain("1. Dolo 650 mg");
    expect(note).toContain("FOLLOW-UP:");
  });
});
