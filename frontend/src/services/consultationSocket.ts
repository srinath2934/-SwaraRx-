import type { ClarificationPrompt, SessionDocumentState } from "../types/consultation";
import { wsUrl } from "./consultationApi";

export type ServerSocketEvent =
  | {
      v: string;
      type: "session.ready";
      session_id: string;
      sarvam_configured: boolean;
      groq_configured: boolean;
      session: SessionDocumentState;
    }
  | {
      v: string;
      type: "recording.state";
      attempt_id: string;
      mode: "DICTATION" | "CORRECTION";
      state: "RECORDING" | "FINALIZING" | "CANCELLED" | "IDLE";
    }
  | {
      v: string;
      type: "transcript.partial";
      attempt_id: string;
      utterance_idx: number;
      text: string;
    }
  | {
      v: string;
      type: "transcript.final";
      attempt_id: string;
      utterance_idx: number;
      mode: "DICTATION" | "CORRECTION";
      raw_text: string | null;
      final_text: string;
    }
  | {
      v: string;
      type: "extraction.started" | "correction.started";
      attempt_id: string;
    }
  | {
      v: string;
      type: "document.updated";
      attempt_id: string;
      session: SessionDocumentState;
    }
  | ({
      v: string;
      type: "clarification.required";
    } & ClarificationPrompt)
  | {
      v: string;
      type: "error";
      attempt_id?: string | null;
      code: string;
      message: string;
      retryable: boolean;
    }
  | {
      v: string;
      type: "pong";
    };

export class ConsultationSocket {
  private ws: WebSocket | null = null;
  private onEvent: (event: ServerSocketEvent) => void;
  private onStatusChange: (connected: boolean) => void;

  constructor(
    onEvent: (event: ServerSocketEvent) => void,
    onStatusChange: (connected: boolean) => void
  ) {
    this.onEvent = onEvent;
    this.onStatusChange = onStatusChange;
  }

  connect(sessionId: string): Promise<void> {
    this.disconnect();
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(wsUrl(`/ws/consultation/${sessionId}`));
      socket.binaryType = "arraybuffer";

      let settled = false;
      socket.onopen = () => {
        this.ws = socket;
        this.onStatusChange(true);
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      socket.onmessage = (evt) => {
        if (typeof evt.data !== "string") return;
        try {
          const parsed = JSON.parse(evt.data) as ServerSocketEvent;
          this.onEvent(parsed);
        } catch {
          // Ignore unparseable frames safely
        }
      };

      socket.onerror = () => {
        if (!settled) {
          settled = true;
          reject(new Error("WebSocket connection failed."));
        }
      };

      socket.onclose = () => {
        if (this.ws === socket) {
          this.ws = null;
        }
        this.onStatusChange(false);
      };
    });
  }

  isOpen(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  startCapture(attemptId: string, mode: "DICTATION" | "CORRECTION"): void {
    this.sendJson({
      v: "1.0",
      type: "capture.start",
      attempt_id: attemptId,
      mode,
      audio_config: {
        encoding: "linear16",
        sample_rate: 16000,
        channels: 1,
      },
    });
  }

  stopCapture(attemptId: string): void {
    this.sendJson({
      v: "1.0",
      type: "capture.stop",
      attempt_id: attemptId,
    });
  }

  cancelCapture(attemptId: string): void {
    this.sendJson({
      v: "1.0",
      type: "capture.cancel",
      attempt_id: attemptId,
    });
  }

  sendAudioChunk(buffer: ArrayBuffer): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(buffer);
    }
  }

  private sendJson(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.onStatusChange(false);
    }
  }
}
