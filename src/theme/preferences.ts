import { DEFAULT_THEME_ID, getTheme, THEMES, applyTokens, type ThemeMode } from "./themes";

export type BgStyle = "aurora" | "calm" | "off";
export type MotionPref = "full" | "reduced" | "off";
export type Density = "compact" | "comfortable" | "spacious";
export type ShapePref = "pill" | "rounded" | "squircle";
export type SurfaceStyle = "tonal" | "flat" | "outlined";
export type FontStack = "system" | "rounded" | "editorial";

export type AccentRole = "primary" | "secondary" | "tertiary" | "bg" | "surface";
export type Accents = Partial<Record<AccentRole, string>>;

export type SectionId =
  | "hero"
  | "quickadd"
  | "safespend"
  | "categories"
  | "goals"
  | "transactions";

export const SECTION_ORDER: SectionId[] = [
  "hero",
  "quickadd",
  "safespend",
  "categories",
  "goals",
  "transactions",
];

export interface ProfilePrefs {
  name: string;
  occupation: string;
  lifestyle: string;
  /** Short personal description, max 160 chars. Optional. */
  bio: string;
  /** "" | student | employed | self-employed | business | other */
  lifeStage: string;
  /** "" (theme gradient) or a CategoryKey whose colour tints the avatar. */
  avatarTone: string;
}

export interface FinancialPrefs {
  priorities: string[];
  monthlyIncome: number | null;
  savingsStyle: string;
  /** "" | salary | business | freelance | allowance | multiple | other */
  incomeSource: string;
  /** "" | fixed | variable | irregular — how predictable the income is. */
  incomePattern: string;
  /** "" | weekly | fortnightly | monthly | irregular — how often it arrives. */
  incomeFrequency: string;
  /** Optional day of the month, 1–31. */
  paydayDay: number | null;
  /** "" | strict | flexible | relaxed */
  budgetingStyle: string;
}

export interface PrivacyPrefs {
  analytics: boolean;
  crashReports: boolean;
}

export interface NamedPreset {
  id: string;
  name: string;
  /** Full preferences snapshot (its own customPresets list is ignored). */
  snapshot: Preferences;
}

export interface Preferences {
  version: 1;
  themeId: string;
  mode: ThemeMode;
  accents: Accents;
  bgStyle: BgStyle;
  motion: MotionPref;
  density: Density;
  shape: ShapePref;
  surfaceStyle: SurfaceStyle;
  fontStack: FontStack;
  dashboard: { order: SectionId[]; hidden: SectionId[] };
  profile: ProfilePrefs;
  financial: FinancialPrefs;
  privacy: PrivacyPrefs;
  customPresets: NamedPreset[];
  presetId: string | null;
  /** Demo datasets shown instead of an empty workspace. OFF by default. */
  sampleData: boolean;
  /** First-launch choice (Start fresh / Explore sample) has been made. */
  onboardingDone: boolean;
  /** Optional monthly spending budget in paise; null = safe-to-spend empty state. */
  monthlyBudgetPaise: number | null;
  /** Separate budget used only in sample mode; never copied to/from the personal budget. */
  sampleMonthlyBudgetPaise: number | null;
}

/**
 * Parses a budget input string into exact paise.
 * Accepts plain rupee amounts with up to 2 decimal places (commas allowed).
 * Empty/zero means "no budget" (null, ok). Excess precision or junk is rejected.
 */
export function parseBudgetInput(raw: string): { ok: true; paise: number | null } | { ok: false } {
  const cleaned = raw.trim().replace(/,/g, "");
  if (cleaned === "") return { ok: true, paise: null };
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return { ok: false };
  const [intPart, fracPart = ""] = cleaned.split(".");
  const paise = Number(intPart) * 100 + Number(fracPart.padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(paise)) return { ok: false };
  return { ok: true, paise: paise > 0 ? paise : null };
}

function validBudgetPaise(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** Patch type for updatePrefs: nested groups may be partial — the provider merges them. */
export type PreferencesPatch = Partial<
  Omit<Preferences, "accents" | "dashboard" | "profile" | "financial" | "privacy">
> & {
  accents?: Partial<Accents>;
  dashboard?: Partial<Preferences["dashboard"]>;
  profile?: Partial<ProfilePrefs>;
  financial?: Partial<FinancialPrefs>;
  privacy?: Partial<PrivacyPrefs>;
};

export const DEFAULT_PREFERENCES: Preferences = {
  version: 1,
  themeId: DEFAULT_THEME_ID,
  mode: "light",
  accents: {},
  bgStyle: "aurora",
  motion: "full",
  density: "comfortable",
  shape: "pill",
  surfaceStyle: "tonal",
  fontStack: "system",
  dashboard: { order: [...SECTION_ORDER], hidden: [] },
  profile: { name: "", occupation: "", lifestyle: "", bio: "", lifeStage: "", avatarTone: "" },
  financial: {
    priorities: [],
    monthlyIncome: null,
    savingsStyle: "balanced",
    incomeSource: "",
    incomePattern: "",
    incomeFrequency: "",
    paydayDay: null,
    budgetingStyle: "",
  },
  privacy: { analytics: false, crashReports: false },
  customPresets: [],
  presetId: "balanced",
  sampleData: false,
  onboardingDone: false,
  monthlyBudgetPaise: null,
  sampleMonthlyBudgetPaise: null,
};

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value.slice(0, 120) : fallback;
}

function validateNamedPresets(value: unknown): NamedPreset[] {
  if (!Array.isArray(value)) return [];
  const out: NamedPreset[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const preset = item as Record<string, unknown>;
    if (typeof preset.id !== "string" || typeof preset.name !== "string") continue;
    out.push({
      id: preset.id.slice(0, 60),
      name: preset.name.slice(0, 40),
      // Recursively validate the snapshot; its customPresets are dropped below.
      snapshot: { ...validatePreferences(preset.snapshot), customPresets: [] },
    });
    if (out.length >= 12) break;
  }
  return out;
}

const STORAGE_KEY = "cashdrift.prefs.v1";
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function validSectionIds(value: unknown): SectionId[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<SectionId>();
  const out: SectionId[] = [];
  for (const item of value) {
    if (typeof item === "string" && (SECTION_ORDER as string[]).includes(item)) {
      const id = item as SectionId;
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
}

/** Validates unknown data into a safe Preferences object; never throws. */
export function validatePreferences(raw: unknown): Preferences {
  const prefs: Preferences = structuredClone(DEFAULT_PREFERENCES);
  if (typeof raw !== "object" || raw === null) return prefs;
  const data = raw as Record<string, unknown>;

  if (typeof data.themeId === "string" && THEMES.some((t) => t.id === data.themeId)) {
    prefs.themeId = data.themeId;
  }
  prefs.mode = oneOf(data.mode, ["light", "dark"], prefs.mode);
  prefs.bgStyle = oneOf(data.bgStyle, ["aurora", "calm", "off"], prefs.bgStyle);
  prefs.motion = oneOf(data.motion, ["full", "reduced", "off"], prefs.motion);
  prefs.density = oneOf(data.density, ["compact", "comfortable", "spacious"], prefs.density);
  prefs.shape = oneOf(data.shape, ["pill", "rounded", "squircle"], prefs.shape);
  prefs.surfaceStyle = oneOf(data.surfaceStyle, ["tonal", "flat", "outlined"], prefs.surfaceStyle);
  prefs.fontStack = oneOf(data.fontStack, ["system", "rounded", "editorial"], prefs.fontStack);

  if (typeof data.accents === "object" && data.accents !== null) {
    const accents = data.accents as Record<string, unknown>;
    (["primary", "secondary", "tertiary", "bg", "surface"] as AccentRole[]).forEach((role) => {
      const value = accents[role];
      if (typeof value === "string" && HEX_RE.test(value)) {
        prefs.accents[role] = value.toLowerCase();
      }
    });
  }

  if (typeof data.dashboard === "object" && data.dashboard !== null) {
    const dash = data.dashboard as Record<string, unknown>;
    const order = validSectionIds(dash.order);
    // Fill any missing sections at the end, preserving default relative order.
    for (const id of SECTION_ORDER) {
      if (!order.includes(id)) order.push(id);
    }
    prefs.dashboard.order = order;
    prefs.dashboard.hidden = validSectionIds(dash.hidden);
  }

  if (typeof data.profile === "object" && data.profile !== null) {
    const profile = data.profile as Record<string, unknown>;
    prefs.profile = {
      name: asString(profile.name, prefs.profile.name),
      occupation: asString(profile.occupation, ""),
      lifestyle: asString(profile.lifestyle, ""),
      bio: typeof profile.bio === "string" ? profile.bio.slice(0, 160) : "",
      lifeStage: oneOf(profile.lifeStage, ["", "student", "employed", "self-employed", "business", "other"], ""),
      avatarTone: oneOf(profile.avatarTone, ["", "food", "shopping", "transport", "home", "leisure", "income"], ""),
    };
  }

  if (typeof data.financial === "object" && data.financial !== null) {
    const financial = data.financial as Record<string, unknown>;
    // Legacy priority strings are preserved verbatim (no lossy migration);
    // only non-strings/blanks are dropped.
    const priorities = Array.isArray(financial.priorities)
      ? financial.priorities.filter((p): p is string => typeof p === "string" && p.trim().length > 0).slice(0, 12)
      : [];
    const income = financial.monthlyIncome;
    const payday = financial.paydayDay;
    prefs.financial = {
      priorities,
      monthlyIncome:
        typeof income === "number" && Number.isFinite(income) && income > 0 ? Math.round(income) : null,
      savingsStyle: asString(financial.savingsStyle, "balanced") || "balanced",
      incomeSource: oneOf(financial.incomeSource, ["", "salary", "business", "freelance", "allowance", "multiple", "other"], ""),
      incomePattern: oneOf(financial.incomePattern, ["", "fixed", "variable", "irregular"], ""),
      incomeFrequency: oneOf(financial.incomeFrequency, ["", "weekly", "fortnightly", "monthly", "irregular"], ""),
      paydayDay:
        typeof payday === "number" && Number.isFinite(payday) && payday >= 1 && payday <= 31
          ? Math.round(payday)
          : null,
      budgetingStyle: oneOf(financial.budgetingStyle, ["", "strict", "flexible", "relaxed"], ""),
    };
  }

  if (typeof data.privacy === "object" && data.privacy !== null) {
    const privacy = data.privacy as Record<string, unknown>;
    prefs.privacy = {
      analytics: privacy.analytics === true,
      crashReports: privacy.crashReports === true,
    };
  }

  prefs.customPresets = validateNamedPresets(data.customPresets);
  prefs.presetId = typeof data.presetId === "string" ? data.presetId.slice(0, 60) : null;
  prefs.sampleData = data.sampleData === true;
  prefs.onboardingDone = data.onboardingDone === true;
  prefs.monthlyBudgetPaise = validBudgetPaise(data.monthlyBudgetPaise);
  prefs.sampleMonthlyBudgetPaise = validBudgetPaise(data.sampleMonthlyBudgetPaise);

  return prefs;
}

export function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PREFERENCES);
    return validatePreferences(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_PREFERENCES);
  }
}

export function savePreferences(prefs: Preferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage unavailable (private mode, quota) — preferences stay in-memory.
  }
}

/** Applies theme tokens + preference attributes to the document root. */
export function applyPreferences(prefs: Preferences, root: HTMLElement = document.documentElement): void {
  const theme = getTheme(prefs.themeId);
  applyTokens(root, theme, prefs.mode, prefs.accents);
  root.dataset.theme = theme.id;
  root.dataset.mode = prefs.mode;
  root.dataset.bgstyle = prefs.bgStyle;
  root.dataset.motion = prefs.motion;
  root.dataset.density = prefs.density;
  root.dataset.shape = prefs.shape;
  root.dataset.surface = prefs.surfaceStyle;
  root.dataset.font = prefs.fontStack;
  root.style.colorScheme = prefs.mode;
}
