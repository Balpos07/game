import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PLAYER_PROGRESS,
  parsePlayerProgress,
  PLAYER_PROGRESS_KEY,
  type PlayerProgress,
} from '@/lib/playerProgress';
import { storage } from '@/lib/storage';
import { ensureGuestSession, getGuestProgress, getProfile, type ApiProgress } from '@/lib/api';

function applyApiProgress(
  local: PlayerProgress,
  api: ApiProgress,
  extra?: { personalBests?: Record<string, number>; avatarRef?: string },
): PlayerProgress {
  const mergedBests = { ...local.personalBests };
  if (extra?.personalBests) {
    for (const [gameId, best] of Object.entries(extra.personalBests)) {
      if (typeof best === 'number' && Number.isFinite(best)) {
        mergedBests[gameId] = Math.max(mergedBests[gameId] ?? 0, best);
      }
    }
  }
  return {
    ...local,
    xp: api.xp,
    bestDailyStreak: Math.max(local.bestDailyStreak, api.longestStreak),
    currentDailyStreak: api.currentStreak,
    bestStreak: Math.max(local.bestStreak, api.longestStreak),
    lastPlayedDate: api.lastPlayedDay ?? local.lastPlayedDate,
    personalBests: mergedBests,
    ...(extra?.avatarRef ? { avatar: extra.avatarRef } : {}),
  };
}

export function usePlayerProgress(uid: string | null, authLoading: boolean) {
  const [progress, setProgress] = useState<PlayerProgress>(DEFAULT_PLAYER_PROGRESS);
  const [progressOwner, setProgressOwner] = useState<string | null>(null);
  const [localReady, setLocalReady] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const activeUid = useRef<string | null>(uid);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const saved = await storage.getItem(PLAYER_PROGRESS_KEY);
        if (saved && mounted) setProgress(parsePlayerProgress(JSON.parse(saved)));
      } catch (loadError) {
        console.error('Could not load player progress:', loadError);
        if (mounted) setError('Saved progress on this device could not be read.');
      } finally {
        if (mounted) setLocalReady(true);
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!localReady || authLoading) return;
    activeUid.current = uid;
    setStatus('loading');
    let cancelled = false;

    (async () => {
      const saved = await storage.getItem(PLAYER_PROGRESS_KEY);
      const local = saved ? parsePlayerProgress(JSON.parse(saved)) : DEFAULT_PLAYER_PROGRESS;

      try {
        if (uid) {
          const profile = await getProfile();
          if (cancelled) return;
          const accountProgress = applyApiProgress(local, profile.progress, {
            personalBests: profile.personalBests,
            avatarRef: profile.user.avatarRef,
          });
          setProgress(accountProgress);
          setProgressOwner(uid);
        } else {
          await ensureGuestSession();
          const guest = await getGuestProgress();
          if (cancelled) return;
          const guestProgress = applyApiProgress(local, guest.progress);
          setProgress(guestProgress);
          setProgressOwner(null);
        }
        setStatus('ready');
        setError(null);
      } catch (syncError) {
        if (cancelled) return;
        setProgress(local);
        setProgressOwner(uid);
        setStatus('error');
        setError(syncError instanceof Error ? syncError.message : 'Player progress could not be synced.');
      }
    })();

    return () => { cancelled = true; };
  }, [uid, authLoading, localReady, retryCount]);

  useEffect(() => {
    if (!localReady || progressOwner !== uid) return;
    storage.setItem(PLAYER_PROGRESS_KEY, JSON.stringify(progress)).catch(() => undefined);
  }, [progress, localReady, progressOwner, uid]);

  return {
    progress,
    setProgress,
    ready: localReady && !authLoading && progressOwner === uid,
    error,
    cloudConnected: Boolean(uid && status === 'ready'),
    retrySync: () => setRetryCount(current => current + 1),
  };
}
