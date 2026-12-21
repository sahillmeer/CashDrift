import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  applyPreferences,
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type Preferences,
  type PreferencesPatch,
} from "./preferences";
import { getTheme, type ThemeDef } from "./themes";

interface ThemeContextValue {
  prefs: Preferences;
  theme: ThemeDef;
  updatePrefs: (patch: PreferencesPatch) => void;
  resetPrefs: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(() => loadPreferences());

  useEffect(() => {
    applyPreferences(prefs);
    savePreferences(prefs);
  }, [prefs]);

  const updatePrefs = useCallback((patch: PreferencesPatch) => {
    setPrefs((prev) => ({
      ...prev,
      ...patch,
      accents: { ...prev.accents, ...(patch.accents ?? {}) },
      dashboard: { ...prev.dashboard, ...(patch.dashboard ?? {}) },
      profile: { ...prev.profile, ...(patch.profile ?? {}) },
      financial: { ...prev.financial, ...(patch.financial ?? {}) },
      privacy: { ...prev.privacy, ...(patch.privacy ?? {}) },
    }));
  }, []);

  const resetPrefs = useCallback(() => {
    // Restore built-in defaults but keep the user's saved custom presets.
    setPrefs((prev) => ({ ...structuredClone(DEFAULT_PREFERENCES), customPresets: prev.customPresets }));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ prefs, theme: getTheme(prefs.themeId), updatePrefs, resetPrefs }),
    [prefs, updatePrefs, resetPrefs],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
