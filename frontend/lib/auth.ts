const TOKEN_STORAGE_KEY = "docuforge_auth_token";
const DEFAULT_FALLBACK_API_URL =
  "https://ais-pre-3lkcp53sovpd3wzrote43c-542114599668.asia-east1.run.app";

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(
  /\/+$/,
  ""
);

export const FALLBACK_API_URL = (
  process.env.NEXT_PUBLIC_FALLBACK_API_URL ||
  (API_BASE_URL ? DEFAULT_FALLBACK_API_URL : "")
).replace(/\/+$/, "");

let fallbackUntil = 0;

function getApiCandidates(): string[] {
  const candidates: string[] = [];
  if (API_BASE_URL) {
    if (Date.now() < fallbackUntil && FALLBACK_API_URL) {
      candidates.push(FALLBACK_API_URL, API_BASE_URL);
    } else {
      candidates.push(API_BASE_URL);
      if (FALLBACK_API_URL && FALLBACK_API_URL !== API_BASE_URL) {
        candidates.push(FALLBACK_API_URL);
      }
    }
  } else {
    candidates.push("");
    if (FALLBACK_API_URL) {
      candidates.push(FALLBACK_API_URL);
    }
  }
  return candidates;
}

const FAILOVER_STATUSES = new Set([502, 503, 504]);

export async function apiFetch(
  path: string,
  options: RequestInit = {},
  timeoutMs?: number
): Promise<Response> {
  const candidates = getApiCandidates();
  const externalSignal = options.signal;
  let lastError: unknown = null;
  let lastResponse: Response | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const base = candidates[i];
    if (externalSignal?.aborted) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }

    const attemptController = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => attemptController.abort();
    externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

    const timeoutId =
      timeoutMs && timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            attemptController.abort();
          }, timeoutMs)
        : null;

    try {
      const res = await fetch(`${base}${path}`, {
        ...options,
        signal: attemptController.signal,
      });

      const hasNext = i < candidates.length - 1;
      if (FAILOVER_STATUSES.has(res.status) && hasNext) {
        lastResponse = res;
        continue;
      }

      if (i > 0 && API_BASE_URL && base === FALLBACK_API_URL) {
        fallbackUntil = Date.now() + 30_000;
      } else if (i === 0 && base === API_BASE_URL) {
        fallbackUntil = 0;
      }

      return res;
    } catch (err) {
      if (externalSignal?.aborted) {
        throw err;
      }
      if (timedOut && i === candidates.length - 1) {
        throw new Error(`Request timed out after ${timeoutMs}ms: ${path}`);
      }
      lastError = err;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError instanceof Error ? lastError : new Error(`Request failed: ${path}`);
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token?: string | null): void {
  if (typeof window === "undefined" || !token) return;
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiAuthMe(): Promise<
  { loggedIn: false } | { loggedIn: true; user: { userId: string; email?: string } }
> {
  try {
    const res = await apiFetch(
      "/api/auth/me",
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        credentials: "include",
      },
      8000
    );

    if (!res.ok) {
      if (res.status === 401) {
        clearStoredToken();
      }
      return { loggedIn: false };
    }

    const json = (await res.json()) as {
      success: true;
      user: { userId: string; email?: string };
    };

    if (!json?.success) return { loggedIn: false };
    return { loggedIn: true, user: json.user };
  } catch {
    return { loggedIn: false };
  }
}
