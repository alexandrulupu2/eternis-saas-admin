export interface AuthSession {
  token: string;
  userId: number;
  role: 'ADMIN' | 'USER' | string;
  email: string;
  expiresAt: number;
}

const STORAGE_KEY = 'eternis_auth_session';

export function setAuthSession(session: Omit<AuthSession, 'expiresAt'>): void {
  if (typeof window === 'undefined') return;
  const data: AuthSession = {
    ...session,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24 ore
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.token || !parsed.role || !parsed.userId || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

/**
 * Functia isAuth() - verifica daca utilizatorul este autentificat valid
 */
export function isAuth(): boolean {
  return getAuthSession() !== null;
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}
