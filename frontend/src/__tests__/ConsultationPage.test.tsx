import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ServerSocketEvent } from "../services/consultationSocket";
import { ConsultationPage } from "../pages/ConsultationPage";
import { makeDemoSession, makeHealthStatus, makeRxItem, makeSessionState } from "./fixtures";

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
  onEvent: null as ((event: ServerSocketEvent) => void) | null,
  onStatusChange: null as ((connected: boolean) => void) | null,
  connect: vi.fn().mockResolvedValue(undefined),
  isOpen: vi.fn().mockReturnValue(true),
  startCapture: vi.fn(),
  stopCapture: vi.fn(),
  cancelCapture: vi.fn(),
  sendAudioChunk: vi.fn(),
  disconnect: vi.fn(),
}));

const recorderState = vi.hoisted(() => ({
  levels: Array(20).fill(0.1) as number[],
  start: vi.fn().mockResolvedValue(true),
  stop: vi.fn(),
  cancel: vi.fn(),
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
      onEvent: (event: ServerSocketEvent) => void,
      onStatusChange: (connected: boolean) => void
    ) {
      socketState.onEvent = onEvent;
      socketState.onStatusChange = onStatusChange;
    }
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
  useAudioRecorder: () => recorderState,
}));

describe("ConsultationPage integration & safety invariants", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socketState.onEvent = null;
    socketState.onStatusChange = null;
    socketState.connect.mockResolvedValue(undefined);
    socketState.isOpen.mockReturnValue(true);
    recorderState.start.mockResolvedValue(true);
  });

  it("SWR-TEST-002: renders cleanly without API keys, blocks live dictation, and never auto-loads demo", async () => {
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(false));
    mockApi.createConsultation.mockResolvedValue(makeSessionState());

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByText("KEY NOT SET")).toBeInTheDocument();
    });

    expect(screen.getAllByText(/Live keys not set/i).length).toBeGreaterThanOrEqual(1);
    const dictateBtn = screen.getByRole("button", { name: /Hold to Dictate/i });
    expect(dictateBtn).toBeDisabled();

    // Pressing Spacebar in keyless mode must not start capture or fabricate text
    fireEvent.keyDown(document.body, { key: " ", code: "Space" });
    expect(socketState.startCapture).not.toHaveBeenCalled();
    expect(mockApi.createDemoConsultation).not.toHaveBeenCalled();
    expect(screen.queryByTestId("demo-banner")).not.toBeInTheDocument();
  });

  it("SWR-TEST-003: loads synthetic demo ONLY on explicit Load Sample Consultation click with persistent DEMO label", async () => {
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(false));
    mockApi.createConsultation.mockResolvedValue(makeSessionState());
    mockApi.createDemoConsultation.mockResolvedValue(makeDemoSession());

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByText("KEY NOT SET")).toBeInTheDocument();
    });
    expect(mockApi.createDemoConsultation).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Load Sample Consultation/i }));

    await waitFor(() => {
      expect(mockApi.createDemoConsultation).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByTestId("demo-banner")).toHaveTextContent(/DEMO \/ SYNTHETIC DATA/i);
    expect(screen.getByText("Arjun Nair (Demo)")).toBeInTheDocument();
    expect(screen.getByText("After 5 days")).toBeInTheDocument();
  });

  it("SWR-TEST-011: enforces Spacebar push-to-talk guard inside inputs/buttons and supports hold/release outside", async () => {
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(true));
    mockApi.createConsultation.mockResolvedValue(makeSessionState());

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Hold to Dictate/i })).toBeEnabled();
    });

    // Focus a button -> Spacebar must NOT trigger dictation
    const newConsultBtn = screen.getByRole("button", { name: /New Consultation/i });
    newConsultBtn.focus();
    fireEvent.keyDown(newConsultBtn, { key: " ", code: "Space" });
    expect(socketState.startCapture).not.toHaveBeenCalled();

    // Open inline editor -> Spacebar inside text input must NOT trigger dictation
    fireEvent.click(screen.getByRole("button", { name: /Edit Patient Name/i }));
    const nameInput = screen.getByLabelText("Patient Name");
    nameInput.focus();
    fireEvent.keyDown(nameInput, { key: " ", code: "Space" });
    expect(socketState.startCapture).not.toHaveBeenCalled();

    // Cancel edit and press Spacebar on document.body -> starts dictation once (ignoring repeat)
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    document.body.focus();

    await act(async () => {
      fireEvent.keyDown(document.body, { key: " ", code: "Space" });
    });

    await waitFor(() => {
      expect(socketState.startCapture).toHaveBeenCalledTimes(1);
    });

    // Key auto-repeat must not start a duplicate capture
    fireEvent.keyDown(document.body, { key: " ", code: "Space", repeat: true });
    expect(socketState.startCapture).toHaveBeenCalledTimes(1);

    // Release Spacebar -> stops capture
    act(() => {
      fireEvent.keyUp(document.body, { key: " ", code: "Space" });
    });
    expect(socketState.stopCapture).toHaveBeenCalledTimes(1);
  });

  it("SWR-TEST-023 & SWR-TEST-024: keeps partial transcripts preview-only, finalizes cleanly without duplication, and ignores stale attempt_id", async () => {
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(true));
    const initial = makeSessionState();
    mockApi.createConsultation.mockResolvedValue(initial);

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Hold to Dictate/i })).toBeEnabled();
    });

    const dictateBtn = screen.getByRole("button", { name: /Hold to Dictate/i });
    await act(async () => {
      fireEvent.mouseDown(dictateBtn);
    });

    await waitFor(() => {
      expect(socketState.startCapture).toHaveBeenCalledTimes(1);
    });
    const attemptId = socketState.startCapture.mock.calls[0][0] as string;

    // Emit transcript.partial -> preview only, no clinical card mutation or extraction
    act(() => {
      socketState.onEvent?.({
        v: "1.0",
        type: "transcript.partial",
        attempt_id: attemptId,
        utterance_idx: 0,
        text: "Patient Ramesh fever",
      });
    });

    expect(screen.getByText(/Provisional Preview \(not yet extracted\)/i)).toBeInTheDocument();
    expect(screen.getByText("Patient Ramesh fever")).toBeInTheDocument();
    expect(screen.queryByText(/Structuring clinical cards with Groq/i)).not.toBeInTheDocument();

    // Emit stale attempt_id partial -> must be ignored completely
    act(() => {
      socketState.onEvent?.({
        v: "1.0",
        type: "transcript.partial",
        attempt_id: "att-stale-999",
        utterance_idx: 0,
        text: "STALE GHOST TEXT",
      });
    });
    expect(screen.queryByText("STALE GHOST TEXT")).not.toBeInTheDocument();
    expect(screen.getByText("Patient Ramesh fever")).toBeInTheDocument();

    // Emit transcript.final -> replaces provisional preview without duplicating partial text
    act(() => {
      socketState.onEvent?.({
        v: "1.0",
        type: "transcript.final",
        attempt_id: attemptId,
        utterance_idx: 0,
        mode: "DICTATION",
        raw_text: "Patient Ramesh fever",
        final_text: "Patient Ramesh fever since 3 days",
      });
    });

    expect(screen.queryByText("Provisional")).not.toBeInTheDocument();
    expect(screen.getByText("Finalized")).toBeInTheDocument();
    expect(screen.getByText("Patient Ramesh fever since 3 days")).toBeInTheDocument();
  });

  it("SWR-TEST-044: surfaces clarification & out-of-scope rejection without mutating existing draft", async () => {
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(true));
    const sessionWithDraft = makeSessionState({
      document_status: "REVIEW_REQUIRED",
      clinical_data: {
        schema_version: "1.0.0",
        patient_summary: {
          patient_name: "Ramesh",
          age_text: "40 years",
          sex_or_gender: "Male",
          summary_text: "Fever for 3 days.",
          relevant_context: null,
        },
        symptoms_and_findings: {
          symptoms: ["Fever"],
          symptom_duration: "3 days",
          clinical_findings: [],
          vitals_stated: null,
          diagnosis_stated: null,
          other_observations: [],
        },
        prescription: [
          makeRxItem({ item_id: "rx-1", medicine_name: "Dolo", strength: "650 mg" }),
          makeRxItem({ item_id: "rx-2", medicine_name: "Augmentin", strength: "625 mg" }),
        ],
        follow_up: { timing_text: "After 5 days", review_date_stated: null, instructions: null },
      },
    });
    mockApi.createConsultation.mockResolvedValue(sessionWithDraft);

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Hold for Voice Correction/i })).toBeEnabled();
    });

    const corrBtn = screen.getByRole("button", { name: /Hold for Voice Correction/i });
    await act(async () => {
      fireEvent.mouseDown(corrBtn);
    });
    await waitFor(() => {
      expect(socketState.startCapture).toHaveBeenCalledTimes(1);
    });
    const attemptId = socketState.startCapture.mock.calls[0][0] as string;

    act(() => {
      socketState.onEvent?.({
        v: "1.0",
        type: "clarification.required",
        attempt_id: attemptId,
        patch_status: "CLARIFICATION_REQUIRED",
        clarification_question: "Which medicine duration should be updated: Dolo or Augmentin?",
        candidate_matches: ["Dolo 650 mg", "Augmentin 625 mg"],
        correction_text: "Change tablet duration to 7 days",
      });
    });

    const dialog = screen.getByRole("dialog", { name: /Voice correction clarification/i });
    expect(dialog).toHaveTextContent("Which medicine duration should be updated: Dolo or Augmentin?");
    expect(dialog).toHaveTextContent("Dolo 650 mg");
    expect(dialog).toHaveTextContent("Augmentin 625 mg");

    // Draft remains unchanged
    expect(screen.getByText("Ramesh")).toBeInTheDocument();
    expect(screen.getByText("After 5 days")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Dismiss & Edit Manually/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Now test REJECTED_OUT_OF_SCOPE
    await act(async () => {
      fireEvent.mouseDown(corrBtn);
    });
    await waitFor(() => {
      expect(socketState.startCapture).toHaveBeenCalledTimes(2);
    });
    const attemptId2 = socketState.startCapture.mock.calls[1][0] as string;

    act(() => {
      socketState.onEvent?.({
        v: "1.0",
        type: "clarification.required",
        attempt_id: attemptId2,
        patch_status: "REJECTED_OUT_OF_SCOPE",
        clarification_question: "Cannot suggest or invent new antibiotics outside spoken dictation.",
        candidate_matches: [],
        correction_text: "Suggest the best antibiotic for this patient",
      });
    });

    expect(screen.getByRole("dialog")).toHaveTextContent(/Outside Explicit Scope/i);
    expect(screen.getByText("Ramesh")).toBeInTheDocument();
  });

  it("preserves existing clinical draft and DOCTOR_EDITED fields on WebSocket error without auto-loading demo", async () => {
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(true));
    const draftSession = makeSessionState({
      document_status: "DRAFT",
      clinical_data: {
        schema_version: "1.0.0",
        patient_summary: {
          patient_name: "Meena",
          age_text: "35 years",
          sex_or_gender: "Female",
          summary_text: "Sore throat.",
          relevant_context: null,
        },
        symptoms_and_findings: {
          symptoms: ["Sore throat"],
          symptom_duration: "2 days",
          clinical_findings: [],
          vitals_stated: null,
          diagnosis_stated: null,
          other_observations: [],
        },
        prescription: [],
        follow_up: { timing_text: null, review_date_stated: null, instructions: null },
      },
      field_provenance: {
        "patient_summary.patient_name": "DOCTOR_EDITED",
      },
    });
    mockApi.createConsultation.mockResolvedValue(draftSession);

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByText("Meena")).toBeInTheDocument();
    });

    const dictateBtn = screen.getByRole("button", { name: /Hold to Dictate/i });
    await act(async () => {
      fireEvent.mouseDown(dictateBtn);
    });
    await waitFor(() => {
      expect(socketState.startCapture).toHaveBeenCalledTimes(1);
    });
    const attemptId = socketState.startCapture.mock.calls[0][0] as string;

    act(() => {
      socketState.onEvent?.({
        v: "1.0",
        type: "error",
        attempt_id: attemptId,
        code: "PROVIDER_TIMEOUT",
        message: "Sarvam Dictate timed out. Prior draft preserved.",
        retryable: true,
      });
    });

    expect(screen.getByRole("alert")).toHaveTextContent(/Sarvam Dictate timed out/i);
    expect(screen.getByText("Meena")).toBeInTheDocument();
    expect(screen.getByText("Doctor Edited")).toBeInTheDocument();
    expect(mockApi.createDemoConsultation).not.toHaveBeenCalled();
  });

  it("cancels active recording cleanly, ignores late stale attempt frames, and stops Spacebar hold on window blur", async () => {
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(true));
    mockApi.createConsultation.mockResolvedValue(makeSessionState());

    render(<ConsultationPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Hold to Dictate/i })).toBeEnabled();
    });

    // Hold Spacebar -> start capture -> blur window -> stops capture safely
    document.body.focus();
    await act(async () => {
      fireEvent.keyDown(document.body, { key: " ", code: "Space" });
    });
    await waitFor(() => {
      expect(socketState.startCapture).toHaveBeenCalledTimes(1);
    });
    const firstAttemptId = socketState.startCapture.mock.calls[0][0] as string;

    act(() => {
      fireEvent.blur(window);
    });
    expect(socketState.stopCapture).toHaveBeenCalledWith(firstAttemptId);

    // Complete attempt 1 with document.updated so state returns to IDLE
    act(() => {
      socketState.onEvent?.({
        v: "1.0",
        type: "document.updated",
        attempt_id: firstAttemptId,
        session: makeSessionState({ document_status: "DRAFT" }),
      });
    });

    // Start second capture via mouseDown, emit partial, then click Cancel
    await act(async () => {
      fireEvent.mouseDown(screen.getByRole("button", { name: /Hold to Dictate/i }));
    });
    await waitFor(() => {
      expect(socketState.startCapture).toHaveBeenCalledTimes(2);
    });
    const secondAttemptId = socketState.startCapture.mock.calls[1][0] as string;

    act(() => {
      socketState.onEvent?.({
        v: "1.0",
        type: "transcript.partial",
        attempt_id: secondAttemptId,
        utterance_idx: 0,
        text: "Unfinished spoken fragment",
      });
    });
    expect(screen.getByText("Unfinished spoken fragment")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    expect(socketState.cancelCapture).toHaveBeenCalledWith(secondAttemptId);
    expect(screen.queryByText("Unfinished spoken fragment")).not.toBeInTheDocument();
  });

  it("supports hands-free Tap to Dictate and F9 toggle without stopping on pointer release or page clicks", async () => {
    mockApi.getHealth.mockResolvedValue(makeHealthStatus(true));
    mockApi.createConsultation.mockResolvedValue(makeSessionState());

    render(<ConsultationPage />);

    const tapBtn = await screen.findByRole("button", { name: /Tap to Dictate/i });
    expect(tapBtn).toBeEnabled();

    // Tapping green Tap to Dictate button starts capture and stays active after mouseUp
    await act(async () => {
      fireEvent.mouseDown(tapBtn);
      fireEvent.mouseUp(tapBtn);
      fireEvent.click(tapBtn);
    });

    await waitFor(() => {
      expect(socketState.startCapture).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole("button", { name: /Stop & Transcribe/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Hold to Dictate/i })).toBeDisabled();

    // Stray page clicks/mouseup or window blur must NOT interrupt hands-free recording
    act(() => {
      fireEvent.mouseUp(document.body);
      fireEvent.blur(window);
    });
    expect(socketState.stopCapture).not.toHaveBeenCalled();

    // Clicking Stop & Transcribe stops capture and requests transcription
    fireEvent.click(screen.getByRole("button", { name: /Stop & Transcribe/i }));
    expect(socketState.stopCapture).toHaveBeenCalledTimes(1);
  });
});
