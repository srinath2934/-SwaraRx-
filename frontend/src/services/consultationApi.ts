import type {
  ApiEnvelope,
  HealthStatus,
  ManualEditItem,
  NewPrescriptionPayload,
  SessionDocumentState,
} from "../types/consultation";

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").trim().replace(/\/+$/, "");

export function apiUrl(path: string): string {
  return RAW_BASE ? `${RAW_BASE}${path}` : path;
}

export function wsUrl(path: string): string {
  if (RAW_BASE) {
    const wsBase = RAW_BASE.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
    return `${wsBase}${path}`;
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}${path}`;
}

export class ApiClientError extends Error {
  code: string;
  retryable: boolean;

  constructor(code: string, message: string, retryable = false) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || payload.status === "error" || payload.data === null) {
    throw new ApiClientError(
      payload.error?.code ?? "HTTP_ERROR",
      payload.error?.message ?? `Request failed (${response.status}).`,
      payload.error?.retryable ?? false
    );
  }
  return payload.data;
}

export const consultationApi = {
  getHealth(): Promise<HealthStatus> {
    return requestJson<HealthStatus>("/api/health");
  },
  createConsultation(): Promise<SessionDocumentState> {
    return requestJson<SessionDocumentState>("/api/consultation", { method: "POST" });
  },
  createDemoConsultation(): Promise<SessionDocumentState> {
    return requestJson<SessionDocumentState>("/api/demo/consultation", { method: "POST" });
  },
  getDocument(sessionId: string): Promise<SessionDocumentState> {
    return requestJson<SessionDocumentState>(`/api/consultation/${sessionId}/document`);
  },
  patchDocument(
    sessionId: string,
    payload: {
      edits?: ManualEditItem[];
      add_prescription_item?: NewPrescriptionPayload | null;
      remove_prescription_item_id?: string | null;
    }
  ): Promise<SessionDocumentState> {
    return requestJson<SessionDocumentState>(`/api/consultation/${sessionId}/document`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  acknowledgeFlag(sessionId: string, flagId: string): Promise<SessionDocumentState> {
    return requestJson<SessionDocumentState>(`/api/consultation/${sessionId}/flags/${flagId}`, {
      method: "PATCH",
      body: JSON.stringify({ resolution: "ACKNOWLEDGED" }),
    });
  },
  confirmDocument(sessionId: string, acknowledgeAmberWarnings: boolean): Promise<SessionDocumentState> {
    return requestJson<SessionDocumentState>(`/api/consultation/${sessionId}/confirm`, {
      method: "POST",
      body: JSON.stringify({ acknowledge_amber_warnings: acknowledgeAmberWarnings }),
    });
  },
};
