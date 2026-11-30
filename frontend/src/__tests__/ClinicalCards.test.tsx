import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { PatientSummaryCard } from "../components/PatientSummaryCard";
import { SymptomsCard } from "../components/SymptomsCard";
import { PrescriptionCard } from "../components/PrescriptionCard";
import { FollowUpCard } from "../components/FollowUpCard";
import { makeDemoSession, makeRxItem } from "./fixtures";

describe("Clinical cards structure, manual edit preservation & confidence warnings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("SWR-TEST-033: renders all 4 structured cards with Not stated for unstated fields and explicit diagnosis label", () => {
    const demo = makeDemoSession();
    const noopSave = vi.fn().mockResolvedValue(undefined);
    const noopAck = vi.fn().mockResolvedValue(undefined);
    const noopAdd = vi.fn().mockResolvedValue(undefined);
    const noopRemove = vi.fn().mockResolvedValue(undefined);

    render(
      <div>
        <PatientSummaryCard
          data={demo.clinical_data.patient_summary}
          provenance={demo.field_provenance}
          flags={[]}
          saving={false}
          onSaveEdits={noopSave}
          onAcknowledgeFlag={noopAck}
        />
        <SymptomsCard
          data={demo.clinical_data.symptoms_and_findings}
          provenance={demo.field_provenance}
          flags={[]}
          saving={false}
          onSaveEdits={noopSave}
          onAcknowledgeFlag={noopAck}
        />
        <PrescriptionCard
          items={demo.clinical_data.prescription}
          provenance={demo.field_provenance}
          flags={demo.review_flags}
          saving={false}
          onSaveEdits={noopSave}
          onAddItem={noopAdd}
          onRemoveItem={noopRemove}
          onAcknowledgeFlag={noopAck}
        />
        <FollowUpCard
          data={demo.clinical_data.follow_up}
          provenance={demo.field_provenance}
          flags={[]}
          saving={false}
          onSaveEdits={noopSave}
          onAcknowledgeFlag={noopAck}
        />
      </div>
    );

    expect(screen.getByRole("heading", { name: "Patient Summary" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Symptoms & Findings" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Prescription" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Follow-up" })).toBeInTheDocument();

    expect(screen.getByText("Diagnosis (only if explicitly stated)")).toBeInTheDocument();
    expect(screen.getByText("After 5 days")).toBeInTheDocument();
    // Unstated fields show "Not stated"
    expect(screen.getAllByText("Not stated").length).toBeGreaterThanOrEqual(3);
  });

  it("SWR-TEST-034: keeps all 7 prescription clinical fields strictly separate and never infers missing duration/dose", () => {
    const item = makeRxItem({
      item_id: "rx-1",
      medicine_name: "Augmentin",
      strength: "625 mg",
      dose: "1 tablet",
      route: "Oral",
      frequency: "BD",
      duration: null,
      instructions: "after food",
    });

    render(
      <PrescriptionCard
        items={[item]}
        provenance={{}}
        flags={[]}
        saving={false}
        onSaveEdits={vi.fn().mockResolvedValue(undefined)}
        onAddItem={vi.fn().mockResolvedValue(undefined)}
        onRemoveItem={vi.fn().mockResolvedValue(undefined)}
        onAcknowledgeFlag={vi.fn().mockResolvedValue(undefined)}
      />
    );

    const row = screen.getByTestId("rx-row-rx-1");
    expect(within(row).getByText("Medicine Name")).toBeInTheDocument();
    expect(within(row).getByText("Strength")).toBeInTheDocument();
    expect(within(row).getByText("Dose")).toBeInTheDocument();
    expect(within(row).getByText("Route")).toBeInTheDocument();
    expect(within(row).getByText("Frequency")).toBeInTheDocument();
    expect(within(row).getByText("Duration")).toBeInTheDocument();
    expect(within(row).getByText("Instructions")).toBeInTheDocument();

    expect(within(row).getByText("625 mg")).toBeInTheDocument();
    expect(within(row).getByText("1 tablet")).toBeInTheDocument();
    expect(within(row).getByText("Oral")).toBeInTheDocument();
    expect(within(row).getByText("BD")).toBeInTheDocument();
    expect(within(row).getByText("after food")).toBeInTheDocument();

    const durationCell = row.querySelector('[data-field-path="prescription[rx-1].duration"]');
    expect(durationCell).not.toBeNull();
    expect(durationCell).toHaveTextContent("Not stated");
  });

  it("SWR-TEST-035: attaches blocking and amber ReviewWarning alerts to matching prescription fields", async () => {
    const onAck = vi.fn().mockResolvedValue(undefined);
    const items = [
      makeRxItem({ item_id: "rx-1", medicine_name: null, duration: null }),
      makeRxItem({ item_id: "rx-2", medicine_name: "Dolo", duration: null }),
    ];

    render(
      <PrescriptionCard
        items={items}
        provenance={{}}
        flags={[
          {
            flag_id: "flag-rx-1-missing-medicine",
            field_path: "prescription[rx-1].medicine_name",
            card: "prescription",
            severity: "BLOCKING",
            reason: "MISSING_MEDICINE_NAME",
            message: "Medicine name is missing.",
            blocking: true,
            resolution: "OPEN",
          },
          {
            flag_id: "flag-rx-2-missing-duration",
            field_path: "prescription[rx-2].duration",
            card: "prescription",
            severity: "AMBER_REVIEW",
            reason: "MISSING_DURATION",
            message: "Course duration not stated.",
            blocking: false,
            resolution: "OPEN",
          },
        ]}
        saving={false}
        onSaveEdits={vi.fn().mockResolvedValue(undefined)}
        onAddItem={vi.fn().mockResolvedValue(undefined)}
        onRemoveItem={vi.fn().mockResolvedValue(undefined)}
        onAcknowledgeFlag={onAck}
      />
    );

    const row1 = screen.getByTestId("rx-row-rx-1");
    expect(within(row1).getByText("Blocking")).toBeInTheDocument();
    expect(within(row1).getByRole("alert")).toHaveTextContent("Medicine name is missing.");
    expect(within(row1).queryByRole("button", { name: /Reviewed/i })).not.toBeInTheDocument();

    const row2 = screen.getByTestId("rx-row-rx-2");
    const durationCell = row2.querySelector('[data-field-path="prescription[rx-2].duration"]') as HTMLElement;
    expect(within(durationCell).getByRole("alert")).toHaveTextContent("Course duration not stated.");

    fireEvent.click(within(durationCell).getByRole("button", { name: /Reviewed/i }));
    expect(onAck).toHaveBeenCalledWith("flag-rx-2-missing-duration");
  });

  it("SWR-TEST-045: saves inline manual edits, displays Doctor Edited provenance, converts comma/newline list inputs, and preserves last valid value on error or cancel", async () => {
    const onSaveRx = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("Validation error from backend"));

    const { rerender } = render(
      <PrescriptionCard
        items={[makeRxItem({ item_id: "rx-1", medicine_name: "Augmentin", duration: "5 days" })]}
        provenance={{ "prescription[rx-1].duration": "AI_EXTRACTED" }}
        flags={[]}
        saving={false}
        onSaveEdits={onSaveRx}
        onAddItem={vi.fn().mockResolvedValue(undefined)}
        onRemoveItem={vi.fn().mockResolvedValue(undefined)}
        onAcknowledgeFlag={vi.fn().mockResolvedValue(undefined)}
      />
    );

    // Edit duration -> Save succeeds
    fireEvent.click(screen.getByRole("button", { name: /Edit Duration for Augmentin/i }));
    const durationInput = screen.getByLabelText("Duration");
    fireEvent.change(durationInput, { target: { value: "3 days" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(onSaveRx).toHaveBeenCalledWith([
        { path: "prescription[rx-1].duration", value: "3 days" },
      ]);
    });

    // Simulate updated props with DOCTOR_EDITED provenance
    rerender(
      <PrescriptionCard
        items={[makeRxItem({ item_id: "rx-1", medicine_name: "Augmentin", duration: "3 days" })]}
        provenance={{ "prescription[rx-1].duration": "DOCTOR_EDITED" }}
        flags={[]}
        saving={false}
        onSaveEdits={onSaveRx}
        onAddItem={vi.fn().mockResolvedValue(undefined)}
        onRemoveItem={vi.fn().mockResolvedValue(undefined)}
        onAcknowledgeFlag={vi.fn().mockResolvedValue(undefined)}
      />
    );

    const durationCell = document.querySelector('[data-field-path="prescription[rx-1].duration"]') as HTMLElement;
    expect(within(durationCell).getByText("Doctor Edited")).toBeInTheDocument();
    expect(within(durationCell).getByText("3 days")).toBeInTheDocument();

    // Attempt edit that fails -> inline error shown, cancel restores last valid value "3 days"
    fireEvent.click(screen.getByRole("button", { name: /Edit Duration for Augmentin/i }));
    const failedInput = screen.getByLabelText("Duration");
    fireEvent.change(failedInput, { target: { value: "bad input" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(within(durationCell).getByRole("alert")).toHaveTextContent("Validation error from backend");
    });

    fireEvent.click(within(durationCell).getByRole("button", { name: /Cancel/i }));
    expect(within(durationCell).getByText("3 days")).toBeInTheDocument();

    // Test SymptomsCard comma/newline conversion to string[]
    const onSaveSymptoms = vi.fn().mockResolvedValue(undefined);
    render(
      <SymptomsCard
        data={{
          symptoms: ["Fever"],
          symptom_duration: "3 days",
          clinical_findings: [],
          vitals_stated: null,
          diagnosis_stated: null,
          other_observations: [],
        }}
        provenance={{}}
        flags={[]}
        saving={false}
        onSaveEdits={onSaveSymptoms}
        onAcknowledgeFlag={vi.fn().mockResolvedValue(undefined)}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Edit Symptoms/i }));
    const symptomsInput = screen.getByLabelText("Symptoms");
    fireEvent.change(symptomsInput, { target: { value: "Fever, Dry cough\nNo chest pain" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(onSaveSymptoms).toHaveBeenCalledWith([
        {
          path: "symptoms_and_findings.symptoms",
          value: ["Fever", "Dry cough", "No chest pain"],
        },
      ]);
    });
  });

  it("SWR-TEST-050, SWR-TEST-051 & SWR-TEST-052: displays confidence/candidate-unavailable disclosures and never fabricates numeric % or top-2 matches", () => {
    const { container } = render(
      <PrescriptionCard
        items={[makeRxItem({ item_id: "rx-1", medicine_name: "Dolo" })]}
        provenance={{}}
        flags={[
          {
            flag_id: "flag-rx-1-confidence-unavailable",
            field_path: "prescription[rx-1].medicine_name",
            card: "prescription",
            severity: "AMBER_REVIEW",
            reason: "CONFIDENCE_UNAVAILABLE",
            message: "Verify 'Dolo' manually: provider confidence score and top-2 drug candidate catalogue are unavailable.",
            blocking: false,
            resolution: "OPEN",
          },
        ]}
        saving={false}
        onSaveEdits={vi.fn().mockResolvedValue(undefined)}
        onAddItem={vi.fn().mockResolvedValue(undefined)}
        onRemoveItem={vi.fn().mockResolvedValue(undefined)}
        onAcknowledgeFlag={vi.fn().mockResolvedValue(undefined)}
      />
    );

    expect(screen.getAllByText(/Confidence unavailable — verify manually/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Candidate matching unavailable — verify manually/i)).toBeInTheDocument();

    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\b\d{1,3}%\s*(confidence|match)?/i);
    expect(container.querySelector("select")).toBeNull();
  });

  it("supports adding and removing prescription items cleanly with medicine_name validation", async () => {
    const onAdd = vi.fn().mockResolvedValue(undefined);
    const onRemove = vi.fn().mockResolvedValue(undefined);

    render(
      <PrescriptionCard
        items={[makeRxItem({ item_id: "rx-1", medicine_name: "Dolo" })]}
        provenance={{}}
        flags={[]}
        saving={false}
        onSaveEdits={vi.fn().mockResolvedValue(undefined)}
        onAddItem={onAdd}
        onRemoveItem={onRemove}
        onAcknowledgeFlag={vi.fn().mockResolvedValue(undefined)}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Add Medicine/i }));
    // Empty submit shows validation alert and does not call onAdd
    fireEvent.click(screen.getByRole("button", { name: /Save Medicine/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Medicine name is required/i);
    expect(onAdd).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Medicine Name"), { target: { value: "Pan-D" } });
    fireEvent.change(screen.getByLabelText("Duration"), { target: { value: "5 days" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Medicine/i }));

    await waitFor(() => {
      expect(onAdd).toHaveBeenCalledWith({
        medicine_name: "Pan-D",
        strength: null,
        dose: null,
        route: null,
        frequency: null,
        duration: "5 days",
        instructions: null,
        source_text: "Manually added by doctor",
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /Remove Dolo/i }));
    expect(onRemove).toHaveBeenCalledWith("rx-1");
  });
});
