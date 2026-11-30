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
  Plus,
  Mic,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const [isHandsFree, setIsHandsFree] = useState<boolean>(false);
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
  const toggleActiveRef = useRef<boolean>(false);

  const setHandsFree = useCallback((active: boolean) => {
    toggleActiveRef.current = active;
    setIsHandsFree(active);
  }, []);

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
    setHandsFree(false);
    setProvisionalText("");
    setErrorMessage(message);
    setCaptureState("ERROR");
  }, [setHandsFree]);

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
      setHandsFree(false);
      recorderCancelRef.current();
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
          setHandsFree(false);
          setProvisionalText("");
          setCaptureState("IDLE");
        } else if (event.state === "IDLE") {
          setHandsFree(false);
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
        setHandsFree(false);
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
        setHandsFree(false);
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
  }, [setHandsFree]);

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
          setHandsFree(false);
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
  }, [setHandsFree]);

  const resetTransientControls = useCallback(() => {
    activeAttemptIdRef.current = null;
    spaceHoldRef.current = false;
    setHandsFree(false);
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
  }, [setHandsFree]);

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
      setHandsFree(false);
      if (granted) {
        setCaptureState("IDLE");
        setErrorMessage("Microphone access granted. Click Tap to Dictate (or F9) hands-free, or hold Spacebar / Hold to Dictate.");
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
      setHandsFree(false);
      return;
    }

    if (activeAttemptIdRef.current !== attemptId) {
      recorderCancelRef.current();
      sock.cancelCapture(attemptId);
      setHandsFree(false);
      return;
    }

    if (holdReleasedEarlyRef.current) {
      holdReleasedEarlyRef.current = false;
      activeAttemptIdRef.current = null;
      recorderCancelRef.current();
      sock.cancelCapture(attemptId);
      setCaptureState("IDLE");
      setHandsFree(false);
      setErrorMessage("Hold to Dictate must be held down while speaking. Use the green Tap to Dictate button (or F9) for hands-free.");
      return;
    }

    setCaptureState("RECORDING");
  }, [setHandsFree]);

  const stopHold = useCallback(() => {
    setHandsFree(false);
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
  }, [setHandsFree]);

  const cancelCapture = useCallback(() => {
    const attemptId = activeAttemptIdRef.current;
    activeAttemptIdRef.current = null;
    spaceHoldRef.current = false;
    setHandsFree(false);
    recorderCancelRef.current();
    if (attemptId && socketRef.current?.isOpen()) {
      socketRef.current.cancelCapture(attemptId);
    }
    setProvisionalText("");
    setCaptureState("IDLE");
  }, [setHandsFree]);

  const triggerToggleDictation = useCallback(() => {
    if (!liveConfiguredRef.current || clarificationRef.current !== null) return;
    if (captureStateRef.current === "RECORDING") {
      stopHold();
      return;
    }
    if (BUSY_STATES.has(captureStateRef.current)) return;
    setHandsFree(true);
    void startHold("DICTATION");
  }, [startHold, stopHold, setHandsFree]);

  const triggerToggleDictationRef = useRef(triggerToggleDictation);
  triggerToggleDictationRef.current = triggerToggleDictation;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // F9 or Ctrl+M toggles hands-free dictation on/off without browser Bookmark/AddressBar conflicts.
      const isF9 = e.key === "F9" && !e.ctrlKey && !e.metaKey && !e.altKey;
      const isCtrlM = e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "m";
      if (isF9 || isCtrlM) {
        if (e.repeat) return;
        e.preventDefault();
        triggerToggleDictationRef.current();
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
      setHandsFree(false);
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
      setHandsFree(false);
      stopHold();
    };

    const handleWindowBlur = () => {
      if (spaceHoldRef.current) {
        spaceHoldRef.current = false;
        setHandsFree(false);
        stopHold();
      }
    };

    const handleWindowMouseUp = () => {
      if (toggleActiveRef.current) return;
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
  }, [startHold, stopHold, setHandsFree]);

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
    const handlePipKeyDown = (e: KeyboardEvent) => {
      const isF9 = e.key === "F9" && !e.ctrlKey && !e.metaKey && !e.altKey;
      const isCtrlM = e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "m";
      if (isF9 || isCtrlM) {
        if (e.repeat) return;
        e.preventDefault();
        triggerToggleDictationRef.current();
      }
    };
    win.addEventListener("keydown", handlePipKeyDown);
    win.addEventListener("pagehide", () => {
      win?.removeEventListener("keydown", handlePipKeyDown);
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

  const hasTranscriptContent =
    Boolean(provisionalText.trim()) || (session?.transcript.turns.length ?? 0) > 0;

  return (
    <>
      <div className="min-h-screen bg-background text-foreground no-print">
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-baseline gap-2.5">
                <FileText className="h-5 w-5 self-center text-primary" aria-hidden="true" />
                <h1 className="text-[24px] font-semibold tracking-tight text-foreground leading-none">
                  SwaraRx
                </h1>
                <span className="text-sm text-muted-foreground">Clinical Dictation Workspace</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {session?.is_demo || session?.mode === "DEMO" ? (
                  <span className="rounded-md border border-warning-border bg-warning-surface px-2.5 py-0.5 text-xs font-semibold text-warning-foreground">
                    DEMO — SYNTHETIC DATA
                  </span>
                ) : loadingInitial && !health ? (
                  <span className="rounded-md border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    CONNECTING...
                  </span>
                ) : liveConfigured ? (
                  <span className="rounded-md border border-confirmed-border bg-confirmed-surface px-2.5 py-0.5 text-xs font-semibold text-confirmed-foreground">
                    LIVE
                  </span>
                ) : (
                  <span className="rounded-md border border-warning-border bg-warning-surface px-2.5 py-0.5 text-xs font-semibold text-warning-foreground">
                    KEY NOT SET
                  </span>
                )}

                {session && (
                  <span className="rounded-md border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    {formatDocumentStatus(session.document_status)}
                  </span>
                )}

                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium ${
                    wsConnected
                      ? "border-primary/30 bg-accent text-accent-foreground"
                      : "border-border bg-muted text-muted-foreground"
                  }`}
                  title={wsConnected ? "WebSocket connected" : "WebSocket disconnected"}
                >
                  {wsConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                  <span>{wsConnected ? "WS Connected" : "WS Offline"}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(recorder.devices?.length ?? 0) > 0 && (
                <div className="flex items-center gap-1.5">
                  <Mic className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <Select
                    value={recorder.selectedDeviceId || "default"}
                    onValueChange={(val) => recorder.setSelectedDeviceId?.(val === "default" ? "" : val)}
                    disabled={captureState === "RECORDING"}
                  >
                    <SelectTrigger
                      aria-label="Select microphone input"
                      className="h-9 w-[210px] bg-background text-xs"
                    >
                      <SelectValue placeholder="System Default Microphone" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">System Default Microphone</SelectItem>
                      {(recorder.devices ?? []).map((d) => (
                        <SelectItem key={d.deviceId} value={d.deviceId}>
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyLatest}
                disabled={!hasDraft}
                title="Copy structured clinical note for Notepad / EMR"
                className="h-9 gap-1.5"
              >
                {copiedNotice ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedNotice ? "Copied!" : "Copy Note"}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void toggleFloatingPill()}
                title="Open always-on-top mini dictation pill"
                className="h-9 gap-1.5"
              >
                <PictureInPicture2 className="h-3.5 w-3.5" />
                <span>{pipContainer ? "Close Pill" : "Floating Pill"}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleLoadDemo()}
                disabled={saving}
                className="h-9 gap-1.5"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Load Sample Consultation</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleNewConsultation()}
                disabled={saving}
                className="h-9 gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Consultation</span>
              </Button>
            </div>
          </div>
        </header>

        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-6 py-4">
          {!loadingInitial && !liveConfigured && (
            <div
              className="flex items-center gap-2 rounded-lg border border-warning-border bg-warning-surface px-4 py-2.5 text-sm text-warning-foreground"
              role="status"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                <strong>Live keys not set:</strong> Configure <code>SARVAM_API_KEY</code> and{" "}
                <code>GROQ_API_KEY</code> on the backend for live voice dictation, or click{" "}
                <strong>Load Sample Consultation</strong> to explore the synthetic demo.
              </span>
            </div>
          )}

          {(session?.is_demo || session?.mode === "DEMO") && (
            <div
              className="flex items-center gap-2 rounded-lg border border-warning-border bg-warning-surface px-4 py-2.5 text-sm text-warning-foreground"
              data-testid="demo-banner"
              role="status"
            >
              <FlaskConical className="h-4 w-4 shrink-0" />
              <span>
                <strong>DEMO / SYNTHETIC DATA</strong> — Synthetic consultation fixture loaded
                explicitly. Not real patient data or live ASR.
              </span>
            </div>
          )}

          {startupError && (
            <div
              className="flex items-center gap-2 rounded-lg border border-destructive-border bg-destructive-surface px-4 py-2.5 text-sm text-destructive"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{startupError}</span>
            </div>
          )}

          {errorMessage && (
            <div
              className="flex items-center justify-between gap-2 rounded-lg border border-destructive-border bg-destructive-surface px-4 py-2.5 text-sm text-destructive"
              role="alert"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                aria-label="Dismiss error"
                className="rounded p-1 hover:bg-destructive/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {clarification && (
            <section
              className="rounded-lg border border-warning-border bg-warning-surface/70 p-4 space-y-2"
              role="dialog"
              aria-label="Voice correction clarification"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-warning-foreground">
                  <HelpCircle className="h-4 w-4" />
                  <strong>
                    {clarification.patch_status === "REJECTED_OUT_OF_SCOPE"
                      ? "Correction Outside Explicit Scope — No Changes Applied"
                      : "Clarification Required — Existing Draft Unchanged"}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => setClarification(null)}
                  aria-label="Dismiss clarification"
                  className="rounded p-1 hover:bg-warning/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm text-foreground">
                Heard correction: &ldquo;{clarification.correction_text}&rdquo;
              </p>
              <p className="text-sm text-muted-foreground">{clarification.clarification_question}</p>
              {clarification.candidate_matches.length > 0 && (
                <div className="text-xs text-muted-foreground">
                  <span>Matching items in current draft:</span>
                  <ul className="mt-1 list-disc pl-5">
                    {clarification.candidate_matches.map((candidate) => (
                      <li key={candidate}>{candidate}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <Button type="button" variant="outline" size="sm" onClick={() => setClarification(null)}>
                  Dismiss &amp; Edit Manually
                </Button>
              </div>
            </section>
          )}

          <section
            className={`grid gap-4 ${hasTranscriptContent ? "lg:grid-cols-2" : "grid-cols-1"}`}
            aria-label="Voice dictation controls"
          >
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-card px-5 py-4">
              <SpeakButton
                captureState={captureState}
                captureMode={captureMode}
                isHandsFree={isHandsFree}
                liveConfigured={liveConfigured}
                connecting={loadingInitial && !health}
                hasDraft={hasDraft}
                onToggleDictation={triggerToggleDictation}
                onStartHold={(mode) => {
                  setHandsFree(false);
                  void startHold(mode);
                }}
                onStopHold={stopHold}
                onCancel={cancelCapture}
              />
              <Waveform levels={recorder.levels} active={captureState === "RECORDING"} />
              {captureState === "RECORDING" && recorder.signalDetected === false && (
                <p className="text-xs font-medium text-warning-foreground">
                  Waiting for audio signal{recorder.activeDeviceLabel ? ` from "${recorder.activeDeviceLabel}"` : ""} — if bars stay flat, pick another microphone in the header or check Windows mic mute.
                </p>
              )}
              {recorder.diagnostics && (
                <p className="font-mono text-[11px] text-muted-foreground">
                  ctx:{recorder.diagnostics.audioContextState} | track:{recorder.diagnostics.trackReadyState} | frames:{recorder.diagnostics.audioFrameCount} | nonEmpty:{recorder.diagnostics.audioFramesNonEmpty} | peak:{recorder.diagnostics.peakSample} | chunks:{recorder.diagnostics.pcmChunkCount} ({recorder.diagnostics.pcmBytesSent}B)
                </p>
              )}
            </div>

            <TranscriptPreview
              provisionalText={provisionalText}
              turns={session?.transcript.turns ?? []}
            />
          </section>

          {loadingInitial && !session ? (
            <p className="py-10 text-center text-sm text-muted-foreground" role="status">
              Initializing consultation workspace...
            </p>
          ) : session ? (
            <>
              <main className="grid gap-4 lg:grid-cols-12 lg:items-start">
                <div className="flex flex-col gap-4 lg:col-span-5">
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

                <div className="flex flex-col gap-4 lg:col-span-7">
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
                onClick={() => triggerToggleDictation()}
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
