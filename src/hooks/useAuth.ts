import { useEffect, useState } from 'react';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';
import {
  apiRequest,
  clearAuth,
  ensureGuestSession,
  getMe,
  getStoredAccessToken,
  offlineProgressFromLocal,
  saveAuthResult,
  type ApiAuthResult,
  type ApiUser,
  ApiError,
} from '@/lib/api';
import { PLAYER_PROGRESS_KEY, parsePlayerProgress } from '@/lib/playerProgress';
import { storage } from '@/lib/storage';

export type AppUser = ApiUser & { uid: string; isAnonymous: boolean };

export function useAuth() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const accessToken = await getStoredAccessToken();
        if (accessToken) {
          const result = await getMe();
          if (mounted) setUser({ ...result.user, uid: result.user.id, isAnonymous: false });
        } else {
          await ensureGuestSession();
          if (mounted) setUser(null);
        }
      } catch (authError) {
        if (mounted) setUser(null);
        void ensureGuestSession().catch(() => {});
        console.warn('Could not restore the backend session:', authError);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const loginWithGoogle = async () => {
    if (Platform.OS === 'web') {
      throw new Error('Google sign-in is not configured for the web build yet.');
    }
    try {
      setError(null);
      const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
      const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
      if (!webClientId) {
        throw new Error('Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID before enabling Google sign-in on mobile.');
      }
      if (Platform.OS === 'ios' && !iosClientId) {
        throw new Error('Add EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID before enabling Google sign-in on iOS.');
      }

      GoogleSignin.configure({ webClientId, iosClientId });
      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      }
      const response = await GoogleSignin.signIn();
      if (response.type === 'cancelled') return;
      const idToken = response.data.idToken ?? (await GoogleSignin.getTokens()).idToken;
      if (!idToken) throw new Error('Google did not return an ID token. Check the OAuth client configuration.');
      const guestToken = await ensureGuestSession();
      const result = await apiRequest<ApiAuthResult>('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken, guestToken }),
      }, { allowGuest: false });
      await saveAuthResult(result);
      setUser({ ...result.user, uid: result.user.id, isAnonymous: false });
    } catch (err: unknown) {
      const message = err instanceof ApiError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'Google sign-in could not be completed.';
      setError(message);
      throw new Error(message);
    }
  };

  const loginAnonymously = async () => {
    try {
      setError(null);
      await ensureGuestSession();
      setUser(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not start a guest account.';
      setError(message);
      throw new Error(message);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    try {
      setError(null);
      const guestToken = await ensureGuestSession();
      const saved = await storage.getItem(PLAYER_PROGRESS_KEY);
      const offlineProgress = saved
        ? offlineProgressFromLocal(parsePlayerProgress(JSON.parse(saved)))
        : undefined;
      const result = await apiRequest<ApiAuthResult>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), password, guestToken, offlineProgress }),
      }, { allowGuest: false });
      await saveAuthResult(result);
      setUser({ ...result.user, uid: result.user.id, isAnonymous: false });
    } catch (err: unknown) {
      console.warn('Error signing in with email:', err);
      let message = 'Unable to sign in with email and password.';
      if (err instanceof ApiError) {
        if (err.code === 'INVALID_CREDENTIALS') {
          message = 'The email or password is incorrect.';
        } else if (err.code === 'ACCOUNT_SUSPENDED') {
          message = 'This account has been suspended.';
        } else if (err.status === 400) {
          message = 'Enter a valid email and a password of at least 8 characters.';
        } else if (err.status !== 0) {
          message = err.message;
        } else {
          message = 'Could not connect to the UNPACK backend. Check your internet connection and try again.';
        }
      }
      setError(message);
      throw new Error(message);
    }
  };

  const signUpWithEmail = async (email: string, password: string) => {
    try {
      setError(null);
      const guestToken = await ensureGuestSession();
      const saved = await storage.getItem(PLAYER_PROGRESS_KEY);
      const offlineProgress = saved
        ? offlineProgressFromLocal(parsePlayerProgress(JSON.parse(saved)))
        : undefined;
      const displayName = email.split('@')[0].slice(0, 40);
      const result = await apiRequest<ApiAuthResult>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), password, displayName, guestToken, offlineProgress }),
      }, { allowGuest: false });
      await saveAuthResult(result);
      setUser({ ...result.user, uid: result.user.id, isAnonymous: false });
    } catch (err: unknown) {
      console.warn('Error creating account with email:', err);
      let message = 'Unable to create a new account with this email.';
      if (err instanceof ApiError) {
        if (err.code === 'EMAIL_TAKEN') {
          message = 'An account already exists with this email address.';
        } else if (err.status === 400) {
          message = 'Enter a valid email and a password of at least 8 characters.';
        } else if (err.status === 0) {
          message = 'Could not connect to the UNPACK backend. Check your internet connection and try again.';
        } else {
          message = err.message;
        }
      }
      setError(message);
      throw new Error(message);
    }
  };

  const logout = async () => {
    await clearAuth();
    await ensureGuestSession();
    setUser(null);
  };

  return { user, loading, error, loginWithGoogle, loginAnonymously, loginWithEmail, signUpWithEmail, logout };
}
