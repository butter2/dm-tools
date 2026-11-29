import { create } from 'zustand';
import type { AppSettings } from '../types/models';

const STORAGE_KEY = 'dm-tools-settings';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  wakeLockMode: 'session-only',
  scriptFontSize: 'md',
  defaultRuleset: '5e-2014',
};

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function applyThemeToDocument(theme: AppSettings['theme']): void {
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
}

interface SettingsState extends AppSettings {
  updateSettings: (partial: Partial<AppSettings>) => void;
}

const initial = loadSettings();

export const useSettingsStore = create<SettingsState>((set) => ({
  ...initial,
  updateSettings: (partial) =>
    set((state) => {
      const next: AppSettings = {
        theme: partial.theme ?? state.theme,
        wakeLockMode: partial.wakeLockMode ?? state.wakeLockMode,
        scriptFontSize: partial.scriptFontSize ?? state.scriptFontSize,
        defaultRuleset: partial.defaultRuleset ?? state.defaultRuleset,
      };
      saveSettings(next);
      if (partial.theme !== undefined) {
        applyThemeToDocument(next.theme);
      }
      return next;
    }),
}));
