import { useState, useEffect } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
  signInWithCredential,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signInWithPopup,
} from 'firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/user-not-found': 'No account matches that email address.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/email-already-in-use': 'An account already exists with this email address.',
  'auth/weak-password': 'Use a stronger password with at least 6 characters.',
  'auth/network-request-failed': 'Network connection failed. Please try again.',
  'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
};

function getAuthErrorMessage(error: unknown, fallback: string): string {
  const errorCode = error && typeof error === 'object' && 'code' in error ? (error as { code: string }).code : null;

  if (typeof errorCode === 'string' && AUTH_ERROR_MESSAGES[errorCode]) {
    return AUTH_ERROR_MESSAGES[errorCode];
  }

  return fallback;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => isFirebaseConfigured());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error('Firebase is not configured for Google sign-in.');
    try {
      setError(null);
      if (Platform.OS === 'web') {
        await signInWithPopup(auth, new GoogleAuthProvider());
        return;
      }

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
      await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    } catch (err: unknown) {
      const message = err instanceof Error && !('code' in err)
        ? err.message
        : getAuthErrorMessage(err, 'Google sign-in could not be completed.');
      setError(message);
      throw new Error(message);
    }
  };

  const loginAnonymously = async () => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error('Firebase is not configured for guest accounts.');
    try {
      setError(null);
      await signInAnonymously(auth);
    } catch (err: unknown) {
      const message = getAuthErrorMessage(err, 'Could not start a guest account.');
      setError(message);
      throw new Error(message);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error('Firebase is not configured for email sign-in.');

    try {
      setError(null);
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      console.warn('Error signing in with email:', err);
      setError(getAuthErrorMessage(err, 'Unable to sign in with email and password.'));
      throw err;
    }
  };

  const signUpWithEmail = async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    if (!auth) throw new Error('Firebase is not configured for email sign-up.');

    try {
      setError(null);
      await createUserWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      console.warn('Error creating account with email:', err);
      setError(getAuthErrorMessage(err, 'Unable to create a new account with this email.'));
      throw err;
    }
  };

  const logout = async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;

    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Error signing out:', err);
    }
  };

  return { user, loading, error, loginWithGoogle, loginAnonymously, loginWithEmail, signUpWithEmail, logout };
}
