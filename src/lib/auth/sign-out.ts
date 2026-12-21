import { ApiError, logout } from './api';
import { authStore } from './store';

/**
 * Signs out for good: the session cookie on the server first, then this browser's token. Throws when
 * the server didn't answer, because the cookie would sign them straight back in.
 */
export async function signOut(): Promise<void> {
  try {
    await logout();
  } catch (err) {
    // Already signed out there.
    if (!(err instanceof ApiError && err.status === 401)) throw err;
  }
  authStore.clear();
}
