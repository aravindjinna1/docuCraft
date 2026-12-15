const TOKEN_STORAGE_KEY = "docuforge_auth_token";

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
  const BASE = "";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`${BASE}/api/auth/me`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
      },
      credentials: "include",
      signal: controller.signal,
    });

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
  } finally {
    clearTimeout(timeout);
  }
}
