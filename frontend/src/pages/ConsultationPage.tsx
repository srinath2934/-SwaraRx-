import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  FileText,
  FlaskConical,
  HelpCircle,
  PictureInPicture2,
  RefreshCw,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type {
  CaptureState,
  ClarificationPrompt,
  DocumentStatus,
  HealthStatus,
  ManualEditItem,
  NewPrescriptionPayload,
  ReviewFlag,
  SessionDocumentState,
} from "../types/consultation";
import { ApiClientError, consultationApi } from "../services/consultationApi";
import { ConsultationSocket, type ServerSocketEvent } from "../services/consultationSocket";
import { useAudioRecorder } from "../hooks/useAudioRecorder";
import { formatClinicalNotepadText } from "../utils/formatClinicalNote";
import { SpeakButton } from "../components/SpeakButton";
import { Waveform } from "../components/Waveform";
import { TranscriptPreview } from "../components/TranscriptPreview";
import { PatientSummaryCard } from "../components/PatientSummaryCard";
import { SymptomsCard } from "../components/SymptomsCard";
import { PrescriptionCard } from "../components/PrescriptionCard";
import { FollowUpCard } from "../components/FollowUpCard";
import { ConfirmPrintActions } from "../components/ConfirmPrintActions";

const BUSY_STATES: ReadonlySet<CaptureState> = new Set([
  "PERMISSION_REQUESTED",
  "FINALIZING",
  "EXTRACTING",
  "CORRECTING",
]);

function createAttemptId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `att-${crypto.randomUUID()}`;
  }
  return `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isSpacebarGuarded(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    tag === "BUTTON" ||
    tag === "A"
  ) {
    return true;
  }
  if (target.isContentEditable) return true;
  return (
    target.closest(
      'input, textarea, select, button, a, [contenteditable="true"], [contenteditable=""], [contenteditable], [role="dialog"], [role="alertdialog"], [role="textbox"], [role="combobox"]'
    ) !== null
  );
}

function formatDocumentStatus(status: DocumentStatus): string {
  return status.replace(/_/g, " ");
}

function cardFlags(flags: ReviewFlag[], card: ReviewFlag["card"]): ReviewFlag[] {
  return flags.filter((f) => f.card === card);
}

export function ConsultationPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [session, setSession] = useState<SessionDocumentState | null>(null);
  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const [captureState, setCaptureState] = useState<CaptureState>("IDLE");
  const [captureMode, setCaptureMode] = useState<"DICTATION" | "CORRECTION">("DICTATION");
  const [provisionalText, setProvisionalText] = useState<string>("");
  const [clarification, setClarification] = useState<ClarificationPrompt | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const [readbackEnabled, setReadbackEnabled] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [autoCopyEnabled, setAutoCopyEnabled] = useState<boolean>(true);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);
  const autoCopyRef = useRef<boolean>(autoCopyEnabled);
  autoCopyRef.current = autoCopyEnabled;

  const liveConfigured = Boolean(
    health?.providers.sarvam_configured && health?.providers.groq_configured
  );

  const readbackSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    Boolean(window.speechSynthesis) &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const socketRef = useRef<ConsultationSocket | null>(null);
  const activeAttemptIdRef = useRef<string | null>(null);
  const spaceHoldRef = useRef<boolean>(false);
  const holdReleasedEarlyRef = useRef<boolean>(false);

  const sessionRef = useRef<SessionDocumentState | null>(session);
  sessionRef.current = session;

  const captureStateRef = useRef<CaptureState>(captureState);
  captureStateRef.current = captureState;

  const liveConfiguredRef = useRef<boolean>(liveConfigured);
  liveConfiguredRef.current = liveConfigured;

  const clarificationRef = useRef<ClarificationPrompt | null>(clarification);
  clarificationRef.current = clarification;

  const handleAudioChunk = useCallback((pcm16Buffer: ArrayBuffer) => {
    socketRef.current?.sendAudioChunk(pcm16Buffer);
  }, []);

  const handleDeviceError = useCallback((message: string) => {
    activeAttemptIdRef.current = null;
    setProvisionalText("");
    setErrorMessage(message);
    setCaptureState("ERROR");
  }, []);

  const recorder = useAudioRecorder({
    onAudioChunk: handleAudioChunk,
    onDeviceError: handleDeviceError,
  });

  const recorderStartRef = useRef(recorder.start);
  recorderStartRef.current = recorder.start;
  const recorderStopRef = useRef(recorder.stop);
  recorderStopRef.current = recorder.stop;
  const recorderCancelRef = useRef(recorder.cancel);
  recorderCancelRef.current = recorder.cancel;

  const handleSocketEvent = useCallback((event: ServerSocketEvent) => {
    if (event.type === "pong") {
      return;
    }

    if (event.type === "session.ready") {
      setWsConnected(true);
      setHealth((prev) => ({
        service: prev?.service ?? "swararx-backend",
        process_status: prev?.process_status ?? "ok",
        storage: prev?.storage ?? "in_memory",
        providers: {
          sarvam_configured: event.sarvam_configured,
          groq_configured: event.groq_configured,
          sarvam_model: prev?.providers.sarvam_model ?? "dictate-v1",
          groq_model: prev?.providers.groq_model ?? "openai/gpt-oss-20b",
        },
      }));
      setSession((prev) => {
        if (!prev || prev.session_id !== event.session_id) return prev;
        if (prev.document_status === "EMPTY" && prev.transcript.turns.length === 0) {
          return event.session;
        }
        return prev;
      });
      return;
    }

    if (event.type === "error") {
      if (event.attempt_id && event.attempt_id !== activeAttemptIdRef.current) {
        return;
      }
      activeAttemptIdRef.current = null;
      setProvisionalText("");
      setErrorMessage(event.message);
      setCaptureState("ERROR");
      return;
    }

    if (!event.attempt_id || event.attempt_id !== activeAttemptIdRef.current) {
      return;
    }

    switch (event.type) {
      case "recording.state": {
        if (event.state === "RECORDING") {
          setCaptureState("RECORDING");
        } else if (event.state === "FINALIZING") {
          setCaptureState("FINALIZING");
        } else if (event.state === "CANCELLED") {
          activeAttemptIdRef.current = null;
          setProvisionalText("");
          setCaptureState("IDLE");
        } else if (event.state === "IDLE") {
          setCaptureState("IDLE");
        }
        break;
      }
      case "transcript.partial": {
        // Preview-only: never modifies clinical_data or triggers extraction.
        setProvisionalText(event.text);
        break;
      }
      case "transcript.final": {
        setProvisionalText("");
        if (autoCopyRef.current && event.final_text.trim() && navigator.clipboard?.writeText) {
          void navigator.clipboard
            .writeText(event.final_text.trim())
            .then(() => {
              setCopiedNotice("Copied to clipboard");
              setTimeout(() => setCopiedNotice(null), 2500);
            })
            .catch(() => undefined);
        }
        setSession((prev) => {
          if (!prev) return prev;
          const nextTurn = {
            attempt_id: event.attempt_id,
            utterance_idx: event.utterance_idx,
            kind: event.mode,
            raw_transcript: event.raw_text,
            final_transcript: event.final_text,
            status: "FINALIZED" as const,
          };
          const existingIdx = prev.transcript.turns.findIndex(
            (t) =>
              t.attempt_id === event.attempt_id &&
              t.utterance_idx === event.utterance_idx
          );
          const nextTurns =
            existingIdx >= 0
              ? prev.transcript.turns.map((t, idx) =>
                  idx === existingIdx ? nextTurn : t
                )
              : [...prev.transcript.turns, nextTurn];
          const combinedFinalText = nextTurns
            .filter((t) => t.status === "FINALIZED")
            .map((t) => t.final_transcript)
            .join(" ")
            .trim();
          return {
            ...prev,
            transcript: {
              turns: nextTurns,
              combined_final_text: combinedFinalText,
            },
          };
        });
        break;
      }
      case "extraction.started": {
        setCaptureState("EXTRACTING");
        break;
      }
      case "correction.started": {
        setCaptureState("CORRECTING");
        break;
      }
      case "document.updated": {
        activeAttemptIdRef.current = null;
        setProvisionalText("");
        setClarification(null);
        setErrorMessage(null);
        setSession(event.session);
        setCaptureState("IDLE");
        if (autoCopyRef.current && navigator.clipboard?.writeText) {
          const noteText = formatClinicalNotepadText(event.session);
          if (noteText) {
            void navigator.clipboard
              .writeText(noteText)
              .then(() => {
                setCopiedNotice("Clinical note copied");
                setTimeout(() => setCopiedNotice(null), 2500);
              })
              .catch(() => undefined);
          }
        }
        break;
      }
      case "clarification.required": {
        activeAttemptIdRef.current = null;
        setProvisionalText("");
        setClarification({
          attempt_id: event.attempt_id,
          patch_status: event.patch_status,
          clarification_question: event.clarification_question,
          candidate_matches: event.candidate_matches,
          correction_text: event.correction_text,
        });
        setCaptureState("IDLE");
        break;
      }
    }
  }, []);

  const handleSocketEventRef = useRef(handleSocketEvent);
  handleSocketEventRef.current = handleSocketEvent;

  const connectSessionSocket = useCallback((sessionId: string) => {
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    const socket = new ConsultationSocket(
      (event) => handleSocketEventRef.current(event),
      (connected) => {
        setWsConnected(connected);
        if (!connected && activeAttemptIdRef.current !== null) {
          activeAttemptIdRef.current = null;
          holdReleasedEarlyRef.current = false;
          spaceHoldRef.current = false;
          recorderCancelRef.current();
          setProvisionalText("");
          setErrorMessage(
            "Live dictation connection closed before completion. Existing draft preserved. Please retry."
          );
          setCaptureState("ERROR");
        }
      }
    );
    socketRef.current = socket;
    void socket.connect(sessionId).catch(() => {
      setWsConnected(false);
    });
  }, []);

  const resetTransientControls = useCallback(() => {
    activeAttemptIdRef.current = null;
    spaceHoldRef.current = false;
    recorderCancelRef.current();
    setProvisionalText("");
    setClarification(null);
    setErrorMessage(null);
    setCaptureState("IDLE");
    setCaptureMode("DICTATION");
    if (typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      setLoadingInitial(true);
      setStartupError(null);
      const [healthRes, sessionRes] = await Promise.allSettled([
        consultationApi.getHealth(),
        consultationApi.createConsultation(),
      ]);

      if (!active) return;

      if (healthRes.status === "fulfilled") {
        setHealth(healthRes.value);
      }
      if (sessionRes.status === "fulfilled") {
        setSession(sessionRes.value);
        connectSessionSocket(sessionRes.value.session_id);
      } else {
        const reason = sessionRes.reason;
        setStartupError(
          reason instanceof Error
            ? reason.message
            : "Unable to initialize consultation session."
        );
      }
      setLoadingInitial(false);
    }

    void bootstrap();

    return () => {
      active = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
      if (typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [connectSessionSocket]);

  const startHold = useCallback(async (mode: "DICTATION" | "CORRECTION") => {
    if (
      BUSY_STATES.has(captureStateRef.current) ||
      captureStateRef.current === "RECORDING"
    ) {
      return;
    }
    if (!liveConfiguredRef.current) {
      setErrorMessage(
        "Live keys not set. Configure SARVAM_API_KEY and GROQ_API_KEY for live dictation, or click Load Sample Consultation."
      );
      return;
    }
    const currentSession = sessionRef.current;
    if (!currentSession) return;

    const attemptId = createAttemptId();
    activeAttemptIdRef.current = attemptId;
    holdReleasedEarlyRef.current = false;
    setCaptureMode(mode);
    setErrorMessage(null);
    setClarification(null);
    setProvisionalText("");
    setCaptureState("PERMISSION_REQUESTED");

    const sock = socketRef.current;
    if (!sock) {
      activeAttemptIdRef.current = null;
      setErrorMessage("WebSocket client unavailable. Existing draft preserved.");
      setCaptureState("ERROR");
      return;
    }

    if (!sock.isOpen()) {
      try {
        await sock.connect(currentSession.session_id);
      } catch {
        activeAttemptIdRef.current = null;
        setErrorMessage(
          "Unable to reach live dictation WebSocket. Existing draft preserved."
        );
        setCaptureState("ERROR");
        return;
      }
    }

    if (activeAttemptIdRef.current !== attemptId) {
      return;
    }

    // If microphone permission has not been granted yet, request it cleanly and return to IDLE
    // so the browser permission popup does not hijack the hold-to-talk gesture.
    let needsPermissionPrompt = false;
    try {
      if (navigator.permissions && navigator.permissions.query) {
        const perm = await navigator.permissions.query({ name: "microphone" as PermissionName });
        needsPermissionPrompt = perm.state === "prompt";
      }
    } catch {
      // Safari / browsers without permissions.query for microphone
    }

    if (needsPermissionPrompt) {
      const granted = await recorderStartRef.current();
      recorderCancelRef.current();
      if (activeAttemptIdRef.current === attemptId) {
        activeAttemptIdRef.current = null;
      }
      if (granted) {
        setCaptureState("IDLE");
        setErrorMessage("Microphone access granted. Hold Spacebar or Hold to Dictate while speaking.");
      }
      return;
    }

    // Tell backend to open Sarvam WS before/as microphone capture begins so pre-connect chunks are buffered.
    sock.startCapture(attemptId, mode);

    const started = await recorderStartRef.current();
    if (!started) {
      if (activeAttemptIdRef.current === attemptId) {
        activeAttemptIdRef.current = null;
        sock.cancelCapture(attemptId);
      }
      return;
    }

    if (activeAttemptIdRef.current !== attemptId) {
      recorderCancelRef.current();
      sock.cancelCapture(attemptId);
      return;
    }

    if (holdReleasedEarlyRef.current) {
      holdReleasedEarlyRef.current = false;
      recorderStopRef.current();
      sock.stopCapture(attemptId);
      setCaptureState("FINALIZING");
      return;
    }

    setCaptureState("RECORDING");
  }, []);

  const stopHold = useCallback(() => {
    if (captureStateRef.current === "PERMISSION_REQUESTED" && activeAttemptIdRef.current) {
      holdReleasedEarlyRef.current = true;
      return;
    }
    if (captureStateRef.current !== "RECORDING" || !activeAttemptIdRef.current) {
      return;
    }
    recorderStopRef.current();
    socketRef.current?.stopCapture(activeAttemptIdRef.current);
    setCaptureState("FINALIZING");
  }, []);

  const cancelCapture = useCallback(() => {
    const attemptId = activeAttemptIdRef.current;
    activeAttemptIdRef.current = null;
    spaceHoldRef.current = false;
    recorderCancelRef.current();
    if (attemptId && socketRef.current?.isOpen()) {
      socketRef.current.cancelCapture(attemptId);
    }
    setProvisionalText("");
    setCaptureState("IDLE");
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+D (or Cmd+D) toggles dictation on/off anywhere cleanly.
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (!liveConfiguredRef.current || clarificationRef.current !== null) return;
        if (captureStateRef.current === "RECORDING") {
          stopHold();
          return;
        }
        if (BUSY_STATES.has(captureStateRef.current)) return;
        void startHold("DICTATION");
        return;
      }

      if (e.code !== "Space" && e.key !== " ") return;
      if (isSpacebarGuarded(e.target)) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!liveConfiguredRef.current) return;
      if (clarificationRef.current !== null) return;
      if (BUSY_STATES.has(captureStateRef.current)) return;

      e.preventDefault();
      spaceHoldRef.current = true;
      if (
        captureStateRef.current === "IDLE" ||
        captureStateRef.current === "ERROR"
      ) {
        void startHold("DICTATION");
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.key !== " ") return;
      if (!spaceHoldRef.current) return;
      e.preventDefault();
      spaceHoldRef.current = false;
      stopHold();
    };

    const handleWindowBlur = () => {
      if (spaceHoldRef.current) {
        spaceHoldRef.current = false;
        stopHold();
      }
    };

    const handleWindowMouseUp = () => {
      if (captureStateRef.current === "RECORDING" || captureStateRef.current === "PERMISSION_REQUESTED") {
        stopHold();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("mouseup", handleWindowMouseUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [startHold, stopHold]);

  const handleLoadDemo = async () => {
    setSaving(true);
    setStartupError(null);
    resetTransientControls();
    try {
      const demoSession = await consultationApi.createDemoConsultation();
      setSession(demoSession);
      connectSessionSocket(demoSession.session_id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to load sample demo consultation."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleNewConsultation = async () => {
    setSaving(true);
    setStartupError(null);
    resetTransientControls();
    try {
      const freshSession = await consultationApi.createConsultation();
      setSession(freshSession);
      connectSessionSocket(freshSession.session_id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to create a new consultation session."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdits = async (edits: ManualEditItem[]) => {
    if (!session) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const updated = await consultationApi.patchDocument(session.session_id, {
        edits,
      });
      setSession(updated);
    } finally {
      setSaving(false);
    }
  };

  const handleAddPrescriptionItem = async (item: NewPrescriptionPayload) => {
    if (!session) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const updated = await consultationApi.patchDocument(session.session_id, {
        add_prescription_item: item,
      });
      setSession(updated);
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePrescriptionItem = async (itemId: string) => {
    if (!session) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const updated = await consultationApi.patchDocument(session.session_id, {
        remove_prescription_item_id: itemId,
      });
      setSession(updated);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to remove prescription item."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAcknowledgeFlag = async (flagId: string) => {
    if (!session) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const updated = await consultationApi.acknowledgeFlag(
        session.session_id,
        flagId
      );
      setSession(updated);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError || err instanceof Error
          ? err.message
          : "Failed to acknowledge review warning."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async (acknowledgeAmberWarnings: boolean) => {
    if (!session) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const confirmed = await consultationApi.confirmDocument(
        session.session_id,
        acknowledgeAmberWarnings
      );
      setSession(confirmed);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to confirm consultation."
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    if (
      !session ||
      session.document_status !== "CONFIRMED" ||
      !session.confirmed_snapshot ||
      session.confirmed_snapshot_stale
    ) {
      return;
    }
    window.print();
  };

  const handleToggleReadback = (enabled: boolean) => {
    setReadbackEnabled(enabled);
    if (!enabled && readbackSupported) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const handleStopReadback = () => {
    if (readbackSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const handleSpeakSummary = () => {
    if (!readbackEnabled || !readbackSupported || !session) return;
    const sourceData =
      session.confirmed_snapshot && !session.confirmed_snapshot_stale
        ? session.confirmed_snapshot.clinical_data
        : session.clinical_data;

    const patientLabel = sourceData.patient_summary.patient_name
      ? `Patient ${sourceData.patient_summary.patient_name}.`
      : "Patient name not stated.";
    const rxCount = sourceData.prescription.length;
    const rxText =
      rxCount === 0
        ? "No medications listed."
        : `${rxCount} medication${rxCount > 1 ? "s" : ""}: ${sourceData.prescription
            .map((item) => item.medicine_name || "unnamed medication")
            .join(", ")}.`;
    const followUpText = sourceData.follow_up.timing_text
      ? `Follow up: ${sourceData.follow_up.timing_text}.`
      : "Follow-up timing not stated.";

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `${patientLabel} ${rxText} ${followUpText} Please review visually on screen.`
    );
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const toggleFloatingPill = useCallback(async () => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
      pipWindowRef.current = null;
      setPipContainer(null);
      return;
    }

    const docPip = (window as unknown as {
      documentPictureInPicture?: {
        requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
      };
    }).documentPictureInPicture;

    let win: Window | null = null;
    if (docPip?.requestWindow) {
      win = await docPip.requestWindow({ width: 360, height: 132 });
    } else {
      win = window.open("", "swararx-floating-pill", "popup,width=380,height=150");
    }
    if (!win) {
      setErrorMessage("Popup blocked. Allow popups or use Chrome/Edge for the always-on-top Floating Pill.");
      return;
    }

    win.document.title = "SwaraRx Floating Pill";
    win.document.body.style.margin = "0";
    win.document.body.style.background = "#1a1a1a";
    win.document.body.style.color = "#ffffeb";
    win.document.body.style.fontFamily = "system-ui, -apple-system, sans-serif";
    const mount = win.document.createElement("div");
    win.document.body.appendChild(mount);
    win.addEventListener("pagehide", () => {
      pipWindowRef.current = null;
      setPipContainer(null);
    });
    pipWindowRef.current = win;
    setPipContainer(mount);
  }, []);

  const handleCopyLatest = useCallback(() => {
    const current = sessionRef.current;
    if (!current || !navigator.clipboard?.writeText) return;
    const text = formatClinicalNotepadText(current) || current.transcript.combined_final_text?.trim();
    if (!text) return;
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedNotice("Clinical note copied");
      setTimeout(() => setCopiedNotice(null), 2500);
    });
  }, []);

  const hasDraft = useMemo(() => {
    if (!session) return false;
    return (
      session.document_status !== "EMPTY" ||
      session.transcript.turns.length > 0 ||
      session.clinical_data.prescription.length > 0 ||
      session.clinical_data.symptoms_and_findings.symptoms.length > 0 ||
      Boolean(session.clinical_data.patient_summary.summary_text)
    );
  }, [session]);

  const printableSnapshot =
    session &&
    session.document_status === "CONFIRMED" &&
    session.confirmed_snapshot !== null &&
    !session.confirmed_snapshot_stale
      ? session.confirmed_snapshot
      : null;

  return (
    <>
      <div className="app-shell no-print">
        <header className="app-header">
          <div className="brand-block">
            <div className="brand-title-row">
              <FileText size={22} className="brand-icon" />
              <h1>SwaraRx</h1>
              <span className="subtitle-pill">Clinical Dictation Assistant</span>
            </div>
            <p className="brand-disclaimer">
              Draft structuring aid only — clinician review &amp; confirmation required before printing.
            </p>
          </div>

          <div className="header-controls">
            <div className="status-badges">
              {session?.is_demo || session?.mode === "DEMO" ? (
                <span className="badge badge-demo">DEMO — SYNTHETIC DATA</span>
              ) : loadingInitial && !health ? (
                <span className="badge badge-ws-off">CONNECTING...</span>
              ) : liveConfigured ? (
                <span className="badge badge-live">LIVE</span>
              ) : (
                <span className="badge badge-key-unset">KEY NOT SET</span>
              )}

              {session && (
                <span
                  className={`badge badge-doc-status status-${session.document_status.toLowerCase()}`}
                >
                  {formatDocumentStatus(session.document_status)}
                </span>
              )}

              <span
                className={`badge ${wsConnected ? "badge-ws-on" : "badge-ws-off"}`}
                title={wsConnected ? "WebSocket connected" : "WebSocket disconnected"}
              >
                {wsConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
                <span>{wsConnected ? "WS Connected" : "WS Offline"}</span>
              </span>
            </div>

            <div className="session-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCopyLatest}
                disabled={!hasDraft}
                title="Copy structured clinical note for Notepad / EMR"
              >
                {copiedNotice ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedNotice ? "Copied!" : "Copy Note"}</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void toggleFloatingPill()}
                title="Open always-on-top mini dictation pill for use alongside other apps"
              >
                <PictureInPicture2 size={15} />
                <span>{pipContainer ? "Close Pill" : "Floating Pill"}</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void handleLoadDemo()}
                disabled={saving}
              >
                <FlaskConical size={15} />
                <span>Load Sample Consultation</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void handleNewConsultation()}
                disabled={saving}
              >
                <RefreshCw size={15} />
                <span>New Consultation</span>
              </button>
            </div>
          </div>
        </header>

        {!loadingInitial && !liveConfigured && (
          <div className="notice-banner notice-keyless" role="status">
            <AlertTriangle size={17} />
            <span>
              <strong>Live keys not set:</strong> Configure <code>SARVAM_API_KEY</code> and{" "}
              <code>GROQ_API_KEY</code> on the backend for live voice dictation, or click{" "}
              <strong>Load Sample Consultation</strong> to explore the synthetic demo.
            </span>
          </div>
        )}

        {(session?.is_demo || session?.mode === "DEMO") && (
          <div className="demo-banner" data-testid="demo-banner" role="status">
            <FlaskConical size={17} />
            <span>
              <strong>DEMO / SYNTHETIC DATA</strong> — Synthetic consultation fixture loaded
              explicitly. Not real patient data or live ASR.
            </span>
          </div>
        )}

        {startupError && (
          <div className="error-banner" role="alert">
            <AlertCircle size={17} />
            <span>{startupError}</span>
          </div>
        )}

        {errorMessage && (
          <div className="error-banner" role="alert">
            <AlertCircle size={17} />
            <span>{errorMessage}</span>
            <button
              type="button"
              className="btn-dismiss-banner"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {clarification && (
          <section
            className="clarification-panel"
            role="dialog"
            aria-label="Voice correction clarification"
          >
            <div className="clarification-header">
              <div className="clarification-title">
                <HelpCircle size={18} />
                <strong>
                  {clarification.patch_status === "REJECTED_OUT_OF_SCOPE"
                    ? "Correction Outside Explicit Scope — No Changes Applied"
                    : "Clarification Required — Existing Draft Unchanged"}
                </strong>
              </div>
              <button
                type="button"
                className="btn-dismiss-banner"
                onClick={() => setClarification(null)}
                aria-label="Dismiss clarification"
              >
                <X size={15} />
              </button>
            </div>
            <p className="clarification-spoken">
              Heard correction: &ldquo;{clarification.correction_text}&rdquo;
            </p>
            <p className="clarification-question">{clarification.clarification_question}</p>
            {clarification.candidate_matches.length > 0 && (
              <div className="clarification-candidates">
                <span>Matching items in current draft:</span>
                <ul>
                  {clarification.candidate_matches.map((candidate) => (
                    <li key={candidate}>{candidate}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="clarification-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setClarification(null)}
              >
                Dismiss &amp; Edit Manually
              </button>
            </div>
          </section>
        )}

        <nav className="workflow-stepper" aria-label="Consultation workflow steps">
          <span className={`step-item ${!hasDraft ? "active" : "done"}`}>
            <span className="step-num">1</span> Dictate
          </span>
          <span className="step-line" />
          <span className={`step-item ${hasDraft && session?.document_status !== "CONFIRMED" ? "active" : session?.document_status === "CONFIRMED" ? "done" : ""}`}>
            <span className="step-num">2</span> Review
          </span>
          <span className="step-line" />
          <span className={`step-item ${session?.document_status === "CONFIRMED" ? "done" : ""}`}>
            <span className="step-num">3</span> Confirm
          </span>
          <span className="step-line" />
          <span className={`step-item ${printableSnapshot ? "active" : ""}`}>
            <span className="step-num">4</span> Print
          </span>
        </nav>

        <section
          className={`dictation-workspace ${
            Boolean(provisionalText.trim()) || (session?.transcript.turns.length ?? 0) > 0
              ? "has-transcript"
              : "no-transcript"
          }`}
          aria-label="Voice dictation controls"
        >
          <div className="dictation-controls-card">
            <SpeakButton
              captureState={captureState}
              captureMode={captureMode}
              liveConfigured={liveConfigured}
              connecting={loadingInitial && !health}
              hasDraft={hasDraft}
              onStartHold={(mode) => void startHold(mode)}
              onStopHold={stopHold}
              onCancel={cancelCapture}
            />
            <Waveform levels={recorder.levels} active={captureState === "RECORDING"} />
            {captureState === "RECORDING" && recorder.signalDetected === false && (
              <div style={{ fontSize: "0.78rem", color: "#fbbf24" }}>
                Waiting for audio signal{recorder.activeDeviceLabel ? ` from "${recorder.activeDeviceLabel}"` : ""} — if bars stay flat, pick another Mic below (e.g. Microphone Array) or check Windows mic mute.
              </div>
            )}
            {recorder.diagnostics && recorder.diagnostics.audioFrameCount > 0 && (
              <div style={{ fontSize: "0.72rem", color: "rgba(255,255,235,0.68)", fontFamily: "monospace" }}>
                ctx:{recorder.diagnostics.audioContextState} | track:{recorder.diagnostics.trackReadyState} | frames:{recorder.diagnostics.audioFrameCount} | nonEmpty:{recorder.diagnostics.audioFramesNonEmpty} | peak:{recorder.diagnostics.peakSample} | chunks:{recorder.diagnostics.pcmChunkCount} ({recorder.diagnostics.pcmBytesSent}B)
              </div>
            )}
            {(recorder.devices?.length ?? 0) > 0 && (
              <div className="mic-device-row" style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.78rem", opacity: 0.85 }}>
                <label htmlFor="mic-select">Mic:</label>
                <select
                  id="mic-select"
                  value={recorder.selectedDeviceId ?? ""}
                  onChange={(e) => recorder.setSelectedDeviceId?.(e.target.value)}
                  disabled={captureState === "RECORDING"}
                  style={{
                    flex: 1,
                    background: "rgba(255,255,235,0.08)",
                    color: "#ffffeb",
                    border: "1px solid rgba(255,255,235,0.2)",
                    borderRadius: "8px",
                    padding: "4px 8px",
                    fontSize: "0.78rem",
                  }}
                >
                  <option value="" style={{ color: "#1a1a1a" }}>System Default Microphone</option>
                  {(recorder.devices ?? []).map((d) => (
                    <option key={d.deviceId} value={d.deviceId} style={{ color: "#1a1a1a" }}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <TranscriptPreview
            provisionalText={provisionalText}
            turns={session?.transcript.turns ?? []}
          />
        </section>

        {loadingInitial && !session ? (
          <p className="loading-state" role="status">
            Initializing consultation workspace...
          </p>
        ) : session ? (
          <>
            <main className="clinical-cards-grid">
              <div className="clinical-col-left">
                <PatientSummaryCard
                  data={session.clinical_data.patient_summary}
                  provenance={session.field_provenance}
                  flags={cardFlags(session.review_flags, "patient_summary")}
                  saving={saving}
                  onSaveEdits={handleSaveEdits}
                  onAcknowledgeFlag={handleAcknowledgeFlag}
                />

                <SymptomsCard
                  data={session.clinical_data.symptoms_and_findings}
                  provenance={session.field_provenance}
                  flags={cardFlags(session.review_flags, "symptoms_and_findings")}
                  saving={saving}
                  onSaveEdits={handleSaveEdits}
                  onAcknowledgeFlag={handleAcknowledgeFlag}
                />

                <FollowUpCard
                  data={session.clinical_data.follow_up}
                  provenance={session.field_provenance}
                  flags={cardFlags(session.review_flags, "follow_up")}
                  saving={saving}
                  onSaveEdits={handleSaveEdits}
                  onAcknowledgeFlag={handleAcknowledgeFlag}
                />
              </div>

              <div className="clinical-col-right">
                <PrescriptionCard
                  items={session.clinical_data.prescription}
                  provenance={session.field_provenance}
                  flags={cardFlags(session.review_flags, "prescription")}
                  saving={saving}
                  onSaveEdits={handleSaveEdits}
                  onAddItem={handleAddPrescriptionItem}
                  onRemoveItem={handleRemovePrescriptionItem}
                  onAcknowledgeFlag={handleAcknowledgeFlag}
                />
              </div>
            </main>

            <ConfirmPrintActions
              session={session}
              saving={saving}
              readbackEnabled={readbackEnabled}
              readbackSupported={readbackSupported}
              isSpeaking={isSpeaking}
              onToggleReadback={handleToggleReadback}
              onSpeakSummary={handleSpeakSummary}
              onStopReadback={handleStopReadback}
              onConfirm={handleConfirm}
              onPrint={handlePrint}
            />
          </>
        ) : null}
      </div>

      <section
        className="print-sheet"
        aria-label="Confirmed consultation print sheet"
      >
        {printableSnapshot ? (
          <div className="print-document">
            {(printableSnapshot.mode === "DEMO" || session?.is_demo) && (
              <div className="print-demo-watermark">
                DEMO / SYNTHETIC DATA — NOT REAL PATIENT DATA OR LIVE ASR
              </div>
            )}

            <header className="print-header">
              <div>
                <h1>SwaraRx — Confirmed Consultation Record</h1>
                <p>Clinician / Clinic: ____________________________________</p>
              </div>
              <div className="print-meta">
                <p>
                  <strong>Confirmed at:</strong>{" "}
                  {new Date(printableSnapshot.confirmed_at).toLocaleString()}
                </p>
                <p>
                  <strong>Mode:</strong> {printableSnapshot.mode}
                </p>
              </div>
            </header>

            <section className="print-section">
              <h2>Patient Summary</h2>
              <dl className="print-dl">
                <div>
                  <dt>Patient Name</dt>
                  <dd>{printableSnapshot.clinical_data.patient_summary.patient_name || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Age</dt>
                  <dd>{printableSnapshot.clinical_data.patient_summary.age_text || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Sex / Gender</dt>
                  <dd>{printableSnapshot.clinical_data.patient_summary.sex_or_gender || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Consultation Summary</dt>
                  <dd>{printableSnapshot.clinical_data.patient_summary.summary_text || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Relevant Context / Allergies</dt>
                  <dd>{printableSnapshot.clinical_data.patient_summary.relevant_context || "Not stated"}</dd>
                </div>
              </dl>
            </section>

            <section className="print-section">
              <h2>Symptoms &amp; Findings</h2>
              <dl className="print-dl">
                <div>
                  <dt>Symptoms</dt>
                  <dd>
                    {printableSnapshot.clinical_data.symptoms_and_findings.symptoms.length > 0
                      ? printableSnapshot.clinical_data.symptoms_and_findings.symptoms.join(", ")
                      : "Not stated"}
                  </dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{printableSnapshot.clinical_data.symptoms_and_findings.symptom_duration || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Clinical Findings</dt>
                  <dd>
                    {printableSnapshot.clinical_data.symptoms_and_findings.clinical_findings.length > 0
                      ? printableSnapshot.clinical_data.symptoms_and_findings.clinical_findings.join(", ")
                      : "Not stated"}
                  </dd>
                </div>
                <div>
                  <dt>Vitals Stated</dt>
                  <dd>{printableSnapshot.clinical_data.symptoms_and_findings.vitals_stated || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Diagnosis (only if explicitly stated)</dt>
                  <dd>{printableSnapshot.clinical_data.symptoms_and_findings.diagnosis_stated || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Other Observations</dt>
                  <dd>
                    {printableSnapshot.clinical_data.symptoms_and_findings.other_observations.length > 0
                      ? printableSnapshot.clinical_data.symptoms_and_findings.other_observations.join(", ")
                      : "Not stated"}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="print-section">
              <h2>Prescription</h2>
              <p className="print-confidence-note">
                Confidence unavailable — clinician-verified. Candidate matching unavailable.
              </p>
              {printableSnapshot.clinical_data.prescription.length === 0 ? (
                <p>No medications prescribed.</p>
              ) : (
                <table className="print-rx-table">
                  <thead>
                    <tr>
                      <th>Medicine Name</th>
                      <th>Strength</th>
                      <th>Dose</th>
                      <th>Route</th>
                      <th>Frequency</th>
                      <th>Duration</th>
                      <th>Instructions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printableSnapshot.clinical_data.prescription.map((item) => (
                      <tr key={item.item_id}>
                        <td>{item.medicine_name || "Not stated"}</td>
                        <td>{item.strength || "Not stated"}</td>
                        <td>{item.dose || "Not stated"}</td>
                        <td>{item.route || "Not stated"}</td>
                        <td>{item.frequency || "Not stated"}</td>
                        <td>{item.duration || "Not stated"}</td>
                        <td>{item.instructions || "Not stated"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="print-section">
              <h2>Follow-up</h2>
              <dl className="print-dl">
                <div>
                  <dt>Follow-up Timing</dt>
                  <dd>{printableSnapshot.clinical_data.follow_up.timing_text || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Review Date Stated</dt>
                  <dd>{printableSnapshot.clinical_data.follow_up.review_date_stated || "Not stated"}</dd>
                </div>
                <div>
                  <dt>Follow-up Instructions</dt>
                  <dd>{printableSnapshot.clinical_data.follow_up.instructions || "Not stated"}</dd>
                </div>
              </dl>
            </section>

            <footer className="print-footer">
              <span>Doctor-confirmed snapshot — SwaraRx Prototype</span>
              <span>Clinician Signature: _______________________</span>
            </footer>
          </div>
        ) : (
          <div className="print-unconfirmed-notice">
            <h2>UNCONFIRMED DRAFT — NOT FOR CLINICAL PRINT</h2>
            <p>
              Confirm the reviewed clinical document in SwaraRx before printing. Unconfirmed or
              modified drafts cannot be printed as a confirmed consultation record.
            </p>
          </div>
        )}
      </section>
      {pipContainer &&
        createPortal(
          <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <button
                type="button"
                disabled={!liveConfigured || (BUSY_STATES.has(captureState) && captureState !== "RECORDING")}
                onClick={() => {
                  if (captureState === "RECORDING") stopHold();
                  else void startHold("DICTATION");
                }}
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: "999px",
                  border: "none",
                  fontWeight: 700,
                  cursor: "pointer",
                  background: captureState === "RECORDING" ? "#dc2626" : "#034f46",
                  color: "#ffffeb",
                }}
              >
                {captureState === "RECORDING"
                  ? "Stop & Transcribe"
                  : captureState === "IDLE" || captureState === "ERROR"
                    ? "Dictate (Auto-Copy)"
                    : captureState}
              </button>
              <button
                type="button"
                onClick={handleCopyLatest}
                disabled={!session?.transcript.combined_final_text}
                title="Copy latest transcript"
                style={{
                  padding: "8px 10px",
                  borderRadius: "999px",
                  border: "1px solid rgba(255,255,235,0.25)",
                  background: "rgba(255,255,235,0.1)",
                  color: "#ffffeb",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                {copiedNotice ? <Check size={14} /> : <Copy size={14} />}
                <span style={{ fontSize: "0.78rem" }}>{copiedNotice ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.76rem", opacity: 0.85 }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={autoCopyEnabled}
                  onChange={(e) => setAutoCopyEnabled(e.target.checked)}
                />
                Auto-copy to clipboard
              </label>
              <span>{copiedNotice || (provisionalText ? "Listening..." : captureState)}</span>
            </div>
          </div>,
          pipContainer
        )}
    </>
  );
}
