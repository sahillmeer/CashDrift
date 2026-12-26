import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createDefaultCustomization,
  getThemeMetaColor,
  moveHomeSection,
  normalizeCustomization,
  resetAppearanceOnly,
  resetDashboardLayoutOnly,
  toggleHomeSectionVisibility,
  type CustomizationPreset,
  type CustomizationSettings,
  type DensityMode,
  type FontPairId,
  type HomeSectionId,
  type MotionMode,
  type PaletteId,
  type ThemePreference,
} from '@/customization/model';
import { createEntityId } from '@/finance/models';
import { syncAndroidStatusBar } from '@/native/androidBridge';
import {
  loadSnapshot,
  putCustomization,
  putPreset,
  removePreset,
} from '@/storage/repository';

export type ThemeMode = 'light' | 'dark';
export type { DensityMode, FontPairId, MotionMode, PaletteId, ThemePreference };

interface ThemeContextValue {
  /** Resolved visual light/dark mode */
  theme: ThemeMode;
  themePreference: ThemePreference;
  palette: PaletteId;
  fontPair: FontPairId;
  density: DensityMode;
  motion: MotionMode;
  customization: CustomizationSettings;
  customPresets: CustomizationPreset[];
  customizationReady: boolean;
  setTheme: (theme: ThemeMode) => void;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  setPalette: (palette: PaletteId) => void;
  setFontPair: (fontPair: FontPairId) => void;
  setDensity: (density: DensityMode) => void;
  setMotion: (motion: MotionMode) => void;
  toggleHomeSection: (id: HomeSectionId) => { blockedReason?: string };
  reorderHomeSection: (id: HomeSectionId, direction: 'up' | 'down') => void;
  applySettings: (settings: CustomizationSettings) => void;
  updatePreferences: (patch: Partial<CustomizationSettings>) => void;
  saveCustomPreset: (name: string, description?: string) => Promise<CustomizationPreset>;
  deleteCustomPreset: (id: string) => Promise<void>;
  resetAppearance: () => void;
  resetDashboardLayout: () => void;
  resetAllCustomization: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [customization, setCustomization] = useState<CustomizationSettings>(createDefaultCustomization);
  const [customPresets, setCustomPresets] = useState<CustomizationPreset[]>([]);
  const [customizationReady, setCustomizationReady] = useState(false);
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(getSystemTheme);

  const theme: ThemeMode =
    customization.themePreference === 'system' ? systemTheme : customization.themePreference;

  // Hydrate strictly from IndexedDB (single source of truth)
  useEffect(() => {
    let active = true;
    loadSnapshot()
      .then((snap) => {
        if (!active) return;
        setCustomization(snap.customization);
        setCustomPresets(snap.customPresets);
        setCustomizationReady(true);
      })
      .catch(() => {
        if (active) setCustomizationReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Refresh live when a local backup is restored
  useEffect(() => {
    const onRestored = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          customization?: CustomizationSettings;
          customPresets?: CustomizationPreset[];
        }>
      ).detail;
      if (detail?.customization) {
        setCustomization(normalizeCustomization(detail.customization));
      }
      if (Array.isArray(detail?.customPresets)) {
        setCustomPresets(
          detail.customPresets.map((p) => ({
            ...p,
            builtIn: false,
            settings: normalizeCustomization(p.settings),
          }))
        );
      }
    };
    window.addEventListener('cashdrift:snapshot-restored', onRestored);
    return () => window.removeEventListener('cashdrift:snapshot-restored', onRestored);
  }, []);

  // Track OS color scheme changes live when 'system' preference is active
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Apply live design attributes onto document root (IndexedDB remains sole source of truth)
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-palette', customization.palette);
    root.setAttribute('data-font', customization.fontPair);
    root.setAttribute('data-density', customization.density);
    root.setAttribute('data-motion', customization.motion);

    const metaColor = getThemeMetaColor(customization.palette, theme);
    root.style.backgroundColor = metaColor;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', metaColor);
    }
    // Mirror a tiny non-financial paint hint strictly to avoid a white cold-start flash
    if (customizationReady) {
      try {
        window.localStorage.setItem(
          'cashdrift-boot-hint',
          JSON.stringify({ theme, palette: customization.palette, bg: metaColor })
        );
      } catch {
        // Ignore storage restrictions
      }
    }
    void syncAndroidStatusBar(theme, metaColor);
  }, [theme, customization, customizationReady]);

  const commitCustomization = useCallback((updater: (prev: CustomizationSettings) => CustomizationSettings) => {
    setCustomization((prev) => {
      const next = normalizeCustomization(updater(prev));
      void putCustomization(next).catch(() => {
        // Non-fatal fallback keeps live UI responsive if IDB unavailable
      });
      return next;
    });
  }, []);

  const setThemePreference = useCallback(
    (pref: ThemePreference) => commitCustomization((prev) => ({ ...prev, themePreference: pref })),
    [commitCustomization]
  );

  const setPalette = useCallback(
    (palette: PaletteId) => commitCustomization((prev) => ({ ...prev, palette })),
    [commitCustomization]
  );

  const setFontPair = useCallback(
    (fontPair: FontPairId) => commitCustomization((prev) => ({ ...prev, fontPair })),
    [commitCustomization]
  );

  const setDensity = useCallback(
    (density: DensityMode) => commitCustomization((prev) => ({ ...prev, density })),
    [commitCustomization]
  );

  const setMotion = useCallback(
    (motion: MotionMode) => commitCustomization((prev) => ({ ...prev, motion })),
    [commitCustomization]
  );

  const toggleHomeSection = useCallback(
    (id: HomeSectionId) => {
      let reason: string | undefined;
      commitCustomization((prev) => {
        const res = toggleHomeSectionVisibility(prev.homeSections, id);
        reason = res.blockedReason;
        return { ...prev, homeSections: res.sections };
      });
      return { blockedReason: reason };
    },
    [commitCustomization]
  );

  const reorderHomeSection = useCallback(
    (id: HomeSectionId, direction: 'up' | 'down') => {
      commitCustomization((prev) => ({
        ...prev,
        homeSections: moveHomeSection(prev.homeSections, id, direction),
      }));
    },
    [commitCustomization]
  );

  const applySettings = useCallback(
    (settings: CustomizationSettings) => {
      commitCustomization(() => settings);
    },
    [commitCustomization]
  );

  const updatePreferences = useCallback(
    (patch: Partial<CustomizationSettings>) => {
      commitCustomization((prev) => ({ ...prev, ...patch }));
    },
    [commitCustomization]
  );

  const saveCustomPreset = useCallback(
    async (name: string, description = 'Saved custom preset') => {
      const preset: CustomizationPreset = {
        id: createEntityId('preset'),
        name: name.trim(),
        description,
        builtIn: false,
        settings: normalizeCustomization(customization),
        createdAt: Date.now(),
      };
      await putPreset(preset);
      setCustomPresets((prev) => [preset, ...prev]);
      return preset;
    },
    [customization]
  );

  const deleteCustomPreset = useCallback(async (id: string) => {
    await removePreset(id);
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const resetAppearance = useCallback(
    () => commitCustomization((prev) => resetAppearanceOnly(prev)),
    [commitCustomization]
  );

  const resetDashboardLayout = useCallback(
    () => commitCustomization((prev) => resetDashboardLayoutOnly(prev)),
    [commitCustomization]
  );

  const resetAllCustomization = useCallback(
    () => commitCustomization(() => createDefaultCustomization()),
    [commitCustomization]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themePreference: customization.themePreference,
      palette: customization.palette,
      fontPair: customization.fontPair,
      density: customization.density,
      motion: customization.motion,
      customization,
      customPresets,
      customizationReady,
      setTheme: setThemePreference,
      setThemePreference,
      toggleTheme: () =>
        commitCustomization((prev) => {
          const resolved = prev.themePreference === 'system' ? systemTheme : prev.themePreference;
          return { ...prev, themePreference: resolved === 'light' ? 'dark' : 'light' };
        }),
      setPalette,
      setFontPair,
      setDensity,
      setMotion,
      toggleHomeSection,
      reorderHomeSection,
      applySettings,
      updatePreferences,
      saveCustomPreset,
      deleteCustomPreset,
      resetAppearance,
      resetDashboardLayout,
      resetAllCustomization,
    }),
    [
      theme,
      customization,
      customPresets,
      customizationReady,
      systemTheme,
      commitCustomization,
      setThemePreference,
      setPalette,
      setFontPair,
      setDensity,
      setMotion,
      toggleHomeSection,
      reorderHomeSection,
      applySettings,
      updatePreferences,
      saveCustomPreset,
      deleteCustomPreset,
      resetAppearance,
      resetDashboardLayout,
      resetAllCustomization,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
