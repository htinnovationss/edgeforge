import { API_BASE_URL } from "./config";
import { getDeviceTokenSync } from "./deviceAuth";
import type {
  Catalog,
  TerminalIntentItem,
  TerminalIntentResponse,
} from "./types";

interface ConnectionTokenResponse {
  secret: string;
}

interface ErrorPayload {
  error?: string | { message?: string };
  message?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

function endpoint(path: string): string {
  if (/REPLACE_WITH/.test(API_BASE_URL)) {
    throw new Error(
      "Set EXPO_PUBLIC_API_BASE_URL to the public origin of the POS Worker.",
    );
  }
  return `${API_BASE_URL}${path}`;
}

function errorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === "object") {
    const value = payload as ErrorPayload;
    if (typeof value.error === "string" && value.error) return value.error;
    if (
      value.error &&
      typeof value.error === "object" &&
      typeof value.error.message === "string"
    ) {
      return value.error.message;
    }
    if (typeof value.message === "string" && value.message) return value.message;
  }
  return `The POS server returned HTTP ${status}.`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = endpoint(path);
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  // Authenticate this device on the trusted (Terminal) endpoints. Harmless on
  // the public catalog request; required by /api/connection_token and /api/terminal/intent.
  const deviceToken = getDeviceTokenSync();
  if (deviceToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${deviceToken}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown network error";
    throw new Error(`Could not reach the POS server: ${detail}`);
  }

  const raw = await response.text();
  let payload: unknown = null;
  if (raw) {
    try {
      payload = JSON.parse(raw) as unknown;
    } catch {
      if (!response.ok) {
        throw new ApiError(`The POS server returned HTTP ${response.status}.`, response.status, raw);
      }
      throw new ApiError("The POS server returned invalid JSON.", response.status, raw);
    }
  }

  if (!response.ok) {
    throw new ApiError(errorMessage(payload, response.status), response.status, payload);
  }

  return payload as T;
}

export function catalog(): Promise<Catalog> {
  return requestJson<Catalog>("/products.json");
}

export async function connectionToken(tenant: string): Promise<string> {
  const data = await requestJson<ConnectionTokenResponse>(
    "/api/connection_token",
    {
      method: "POST",
      body: JSON.stringify({ tenant }),
    },
  );
  if (!data.secret) throw new Error("The POS server returned an empty connection token.");
  return data.secret;
}

export function terminalIntent(
  tenant: string,
  items: TerminalIntentItem[],
): Promise<TerminalIntentResponse> {
  if (items.length === 0) throw new Error("Cannot create a payment for an empty cart.");
  return requestJson<TerminalIntentResponse>("/api/terminal/intent", {
    method: "POST",
    body: JSON.stringify({ tenant, items }),
  });
}

export function acceptTos(
  version: string,
  tenant?: string | null,
): Promise<{ ok: boolean; version: string }> {
  return requestJson<{ ok: boolean; version: string }>("/api/tos/accept", {
    method: "POST",
    body: JSON.stringify({ version, tenant: tenant ?? null }),
  });
}
