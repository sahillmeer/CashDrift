/**
 * CashDrift — Pure Customization Studio Model & Helpers (Phase 8 Extended)
 * Zero React, DOM, or storage imports — independently unit-testable.
 */

export type ThemePreference = 'system' | 'light' | 'dark';
export type PaletteId = 'lagoon' | 'ocean' | 'forest' | 'sunset' | 'rose' | 'graphite';
export type FontPairId = 'jakarta-instrument' | 'instrument-only' | 'jakarta-only';
export type DensityMode = 'comfortable' | 'compact';
export type MotionMode = 'expressive' | 'reduced';
export type HomeSectionId = 'hero' | 'overview' | 'budgets' | 'recent';
export type DefaultActivityFilter = 'all' | 'worth' | 'neutral' | 'regret' | 'income';
export type SummaryPeriodDefault = 'day' | 'week' | 'month';
export type InsightsEmphasis = 'categories' | 'value-score';

export interface HomeSectionConfig {
  id: HomeSectionId;
  visible: boolean;
}

export interface CustomizationSettings {
  themePreference: ThemePreference;
  palette: PaletteId;
  fontPair: FontPairId;
  density: DensityMode;
  motion: MotionMode;
  homeSections: HomeSectionConfig[];
  // Phase 8 functional personalization
  defaultActivityFilter: DefaultActivityFilter;
  summaryPeriodDefault: SummaryPeriodDefault;
  insightsEmphasis: InsightsEmphasis;
  promptValueScore: boolean;
  enableCategoryBudgets: boolean;
  enableGoals: boolean;
}

export interface CustomizationPreset {
  id: string;
  name: string;
  description: string;
  builtIn: boolean;
  settings: CustomizationSettings;
  createdAt?: number;
}

export interface PaletteMeta {
  id: PaletteId;
  name: string;
  tagline: string;
  lightSwatches: [string, string, string];
  darkSwatches: [string, string, string];
  lightCanvas: string;
  darkCanvas: string;
}

export interface FontPairMeta {
  id: FontPairId;
  name: string;
  description: string;
  displayFamily: string;
  bodyFamily: string;
}

export const HOME_SECTION_META: Record<
  HomeSectionId,
  { label: string; description: string; lockedVisible: boolean }
> = {
  hero: {
    label: 'Safe-to-Spend Hero',
    description: 'Daily spending allowance & Time-Cost (always visible)',
    lockedVisible: true,
  },
  overview: {
    label: 'Quick Overview Band',
    description: 'Spent today, flexible pool & monthly income strip',
    lockedVisible: false,
  },
  budgets: {
    label: 'Category Budgets',
    description: 'Compact progress preview of active category limits',
    lockedVisible: false,
  },
  recent: {
    label: 'Recent Activity',
    description: 'Latest transactions with link to full Activity',
    lockedVisible: false,
  },
};

export const PALETTE_CATALOG: readonly PaletteMeta[] = [
  {
    id: 'lagoon',
    name: 'Lagoon',
    tagline: 'Indigo · Teal · Amber (Default)',
    lightSwatches: ['#5A54D1', '#0E7C86', '#B85C1E'],
    darkSwatches: ['#ACA7F9', '#62CED7', '#F2A774'],
    lightCanvas: '#F5F3FA',
    darkCanvas: '#0D0C14',
  },
  {
    id: 'ocean',
    name: 'Ocean',
    tagline: 'Cerulean · Aqua · Warm Sand',
    lightSwatches: ['#0B6E99', '#0E7F8C', '#B06224'],
    darkSwatches: ['#6CC6EE', '#66D2DD', '#F0A870'],
    lightCanvas: '#F2F7FA',
    darkCanvas: '#0B1218',
  },
  {
    id: 'forest',
    name: 'Forest',
    tagline: 'Pine · Sage · Terracotta',
    lightSwatches: ['#1E6B52', '#0F7A70', '#B55D28'],
    darkSwatches: ['#73D1AE', '#67D1C5', '#F0A875'],
    lightCanvas: '#F2F7F4',
    darkCanvas: '#0C1411',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    tagline: 'Terracotta · Plum · Ochre',
    lightSwatches: ['#B44B32', '#6A4291', '#B36A16'],
    darkSwatches: ['#F39A82', '#C6A1EE', '#F0B66B'],
    lightCanvas: '#FAF4F1',
    darkCanvas: '#160F10',
  },
  {
    id: 'rose',
    name: 'Rose',
    tagline: 'Berry · Slate-Teal · Copper',
    lightSwatches: ['#A83A63', '#0F7680', '#B25E22'],
    darkSwatches: ['#F294B6', '#67CFD8', '#F0AA76'],
    lightCanvas: '#FAF3F6',
    darkCanvas: '#150E13',
  },
  {
    id: 'graphite',
    name: 'Graphite',
    tagline: 'Charcoal · Steel-Teal · Ochre',
    lightSwatches: ['#2F3545', '#1A6E78', '#A66224'],
    darkSwatches: ['#C8CEE0', '#6EC7D1', '#E5AD75'],
    lightCanvas: '#F4F5F7',
    darkCanvas: '#0F1115',
  },
] as const;

export const FONT_PAIR_CATALOG: readonly FontPairMeta[] = [
  {
    id: 'jakarta-instrument',
    name: 'Expressive Pair',
    description: 'Plus Jakarta Sans display + Instrument Sans body',
    displayFamily: 'Plus Jakarta Sans',
    bodyFamily: 'Instrument Sans',
  },
  {
    id: 'instrument-only',
    name: 'Clean Editorial',
    description: 'Instrument Sans throughout for crisp clarity',
    displayFamily: 'Instrument Sans',
    bodyFamily: 'Instrument Sans',
  },
  {
    id: 'jakarta-only',
    name: 'Geometric Soft',
    description: 'Plus Jakarta Sans throughout for warm friendliness',
    displayFamily: 'Plus Jakarta Sans',
    bodyFamily: 'Plus Jakarta Sans',
  },
] as const;

export function createDefaultHomeSections(): HomeSectionConfig[] {
  return [
    { id: 'hero', visible: true },
    { id: 'overview', visible: true },
    { id: 'budgets', visible: true },
    { id: 'recent', visible: true },
  ];
}

export function createDefaultCustomization(): CustomizationSettings {
  return {
    themePreference: 'system',
    palette: 'lagoon',
    fontPair: 'jakarta-instrument',
    density: 'comfortable',
    motion: 'expressive',
    homeSections: createDefaultHomeSections(),
    defaultActivityFilter: 'all',
    summaryPeriodDefault: 'month',
    insightsEmphasis: 'categories',
    promptValueScore: true,
    enableCategoryBudgets: true,
    enableGoals: true,
  };
}

export const BUILT_IN_PRESETS: readonly CustomizationPreset[] = [
  {
    id: 'preset_lagoon_classic',
    name: 'Lagoon Classic',
    description: 'Balanced default identity',
    builtIn: true,
    settings: createDefaultCustomization(),
  },
  {
    id: 'preset_midnight',
    name: 'Midnight',
    description: 'Deep graphite dark · compact',
    builtIn: true,
    settings: {
      ...createDefaultCustomization(),
      themePreference: 'dark',
      palette: 'graphite',
      fontPair: 'instrument-only',
      density: 'compact',
    },
  },
  {
    id: 'preset_minimal',
    name: 'Minimal',
    description: 'Calm light paper · reduced motion',
    builtIn: true,
    settings: {
      ...createDefaultCustomization(),
      themePreference: 'light',
      palette: 'graphite',
      fontPair: 'instrument-only',
      motion: 'reduced',
      homeSections: [
        { id: 'hero', visible: true },
        { id: 'recent', visible: true },
        { id: 'overview', visible: false },
        { id: 'budgets', visible: false },
      ],
    },
  },
  {
    id: 'preset_ocean_calm',
    name: 'Ocean Calm',
    description: 'Coastal cerulean & aqua · soft type',
    builtIn: true,
    settings: {
      ...createDefaultCustomization(),
      themePreference: 'system',
      palette: 'ocean',
      fontPair: 'jakarta-only',
    },
  },
] as const;

const VALID_THEMES = new Set<ThemePreference>(['system', 'light', 'dark']);
const VALID_PALETTES = new Set<PaletteId>(['lagoon', 'ocean', 'forest', 'sunset', 'rose', 'graphite']);
const VALID_FONTS = new Set<FontPairId>(['jakarta-instrument', 'instrument-only', 'jakarta-only']);
const VALID_DENSITIES = new Set<DensityMode>(['comfortable', 'compact']);
const VALID_MOTIONS = new Set<MotionMode>(['expressive', 'reduced']);
const VALID_SECTIONS: readonly HomeSectionId[] = ['hero', 'overview', 'budgets', 'recent'];
const VALID_FILTERS = new Set<DefaultActivityFilter>(['all', 'worth', 'neutral', 'regret', 'income']);
const VALID_PERIODS = new Set<SummaryPeriodDefault>(['day', 'week', 'month']);
const VALID_EMPHASIS = new Set<InsightsEmphasis>(['categories', 'value-score']);

export function normalizeHomeSections(raw: unknown): HomeSectionConfig[] {
  if (!Array.isArray(raw)) return createDefaultHomeSections();
  const seen = new Set<HomeSectionId>();
  const out: HomeSectionConfig[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const id = (item as { id?: unknown }).id as HomeSectionId;
    if (!VALID_SECTIONS.includes(id) || seen.has(id)) continue;
    seen.add(id);
    const meta = HOME_SECTION_META[id];
    out.push({
      id,
      visible: meta.lockedVisible ? true : Boolean((item as { visible?: unknown }).visible),
    });
  }

  for (const id of VALID_SECTIONS) {
    if (!seen.has(id)) {
      out.push({ id, visible: true });
    }
  }

  return out;
}

export function normalizeCustomization(raw: unknown): CustomizationSettings {
  const defaults = createDefaultCustomization();
  if (!raw || typeof raw !== 'object') return defaults;
  const r = raw as Partial<CustomizationSettings>;

  return {
    themePreference: r.themePreference && VALID_THEMES.has(r.themePreference) ? r.themePreference : defaults.themePreference,
    palette: r.palette && VALID_PALETTES.has(r.palette) ? r.palette : defaults.palette,
    fontPair: r.fontPair && VALID_FONTS.has(r.fontPair) ? r.fontPair : defaults.fontPair,
    density: r.density && VALID_DENSITIES.has(r.density) ? r.density : defaults.density,
    motion: r.motion && VALID_MOTIONS.has(r.motion) ? r.motion : defaults.motion,
    homeSections: normalizeHomeSections(r.homeSections),
    defaultActivityFilter:
      r.defaultActivityFilter && VALID_FILTERS.has(r.defaultActivityFilter)
        ? r.defaultActivityFilter
        : defaults.defaultActivityFilter,
    summaryPeriodDefault:
      r.summaryPeriodDefault && VALID_PERIODS.has(r.summaryPeriodDefault)
        ? r.summaryPeriodDefault
        : defaults.summaryPeriodDefault,
    insightsEmphasis:
      r.insightsEmphasis && VALID_EMPHASIS.has(r.insightsEmphasis)
        ? r.insightsEmphasis
        : defaults.insightsEmphasis,
    promptValueScore:
      typeof r.promptValueScore === 'boolean' ? r.promptValueScore : defaults.promptValueScore,
    enableCategoryBudgets:
      typeof r.enableCategoryBudgets === 'boolean'
        ? r.enableCategoryBudgets
        : defaults.enableCategoryBudgets,
    enableGoals: typeof r.enableGoals === 'boolean' ? r.enableGoals : defaults.enableGoals,
  };
}

export function moveHomeSection(
  sections: readonly HomeSectionConfig[],
  id: HomeSectionId,
  direction: 'up' | 'down'
): HomeSectionConfig[] {
  const idx = sections.findIndex((s) => s.id === id);
  if (idx === -1) return [...sections];
  const target = direction === 'up' ? idx - 1 : idx + 1;
  if (target < 0 || target >= sections.length) return [...sections];
  const next = [...sections];
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return next;
}

export function toggleHomeSectionVisibility(
  sections: readonly HomeSectionConfig[],
  id: HomeSectionId
): { sections: HomeSectionConfig[]; blockedReason?: string } {
  if (HOME_SECTION_META[id].lockedVisible) {
    return {
      sections: [...sections],
      blockedReason:
        'Safe-to-Spend Hero stays visible so your daily spending allowance is always accessible on Home.',
    };
  }
  return {
    sections: sections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s)),
  };
}

export function resetAppearanceOnly(current: CustomizationSettings): CustomizationSettings {
  const def = createDefaultCustomization();
  return {
    ...current,
    themePreference: def.themePreference,
    palette: def.palette,
    fontPair: def.fontPair,
    density: def.density,
    motion: def.motion,
  };
}

export function resetDashboardLayoutOnly(current: CustomizationSettings): CustomizationSettings {
  return {
    ...current,
    homeSections: createDefaultHomeSections(),
  };
}

export function getThemeMetaColor(palette: PaletteId, theme: 'light' | 'dark'): string {
  const found = PALETTE_CATALOG.find((p) => p.id === palette) ?? PALETTE_CATALOG[0];
  return theme === 'dark' ? found.darkCanvas : found.lightCanvas;
}
