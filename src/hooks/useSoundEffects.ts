import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSettingsStore } from '@/store/useSettingsStore';

type WebAudioContext = {
  currentTime: number;
  state: string;
  destination: AudioNode;
  resume: () => Promise<void>;
  createOscillator: () => OscillatorNode;
  createGain: () => GainNode;
};

let sharedAudioCtx: WebAudioContext | null = null;

function getWebAudioContext(): WebAudioContext | null {
  if (Platform.OS !== 'web') return null;
  if (typeof window === 'undefined') return null;
  const globalObj = window as unknown as {
    AudioContext?: new () => WebAudioContext;
    webkitAudioContext?: new () => WebAudioContext;
  };
  const AudioCtor = globalObj.AudioContext ?? globalObj.webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone({
  frequency,
  endFrequency,
  duration = 0.08,
  delay = 0,
  volume = 0.08,
  type = 'sine',
}: {
  frequency: number;
  endFrequency?: number;
  duration?: number;
  delay?: number;
  volume?: number;
  type?: OscillatorType;
}) {
  const ctx = getWebAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const end = start + duration;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency) {
      osc.frequency.exponentialRampToValueAtTime(endFrequency, end);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  } catch {
    // Audio playback is best-effort
  }
}

export function useSoundEffects() {
  const isSoundOn = () => useSettingsStore.getState().soundEnabled;
  const isHapticsOn = () => useSettingsStore.getState().hapticsEnabled;

  const playClick = async () => {
    if (isSoundOn()) {
      playTone({ frequency: 440, endFrequency: 600, duration: 0.045, volume: 0.045, type: 'sine' });
    }
    if (isHapticsOn()) {
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // Haptics not available or supported
      }
    }
  };

  const playCorrect = async (streak = 0) => {
    if (isSoundOn()) {
      // Gentle pitch climb as player builds a streak
      const boost = Math.min(streak, 6) * 24;
      playTone({ frequency: 523.25 + boost, duration: 0.11, volume: 0.075, type: 'triangle' });
      playTone({ frequency: 659.25 + boost, duration: 0.16, delay: 0.075, volume: 0.08, type: 'triangle' });
    }
    if (isHapticsOn()) {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }
  };

  const playWrong = async () => {
    if (isSoundOn()) {
      playTone({ frequency: 220, endFrequency: 175, duration: 0.13, volume: 0.065, type: 'triangle' });
      playTone({ frequency: 170, endFrequency: 130, duration: 0.18, delay: 0.09, volume: 0.055, type: 'sine' });
    }
    if (isHapticsOn()) {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {
        // ignore
      }
    }
  };

  const playStreak = async () => {
    if (isSoundOn()) {
      playTone({ frequency: 523.25, duration: 0.09, delay: 0, volume: 0.07, type: 'triangle' });
      playTone({ frequency: 659.25, duration: 0.09, delay: 0.065, volume: 0.075, type: 'triangle' });
      playTone({ frequency: 783.99, duration: 0.18, delay: 0.13, volume: 0.085, type: 'triangle' });
    }
    if (isHapticsOn()) {
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      } catch {
        // ignore
      }
    }
  };

  const playTick = async () => {
    if (isSoundOn()) {
      playTone({ frequency: 880, endFrequency: 720, duration: 0.035, volume: 0.03, type: 'sine' });
    }
    if (isHapticsOn()) {
      try {
        await Haptics.selectionAsync();
      } catch {
        // ignore
      }
    }
  };

  const playFinished = async () => {
    if (isSoundOn()) {
      playTone({ frequency: 523.25, duration: 0.13, delay: 0, volume: 0.07, type: 'triangle' });
      playTone({ frequency: 659.25, duration: 0.13, delay: 0.09, volume: 0.07, type: 'triangle' });
      playTone({ frequency: 783.99, duration: 0.15, delay: 0.18, volume: 0.075, type: 'triangle' });
      playTone({ frequency: 1046.5, duration: 0.34, delay: 0.27, volume: 0.08, type: 'triangle' });
    }
    if (isHapticsOn()) {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // ignore
      }
    }
  };

  return { playClick, playCorrect, playWrong, playStreak, playTick, playFinished };
}
