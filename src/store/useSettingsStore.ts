import { create } from 'zustand';
import { storage } from '@/lib/storage';

const SETTINGS_STORAGE_KEY = 'play-along-settings-v1';

type PersistedSettings = {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
};

type SettingsState = PersistedSettings & {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setSoundEnabled: (value: boolean) => void;
  setHapticsEnabled: (value: boolean) => void;
  toggleSound: () => void;
  toggleHaptics: () => void;
};

function persist(settings: PersistedSettings) {
  void storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  soundEnabled: true,
  hapticsEnabled: true,
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    const raw = await storage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
        set({
          soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
          hapticsEnabled: typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
          hydrated: true,
        });
        return;
      } catch {
        // Fallback to defaults if stored settings are malformed
      }
    }
    set({ hydrated: true });
  },

  setSoundEnabled: (value) => {
    const next = { soundEnabled: value, hapticsEnabled: get().hapticsEnabled };
    set(next);
    persist(next);
  },

  setHapticsEnabled: (value) => {
    const next = { soundEnabled: get().soundEnabled, hapticsEnabled: value };
    set(next);
    persist(next);
  },

  toggleSound: () => {
    get().setSoundEnabled(!get().soundEnabled);
  },

  toggleHaptics: () => {
    get().setHapticsEnabled(!get().hapticsEnabled);
  },
}));
