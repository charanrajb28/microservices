export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  usnOrEmployeeId: string | null;
  department: string | null;
  phone: string | null;
  semester: number | null;
  roles: string[];
  status: string;
}

const ACCESS_KEY = 'clms_access_token';
const REFRESH_KEY = 'clms_refresh_token';
const USER_KEY = 'clms_user';

export function getStoredAuth(): {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
} {
  if (typeof window === 'undefined') {
    return { accessToken: null, refreshToken: null, user: null };
  }
  const accessToken = localStorage.getItem(ACCESS_KEY);
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  const userRaw = localStorage.getItem(USER_KEY);
  return {
    accessToken,
    refreshToken,
    user: userRaw ? (JSON.parse(userRaw) as AuthUser) : null,
  };
}

export function setStoredAuth(data: {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}) {
  localStorage.setItem(ACCESS_KEY, data.accessToken);
  localStorage.setItem(REFRESH_KEY, data.refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
}

export function clearStoredAuth() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit = {},
  retryOnAuth = true
): Promise<{ success: boolean; data: T; meta?: Record<string, unknown> }> {
  const { accessToken, refreshToken } = getStoredAuth();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && retryOnAuth && refreshToken) {
    const refreshRes = await fetch(`${API_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (refreshRes.ok) {
      const refreshed = await refreshRes.json();
      setStoredAuth(refreshed.data);
      return apiRequest<T>(path, options, false);
    } else {
      clearStoredAuth();
    }
  }

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json?.error?.message || `Request failed (${res.status})`);
  }
  return json;
}
