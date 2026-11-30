import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ConfirmPrintActions } from "../components/ConfirmPrintActions";
import { ConsultationPage } from "../pages/ConsultationPage";
import { makeDemoSession, makeHealthStatus, makeRxItem, makeSessionState } from "./fixtures";
import type { ServerSocketEvent } from "../services/consultationSocket";

const mockApi = vi.hoisted(() => ({
  getHealth: vi.fn(),
  createConsultation: vi.fn(),
  createDemoConsultation: vi.fn(),
  getDocument: vi.fn(),
  patchDocument: vi.fn(),
  acknowledgeFlag: vi.fn(),
  confirmDocument: vi.fn(),
}));

const socketState = vi.hoisted(() => ({
  connect: vi.fn().mockResolvedValue(undefined),
  isOpen: vi.fn().mockReturnValue(true),
  startCapture: vi.fn(),
  stopCapture: vi.fn(),
  cancelCapture: vi.fn(),
  sendAudioChunk: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock("../services/consultationApi", () => ({
  ApiClientError: class ApiClientError extends Error {
    code: string;
    retryable: boolean;
    constructor(code: string, message: string, retryable = false) {
      super(message);
      this.code = code;
      this.retryable = retryable;
    }
  },
  consultationApi: mockApi,
}));

vi.mock("../services/consultationSocket", () => ({
  ConsultationSocket: class MockConsultationSocket {
    constructor(
      _onEvent: (event: ServerSocketEvent) => void,
      _onStatusChange: (connected: boolean) => void
    ) {}
    connect = socketState.connect;
    isOpen = socketState.isOpen;
    startCapture = socketState.startCapture;
    stopCapture = socketState.stopCapture;
    cancelCapture = socketState.cancelCapture;
    sendAudioChunk = socketState.sendAudioChunk;
    disconnect = socketState.disconnect;
  },
}));

vi.mock("../hooks/useAudioRecorder", () => ({
  useAudioRecorder: () => ({
    levels: Array(20).fill(0.1),
    start: vi.fn().mockResolvedValue(true),
    stop: vi.fn(),
    cancel: vi.fn(),
  }),
}));

describe("Confirmation gating, stale snapshot protection, Readback & Print isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socketState.connect.mockResolvedValue(undefined);
    window.print = vi.fn();
  });

  it("SWR-TEST-053: blocks confirmation when blocking flags are open and requires amber acknowledgement checkbox when amber flags are open", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    const blockingSession = makeSessionState({
      document_status: "REVIEW_REQUIRED",
      review_flags: [
        {
          flag_id: "flag-rx-1-missing-medicine",
          field_path: "prescription[rx-1].medicine_name",
          card: "prescription",
          severity: "BLOCKING",
          reason: "MISSING_MEDICINE_NAME",
          message: "Medicine name missing.",
          blocking: true,
          resolution: "OPEN",
        },
      ],
    });

    const { rerender } = render(
      <ConfirmPrintActions
        session={blockingSession}
        saving={false}
        readbackEnabled={false}
        readbackSupported={true}
        isSpeaking={false}
        onToggleReadback={vi.fn()}
        onSpeakSummary={vi.fn()}
        onStopReadback={vi.fn()}
        onConfirm={onConfirm}
        onPrint={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: /Confirm Consultation/i })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(/Confirmation blocked/i);

    const amberSession = makeSessionState({
      document_status: "REVIEW_REQUIRED",
      review_flags: [
        {
          flag_id: "flag-rx-1-missing-duration",
          field_path: "prescription[rx-1].duration",
          card: "prescription",
          severity: "AMBER_REVIEW",
          reason: "MISSING_DURATION",
          message: "Duration not stated.",
          blocking: false,
          resolution: "OPEN",
        },
      ],
    });

    rerender(
      <ConfirmPrintActions
        session={amberSession}
        saving={false}
        readbackEnabled={false}
        readbackSupported={true}
        isSpeaking={false}
        onToggleReadback={vi.fn()}
        onSpeakSummary={vi.fn()}
        onStopReadback={vi.fn()}
        onConfirm={onConfirm}
        onPrint={vi.fn()}
      />
    );

    const confirmBtn = screen.getByRole("button", { name: /Confirm Consultation/i });
    expect(confirmBtn).toBeDisabled();

    const ackBox = screen.getByRole("checkbox", { name: /manually reviewed all 1 amber/i });
    fireEvent.click(ackBox);
    expect(confirmBtn).toBeEnabled();

    fireEvent.click(confirmBtn);
    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith(true);
    });
  });

  it("SWR-TEST-054, SWR-TEST-055, SWR-TEST-062 & SWR-TEST-063: confirms snapshot, enables confirmed-only print, disables print on stale modification, and separates .no-print from .print-sheet", async () => {
    const draft = makeSessionState({
      session_id: "sess-confirm",
      document_status: "REVIEW_REQUIRED",
      clinical_data: {
        schema_version: "1.0.0",
        patient_summary: {
          patient_name: "Kiran",
          age_text: "29 years",
          sex_or_gender: "Female",
          summary_text: "Mild fever.",
          relevant_context: null,
        },
        symptoms_and_findings: {
          symptoms: ["Fever"],
          symptom_duration: "2 days",
          clinical_findings: [],
          vitals_stated: null,
          diagnosis_stated: null,
          other_observations: [],
        },
        prescription: [makeRxItem({ item_id: "rx-1", medicine_name: "Paracetamol", duration: "3 days" })],
        follow_up: { timing_text: "After 3 days", review_date_stated: null, instructions: null },
      },
      review_flags: [
        {
          flag_id: "flag-rx-1-confidence-unavailable",
          field_path: "prescription[rx-1].medicine_name",
          card: "prescription",
          severity: "AMBER_REVIEW",
          reason: "CONFIDENCE_UNAVAILABLE",
          message: "Verify Paracetamol manually.",
          blocking: false,
          resolution: "OPEN",
        },
      ],
    });

    const confirmedState = makeSessionState({
      ...draft,
      document_status: "CONFIRMED",
      review_flags: draft.review_flags.map((f) => ({ ...f, resolution: "ACKNOWLEDGED" as const })),
      confirmed_snapshot: {
        schema_version: "1.0.0",
        mode: "LIVE",
        confirmed_at: "2026-11-30T09:00:00Z",
        clinical_data: draft.clinical_data,
      },
      confirmed_snapshot_stale: false,
    });

    const modifiedStaleState = makeSessionState({
      ...confirmedState,
      document_status: "MODIFIED_AFTER_CONFIRMATION",
      confirmed_snapshot_stale: true,
      clinical_data: {
        ...confirmedState.clinical_data,
        follow_up: { timing_text: "After 7 days", review_date_stated: null, instructions: null },
      },
    });

    mockApi.getHealth.mockResolvedValue(makeHealthStatus(true));
    mockApi.createConsultation.mockResolvedValue(draft);
    mockApi.confirmDocument.mockResolvedValue(confirmedState);
    mockApi.patchDocument.mockResolvedValue(modifiedStaleState);

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByText("Kiran")).toBeInTheDocument();
    });

    // SWR-TEST-063: Before confirmation, Print button is disabled & .print-sheet shows unconfirmed notice
    const printBtn = screen.getByRole("button", { name: /Print Confirmed Document/i });
    expect(printBtn).toBeDisabled();
    const printSheet = document.querySelector(".print-sheet") as HTMLElement;
    expect(printSheet).toHaveTextContent(/UNCONFIRMED DRAFT/i);
    expect(printSheet).not.toHaveTextContent("Paracetamol");

    // SWR-TEST-054: Acknowledge amber warning & confirm
    fireEvent.click(screen.getByRole("checkbox", { name: /manually reviewed/i }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm Consultation/i }));

    await waitFor(() => {
      expect(mockApi.confirmDocument).toHaveBeenCalledWith("sess-confirm", true);
    });

    // SWR-TEST-062: Print is enabled, .print-sheet renders confirmed snapshot, .no-print wraps interactive controls
    expect(printBtn).toBeEnabled();
    expect(printSheet).toHaveTextContent("SwaraRx — Confirmed Consultation Record");
    expect(printSheet).toHaveTextContent("Paracetamol");
    expect(printSheet).toHaveTextContent("After 3 days");
    expect(printBtn.closest(".no-print")).not.toBeNull();

    fireEvent.click(printBtn);
    expect(window.print).toHaveBeenCalledTimes(1);

    // SWR-TEST-055: Edit a field after confirmation -> MODIFIED_AFTER_CONFIRMATION disables Print & hides stale snapshot from print
    fireEvent.click(screen.getByRole("button", { name: /Edit Follow-up Timing/i }));
    const timingInput = screen.getByLabelText("Follow-up Timing");
    fireEvent.change(timingInput, { target: { value: "After 7 days" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Modified after confirmation/i);
    });
    expect(screen.getByRole("button", { name: /Print Confirmed Document/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Re-confirm Consultation/i })).toBeInTheDocument();
    expect(printSheet).toHaveTextContent(/UNCONFIRMED DRAFT/i);
  });

  it("SWR-TEST-060 & SWR-TEST-061: keeps readback off by default, never auto-plays, speaks only on explicit button click, and falls back gracefully when speechSynthesis is missing", async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();

    class MockUtterance {
      text: string;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { speak: speakMock, cancel: cancelMock },
    });
    Object.defineProperty(globalThis, "SpeechSynthesisUtterance", {
      configurable: true,
      value: MockUtterance,
    });

    const demo = makeDemoSession();
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(false));
    mockApi.createConsultation.mockResolvedValue(demo);

    const { unmount } = render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByText("Arjun Nair (Demo)")).toBeInTheDocument();
    });

    // SWR-TEST-060: Off by default and zero auto-playback
    const readbackToggle = screen.getByRole("checkbox", {
      name: /Optional audio readback \(off by default\)/i,
    });
    expect(readbackToggle).not.toBeChecked();
    expect(speakMock).not.toHaveBeenCalled();

    // Toggling on alone still does NOT auto-play
    fireEvent.click(readbackToggle);
    expect(speakMock).not.toHaveBeenCalled();

    // Explicit click speaks summary
    fireEvent.click(screen.getByRole("button", { name: /Speak Approved Summary/i }));
    expect(speakMock).toHaveBeenCalledTimes(1);

    unmount();

    // Missing speechSynthesis fallback
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: undefined,
    });

    render(<ConsultationPage />);
    await waitFor(() => {
      expect(screen.getByText("Arjun Nair (Demo)")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("checkbox", { name: /Optional audio readback \(off by default\)/i })
    );
    expect(
      screen.getByText(/Browser voice readback is unavailable in this environment/i)
    ).toBeInTheDocument();
  });

  it("SWR-TEST-072: displays visible DEMO watermark in both screen UI and confirmed print sheet", async () => {
    const demoDraft = makeDemoSession();
    const demoConfirmed = {
      ...demoDraft,
      document_status: "CONFIRMED" as const,
      review_flags: [],
      confirmed_snapshot: {
        schema_version: "1.0.0",
        mode: "DEMO" as const,
        confirmed_at: "2026-11-30T09:10:00Z",
        clinical_data: demoDraft.clinical_data,
      },
      confirmed_snapshot_stale: false,
    };

    mockApi.getHealth.mockResolvedValue(makeHealthStatus(false));
    mockApi.createConsultation.mockResolvedValue(makeSessionState());
    mockApi.createDemoConsultation.mockResolvedValue(demoDraft);
    mockApi.confirmDocument.mockResolvedValue(demoConfirmed);

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Load Sample Consultation/i })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /Load Sample Consultation/i }));
    await waitFor(() => {
      expect(screen.getByTestId("demo-banner")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("checkbox", { name: /manually reviewed/i }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm Consultation/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Print Confirmed Document/i })).toBeEnabled();
    });

    const printSheet = document.querySelector(".print-sheet") as HTMLElement;
    const watermark = printSheet.querySelector(".print-demo-watermark");
    expect(watermark).not.toBeNull();
    expect(watermark).toHaveTextContent(/DEMO \/ SYNTHETIC DATA/i);
  });
});
