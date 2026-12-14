import { useEffect, useRef, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { DEFAULT_PLAYER_PROGRESS, mergePlayerProgress, parsePlayerProgress, PLAYER_PROGRESS_KEY, type PlayerProgress } from '@/lib/playerProgress';
import { getFirebaseDb } from '@/lib/firebase';
import { storage } from '@/lib/storage';

type CloudSync = {
  uid: string | null;
  status: 'loading' | 'ready' | 'error';
  error: string | null;
};

export function usePlayerProgress(uid: string | null, authLoading: boolean) {
  const [progress, setProgress] = useState<PlayerProgress>(DEFAULT_PLAYER_PROGRESS);
  const [progressOwner, setProgressOwner] = useState<string | null>(null);
  const [localReady, setLocalReady] = useState(false);
  const [cloudSync, setCloudSync] = useState<CloudSync>({ uid: null, status: 'loading', error: null });
  const [retryCount, setRetryCount] = useState(0);
  const cloudWriteQueue = useRef<Promise<void>>(Promise.resolve());
  const activeUid = useRef<string | null>(uid);

  const ready = localReady && !authLoading && progressOwner === uid && (
    !uid || (cloudSync.uid === uid && cloudSync.status !== 'loading')
  );

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const saved = await storage.getItem(PLAYER_PROGRESS_KEY);
        if (saved && isMounted) setProgress(parsePlayerProgress(JSON.parse(saved)));
        if (isMounted) setProgressOwner(null);
      } catch (error) {
        console.error('Could not load player progress:', error);
        if (isMounted) setCloudSync(current => ({ ...current, error: 'Saved progress on this device could not be read.' }));
      } finally {
        if (isMounted) setLocalReady(true);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (!localReady || authLoading) return;
    activeUid.current = uid;

    if (!uid) {
      let isMounted = true;
      (async () => {
        try {
          const guestProgress = await storage.getItem(PLAYER_PROGRESS_KEY);
          if (isMounted) {
            setProgress(guestProgress ? parsePlayerProgress(JSON.parse(guestProgress)) : DEFAULT_PLAYER_PROGRESS);
            setProgressOwner(null);
            setCloudSync({ uid: null, status: 'ready', error: null });
          }
        } catch (error) {
          console.error('Could not restore guest progress:', error);
          if (isMounted) setCloudSync({ uid: null, status: 'error', error: 'Guest progress could not be restored.' });
        }
      })();
      return;
    }

    let cancelled = false;
    let fallbackProgress = DEFAULT_PLAYER_PROGRESS;

    const syncAccountProgress = async () => {
      const db = getFirebaseDb();
      if (!db) throw new Error('Cloud progress is unavailable because Firebase is not configured.');

      const accountLocal = await storage.getItem(`${PLAYER_PROGRESS_KEY}:${uid}`);
      const guestLocal = await storage.getItem(PLAYER_PROGRESS_KEY);
      const guestLocalProgress = accountLocal
        ? parsePlayerProgress(JSON.parse(accountLocal))
        : (guestLocal ? parsePlayerProgress(JSON.parse(guestLocal)) : DEFAULT_PLAYER_PROGRESS);
      fallbackProgress = guestLocalProgress;

      const profileRef = doc(db, 'profiles', uid);
      const profileSnapshot = await getDoc(profileRef);
      const profileData = profileSnapshot.data();
      const accountProgress = profileData?.playerProgress
        ? parsePlayerProgress(profileData.playerProgress)
        : DEFAULT_PLAYER_PROGRESS;
      const mergedProgress = mergePlayerProgress(guestLocalProgress, accountProgress);
      const accountProgressJson = JSON.stringify(accountProgress);

      if (!profileData?.playerProgress || JSON.stringify(mergedProgress) !== accountProgressJson) {
        await setDoc(profileRef, {
          playerProgress: mergedProgress,
          playerProgressUpdatedAt: Date.now(),
        }, { merge: true });
      }

      if (cancelled) return;
      setProgress(mergedProgress);
      setProgressOwner(uid);
      setCloudSync({ uid, status: 'ready', error: null });
    };

    syncAccountProgress().catch((error: unknown) => {
      console.error('Could not sync player progress:', error);
      if (cancelled) return;
      setProgress(fallbackProgress);
      setProgressOwner(uid);
      setCloudSync({
        uid,
        status: 'error',
        error: error instanceof Error ? error.message : 'Player progress could not be synced.',
      });
    });

    return () => {
      cancelled = true;
    };
  }, [uid, authLoading, localReady, retryCount]);

  useEffect(() => {
    if (!localReady || progressOwner !== uid) return;
    (async () => {
      try {
        const key = uid ? `${PLAYER_PROGRESS_KEY}:${uid}` : PLAYER_PROGRESS_KEY;
        await storage.setItem(key, JSON.stringify(progress));
      } catch (error) {
        console.error('Could not save local player progress:', error);
      }
    })();
  }, [progress, localReady, progressOwner, uid]);

  useEffect(() => {
    if (!uid || cloudSync.uid !== uid || cloudSync.status !== 'ready') return;

    const payload = {
      playerProgress: progress,
      playerProgressUpdatedAt: Date.now(),
    };
    cloudWriteQueue.current = cloudWriteQueue.current
      .catch(() => undefined)
      .then(async () => {
        const db = getFirebaseDb();
        if (!db) return;
        await setDoc(doc(db, 'profiles', uid), payload, { merge: true });
        if (activeUid.current === uid) {
          setCloudSync(current => current.uid === uid ? { ...current, error: null } : current);
        }
      })
      .catch((error: unknown) => {
        console.error('Could not save player progress to the account:', error);
        if (activeUid.current === uid) {
          setCloudSync(current => current.uid === uid
            ? {
                ...current,
                error: error instanceof Error ? error.message : 'Player progress could not be saved to your account.',
              }
            : current);
        }
      });
  }, [progress, uid, cloudSync.uid, cloudSync.status]);

  return {
    progress,
    setProgress,
    ready,
    error: cloudSync.error,
    cloudConnected: Boolean(uid && cloudSync.uid === uid && cloudSync.status === 'ready'),
    retrySync: () => {
      setCloudSync(current => ({ uid, status: 'loading', error: null }));
      setRetryCount(current => current + 1);
    },
  };
}
