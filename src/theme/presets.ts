import {
  DEFAULT_PREFERENCES,
  SECTION_ORDER,
  type NamedPreset,
  type Preferences,
} from "./preferences";

export interface BuiltInPreset {
  id: string;
  label: string;
  description: string;
  patch: Partial<Preferences>;
}

export const BUILT_IN_PRESETS: BuiltInPreset[] = [
  {
    id: "balanced",
    label: "Balanced",
    description: "Lagoon light, aurora calm, everything in its place.",
    patch: {},
  },
  {
    id: "colourful",
    label: "Colourful",
    description: "Lagoon dark with vivid accents and squircle corners.",
    patch: {
      themeId: "lagoon",
      mode: "dark",
      accents: { primary: "#6a5cff", secondary: "#00b8a9", tertiary: "#ff8a3d" },
      bgStyle: "aurora",
      motion: "full",
      density: "comfortable",
      shape: "squircle",
      surfaceStyle: "tonal",
      fontStack: "rounded",
      dashboard: { order: [...SECTION_ORDER], hidden: [] },
    },
  },
  {
    id: "minimal",
    label: "Minimal",
    description: "Dawn light, quiet background, only the essentials.",
    patch: {
      themeId: "dawn",
      mode: "light",
      accents: {},
      bgStyle: "calm",
      motion: "reduced",
      density: "spacious",
      shape: "rounded",
      surfaceStyle: "flat",
      fontStack: "system",
      dashboard: { order: [...SECTION_ORDER], hidden: ["quickadd", "goals"] },
    },
  },
  {
    id: "compact-pro",
    label: "Compact Pro",
    description: "Forest dark, dense, outlined — maximum information.",
    patch: {
      themeId: "forest",
      mode: "dark",
      accents: { primary: "#2bd98a" },
      bgStyle: "calm",
      motion: "reduced",
      density: "compact",
      shape: "rounded",
      surfaceStyle: "outlined",
      fontStack: "system",
      dashboard: { order: [...SECTION_ORDER], hidden: [] },
    },
  },
];

/** Applies a full preference patch to current prefs, preserving custom presets. */
export function applyPresetPatch(current: Preferences, patch: Partial<Preferences>, presetId: string): Preferences {
  const next: Preferences = {
    ...structuredClone(DEFAULT_PREFERENCES),
    ...structuredClone(patch),
    profile: { ...current.profile },
    financial: { ...current.financial },
    privacy: { ...current.privacy },
    customPresets: current.customPresets,
    // Sample-data/onboarding state is not appearance: presets must not touch it.
    sampleData: current.sampleData,
    onboardingDone: current.onboardingDone,
    // Budgets (personal + sample) are financial configuration, not appearance.
    monthlyBudgetPaise: current.monthlyBudgetPaise,
    sampleMonthlyBudgetPaise: current.sampleMonthlyBudgetPaise,
    presetId,
  };
  // Nested objects merge over evolution defaults rather than replacing blindly.
  next.accents = { ...(patch.accents ?? {}) };
  next.dashboard = {
    order: [...(patch.dashboard?.order ?? SECTION_ORDER)],
    hidden: [...(patch.dashboard?.hidden ?? [])],
  };
  return next;
}

export function snapshotPreset(current: Preferences, name: string): NamedPreset {
  const snapshot: Preferences = {
    ...structuredClone(current),
    customPresets: [],
    presetId: null,
  };
  return {
    id: `custom-${Date.now()}`,
    name: name.trim().slice(0, 40) || "My preset",
    snapshot,
  };
}
