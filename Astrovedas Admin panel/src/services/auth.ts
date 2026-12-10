import { createStore } from '../utils/store';
import { db } from './db';
import { http, refreshAccessToken, setAccessToken, setUnauthorizedHandler } from './http';

type Stage = 'signed-out' | 'needs-code' | 'signed-in';

interface AuthState {
  stage: Stage;
  purpose: 'login' | 'reset';
  attemptsLeft: number;
  lockedUntil: number | null;
  resetEmail: string | null;
  resetToken: string | null;
  initialized: boolean;
}

interface AdminUserDto {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
}

interface AdminTokenDto {
  access_token: string;
  token_type: string;
  admin: AdminUserDto;
}

const STORAGE_KEY = 'av-admin-auth';

function load(): AuthState {
  const fallback: AuthState = {
    stage: 'signed-out',
    purpose: 'login',
    attemptsLeft: 5,
    lockedUntil: null,
    resetEmail: null,
    resetToken: null,
    initialized: false,
  };
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<AuthState>), initialized: false } : fallback;
  } catch {
    return fallback;
  }
}

export const authStore = createStore<AuthState>(load());
authStore.subscribe(() => {
  const { initialized: _init, ...persistable } = authStore.get();
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
});

export class AuthError extends Error {}

function syncAdminProfile(admin: AdminUserDto) {
  db.admin.set((prev) => ({
    ...prev,
    name: admin.full_name,
    email: admin.email,
  }));
}

setUnauthorizedHandler(() => {
  setAccessToken(null);
  authStore.set((s) => ({ ...s, stage: 'signed-out', purpose: 'login' }));
});

export async function restoreSession(): Promise<boolean> {
  if (authStore.get().stage !== 'signed-in') {
    authStore.set((s) => ({ ...s, initialized: true }));
    return false;
  }
  try {
    const token = await refreshAccessToken();
    if (!token) {
      authStore.set((s) => ({ ...s, stage: 'signed-out', initialized: true }));
      return false;
    }
    const admin = await http.get<AdminUserDto>('/api/v1/admin/me');
    syncAdminProfile(admin);
    authStore.set((s) => ({ ...s, stage: 'signed-in', initialized: true }));
    return true;
  } catch {
    setAccessToken(null);
    authStore.set((s) => ({ ...s, stage: 'signed-out', initialized: true }));
    return false;
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  try {
    const data = await http.post<AdminTokenDto>(
      '/api/v1/admin/login',
      { email: email.trim().toLowerCase(), password },
      true,
    );
    setAccessToken(data.access_token);
    syncAdminProfile(data.admin);
    authStore.set((s) => ({
      ...s,
      stage: 'signed-in',
      purpose: 'login',
      attemptsLeft: 5,
      lockedUntil: null,
      initialized: true,
    }));
  } catch (err) {
    throw new AuthError(err instanceof Error ? err.message : 'Email or password is incorrect.');
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  try {
    await http.post('/api/v1/admin/forgot-password', { email: normalized }, true);
    authStore.set((s) => ({
      ...s,
      stage: 'signed-out',
      purpose: 'reset',
      attemptsLeft: 5,
      resetEmail: normalized,
      resetToken: null,
    }));
  } catch (err) {
    throw new AuthError(err instanceof Error ? err.message : 'This email is not the registered admin email.');
  }
}

export async function verifyCode(code: string): Promise<'login' | 'reset'> {
  const state = authStore.get();
  if (!state.resetEmail) {
    throw new AuthError('Please enter your admin email first.');
  }
  try {
    const data = await http.post<{ reset_token: string }>(
      '/api/v1/admin/verify-reset-code',
      { email: state.resetEmail, code },
      true,
    );
    authStore.set((s) => ({
      ...s,
      stage: 'signed-out',
      resetToken: data.reset_token,
      attemptsLeft: 5,
      lockedUntil: null,
    }));
    return 'reset';
  } catch (err) {
    throw new AuthError(err instanceof Error ? err.message : 'Invalid verification code.');
  }
}

export async function resendCode(): Promise<void> {
  const email = authStore.get().resetEmail;
  if (!email) return;
  await http.post('/api/v1/admin/forgot-password', { email }, true);
}

export async function resetPassword(newPassword: string): Promise<void> {
  const token = authStore.get().resetToken;
  if (!token) throw new AuthError('Reset session expired. Please request a new code.');
  try {
    await http.post(
      '/api/v1/admin/reset-password',
      { reset_token: token, new_password: newPassword },
      true,
    );
    authStore.set((s) => ({
      ...s,
      stage: 'signed-out',
      purpose: 'login',
      resetEmail: null,
      resetToken: null,
    }));
  } catch (err) {
    throw new AuthError(err instanceof Error ? err.message : 'Failed to reset password.');
  }
}

export async function changePassword(current: string, next: string): Promise<void> {
  try {
    await http.post('/api/v1/admin/change-password', {
      current_password: current,
      new_password: next,
    });
  } catch (err) {
    throw new AuthError(err instanceof Error ? err.message : 'Current password is incorrect.');
  }
}

export function signOut(): void {
  void http.post('/api/v1/admin/logout', undefined, true).catch(() => undefined);
  setAccessToken(null);
  authStore.set((s) => ({
    ...s,
    stage: 'signed-out',
    purpose: 'login',
    attemptsLeft: 5,
    lockedUntil: null,
  }));
}
