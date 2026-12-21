import { useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  EyeOff,
  GripVertical,
  LayoutGrid,
  Palette,
  Plus,
  RotateCcw,
  Shapes,
  Sparkles,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import {
  BUILT_IN_PRESETS,
  applyPresetPatch,
  snapshotPreset,
} from "../theme/presets";
import { THEMES, resolveHeroGrad, type ThemeDef, type ThemeMode } from "../theme/themes";
import type { AccentRole, Preferences, PreferencesPatch, SectionId } from "../theme/preferences";
import { useTheme } from "../theme/ThemeProvider";

/* ── Shared bits ────────────────────────────────────────────────────── */
function StudioSection({
  icon: Icon,
  title,
  subtitle,
  children,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="studio-section rise" aria-label={title}>
      <div className="studio-section-head">
        <span className="studio-section-icon"><Icon size={19} /></span>
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function SegRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <div className="studio-row">
      <span className="studio-row-label">{label}</span>
      <div className="seg-control studio-seg" role="group" aria-label={label}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={value === opt.id ? "is-active" : ""}
            aria-pressed={value === opt.id}
            onClick={() => onChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Live preview (inherits root theme vars — updates instantly) ────── */
function StudioPreview() {
  return (
    <div className="studio-preview rise" aria-label="Live preview of your theme">
      <div className="studio-preview-hero">
        <span className="studio-preview-label">Total balance</span>
        <span className="studio-preview-amount">₹1,84,320</span>
        <span className="studio-preview-pill">Quick add</span>
      </div>
      <div className="studio-preview-rows" aria-hidden="true">
        <span className="studio-preview-row" />
        <span className="studio-preview-row" />
        <span className="studio-preview-row short" />
      </div>
      <div className="studio-preview-nav" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={`studio-preview-dot${i === 0 ? " is-active" : ""}`} />
        ))}
      </div>
      <p className="studio-preview-caption">Live preview — every change applies across CashDrift instantly.</p>
    </div>
  );
}

/* ── Accent row ─────────────────────────────────────────────────────── */
const CURATED: string[] = [
  "#5A54D1", "#0E7C86", "#2E9E63", "#E4572E", "#E89B1C",
  "#D6567C", "#7C5CD6", "#2E7CD6", "#A33B20", "#12808A",
];

function AccentRow({
  role,
  label,
  value,
  onSet,
  onClear,
}: {
  role: AccentRole;
  label: string;
  value: string | undefined;
  onSet: (role: AccentRole, hex: string) => void;
  onClear: (role: AccentRole) => void;
}) {
  return (
    <div className="accent-row">
      <span className="studio-row-label">{label}</span>
      <div className="accent-swatches">
        {CURATED.map((hex) => (
          <button
            key={hex}
            type="button"
            className={`accent-swatch${value?.toLowerCase() === hex.toLowerCase() ? " is-active" : ""}`}
            style={{ background: hex }}
            aria-label={`${label} ${hex}`}
            aria-pressed={value?.toLowerCase() === hex.toLowerCase()}
            onClick={() => onSet(role, hex)}
          >
            {value?.toLowerCase() === hex.toLowerCase() && <Check size={14} />}
          </button>
        ))}
        <label
          className={`accent-swatch accent-custom${value && !CURATED.some((c) => c.toLowerCase() === value.toLowerCase()) ? " is-active" : ""}`}
          aria-label={`${label} custom colour`}
          style={value && !CURATED.some((c) => c.toLowerCase() === value.toLowerCase()) ? { background: value } : undefined}
        >
          <Plus size={15} />
          <input
            type="color"
            value={value ?? "#5a54d1"}
            onChange={(e) => onSet(role, e.target.value)}
            aria-label={`Custom ${label.toLowerCase()} colour`}
          />
        </label>
        {value && (
          <button type="button" className="accent-clear" onClick={() => onClear(role)}>
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

/** Scoped CSS variables so a gallery card previews its own theme palette. */
function themePreviewVars(theme: ThemeDef, mode: ThemeMode): CSSProperties {
  const k = theme.modes[mode];
  return {
    "--bg": k.bg,
    "--surface": k.surface,
    "--surface-low": k.surfaceLow,
    "--surface-container": k.surfaceContainer,
    "--surface-high": k.surfaceHigh,
    "--primary": k.primary,
    "--primary-container": k.primaryContainer,
    "--on-primary-container": k.onPrimaryContainer,
    "--hero-grad": resolveHeroGrad(k, {}),
  } as CSSProperties;
}

/* ── Dashboard designer row labels ──────────────────────────────────── */
const SECTION_META: Record<SectionId, { label: string; hint: string }> = {
  hero: { label: "Balance overview", hint: "Gradient hero with totals" },
  quickadd: { label: "Quick add", hint: "Add transaction shortcut" },
  safespend: { label: "Safe to spend", hint: "Monthly budget ring" },
  categories: { label: "Where it went", hint: "Category donut" },
  goals: { label: "Goals preview", hint: "Home goal highlights" },
  transactions: { label: "Recent flow", hint: "Latest transactions" },
};

const FONT_OPTIONS: { id: Preferences["fontStack"]; label: string; family: string }[] = [
  { id: "system", label: "System", family: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { id: "rounded", label: "Rounded", family: 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif' },
  { id: "editorial", label: "Editorial", family: 'Georgia, "Times New Roman", serif' },
];

/* ── Studio screen ──────────────────────────────────────────────────── */
export function StudioScreen({ onClose }: { onClose: () => void }) {
  const { prefs, updatePrefs, resetPrefs } = useTheme();
  const [presetName, setPresetName] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const manual = (patch: PreferencesPatch) => updatePrefs({ ...patch, presetId: null });

  const setAccent = (role: AccentRole, hex: string) =>
    manual({ accents: { [role]: hex } });
  const clearAccent = (role: AccentRole) =>
    manual({ accents: { [role]: undefined } });

  const moveSection = (id: SectionId, dir: -1 | 1) => {
    const order = [...prefs.dashboard.order];
    const idx = order.indexOf(id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= order.length) return;
    [order[idx], order[target]] = [order[target], order[idx]];
    manual({ dashboard: { order } });
  };

  const toggleSection = (id: SectionId) => {
    const hidden = prefs.dashboard.hidden.includes(id)
      ? prefs.dashboard.hidden.filter((h) => h !== id)
      : [...prefs.dashboard.hidden, id];
    manual({ dashboard: { hidden } });
  };

  const applyBuiltIn = (presetId: string) => {
    const preset = BUILT_IN_PRESETS.find((p) => p.id === presetId);
    if (preset) updatePrefs(applyPresetPatch(prefs, preset.patch, preset.id));
  };

  const applyCustom = (id: string) => {
    const preset = prefs.customPresets.find((p) => p.id === id);
    if (preset) updatePrefs(applyPresetPatch(prefs, preset.snapshot, preset.id));
  };

  const saveCustom = () => {
    const named = snapshotPreset(prefs, presetName);
    updatePrefs({
      customPresets: [...prefs.customPresets, named],
      presetId: named.id,
    });
    setPresetName("");
  };

  const deleteCustom = (id: string) =>
    updatePrefs({
      customPresets: prefs.customPresets.filter((p) => p.id !== id),
      presetId: prefs.presetId === id ? null : prefs.presetId,
    });

  return (
    <div className="screen studio-screen">
      {/* ── Header ─────────────────────────────────── */}
      <header className="studio-header rise">
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Back to You">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1>CashDrift Studio</h1>
          <p>Make it yours — everything applies instantly and stays saved.</p>
        </div>
      </header>

      <StudioPreview />

      {/* ── Theme designer ─────────────────────────── */}
      <StudioSection icon={Palette} title="Theme designer" subtitle="Complete palettes for light and dark">
        <div className="theme-grid">
          {THEMES.map((theme) => {
            const selected = prefs.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`theme-card${selected ? " is-active" : ""}`}
                aria-pressed={selected}
                aria-label={`${theme.label} theme`}
                onClick={() => manual({ themeId: theme.id })}
              >
                <span
                  className="theme-preview"
                  style={themePreviewVars(theme, prefs.mode)}
                  aria-hidden="true"
                >
                  <span className="tp-hero">
                    <span className="tp-amount">₹1,84,320</span>
                    <span className="tp-pill" />
                  </span>
                  <span className="tp-row" />
                  <span className="tp-row tp-short" />
                  <span className="tp-nav">
                    <i className="tp-nav-dot is-active" />
                    <i className="tp-nav-dot" />
                    <i className="tp-nav-dot" />
                    <i className="tp-nav-dot" />
                  </span>
                </span>
                <span className="theme-card-meta">
                  <strong>{theme.label}</strong>
                  <small>{theme.description}</small>
                </span>
                {selected && (
                  <span className="theme-selected-badge" aria-hidden="true">
                    <Check size={13} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <SegRow
          label="Appearance mode"
          value={prefs.mode}
          options={[
            { id: "light", label: "Light" },
            { id: "dark", label: "Dark" },
          ]}
          onChange={(mode) => manual({ mode })}
        />

        {(
          [
            ["primary", "Primary"] as const,
            ["secondary", "Secondary · gradients & charts"] as const,
            ["tertiary", "Tertiary"] as const,
            ["bg", "Background"] as const,
            ["surface", "Surface"] as const,
          ]
        ).map(([role, label]) => (
          <AccentRow
            key={role}
            role={role}
            label={label}
            value={prefs.accents[role]}
            onSet={setAccent}
            onClear={clearAccent}
          />
        ))}
      </StudioSection>

      {/* ── Appearance designer ────────────────────── */}
      <StudioSection icon={Shapes} title="Appearance designer" subtitle="Typography, shapes, density and motion">
        <div className="studio-row">
          <span className="studio-row-label">Typography</span>
          <div className="font-options">
            {FONT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`font-option${prefs.fontStack === opt.id ? " is-active" : ""}`}
                aria-pressed={prefs.fontStack === opt.id}
                onClick={() => manual({ fontStack: opt.id })}
              >
                <span className="font-specimen" style={{ fontFamily: opt.family }}>Aa</span>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <SegRow
          label="Corner shapes"
          value={prefs.shape}
          options={[
            { id: "pill", label: "Pill" },
            { id: "rounded", label: "Rounded" },
            { id: "squircle", label: "Squircle" },
          ]}
          onChange={(shape) => manual({ shape })}
        />
        <SegRow
          label="Buttons & surfaces"
          value={prefs.surfaceStyle}
          options={[
            { id: "tonal", label: "Tonal" },
            { id: "flat", label: "Flat" },
            { id: "outlined", label: "Outlined" },
          ]}
          onChange={(surfaceStyle) => manual({ surfaceStyle })}
        />
        <SegRow
          label="Background"
          value={prefs.bgStyle}
          options={[
            { id: "aurora", label: "Aurora" },
            { id: "calm", label: "Calm" },
            { id: "off", label: "Off" },
          ]}
          onChange={(bgStyle) => manual({ bgStyle })}
        />
        <SegRow
          label="Interface density"
          value={prefs.density}
          options={[
            { id: "compact", label: "Compact" },
            { id: "comfortable", label: "Comfort" },
            { id: "spacious", label: "Spacious" },
          ]}
          onChange={(density) => manual({ density })}
        />
        <SegRow
          label="Animation intensity"
          value={prefs.motion}
          options={[
            { id: "full", label: "Full" },
            { id: "reduced", label: "Reduced" },
            { id: "off", label: "Off" },
          ]}
          onChange={(motion) => manual({ motion })}
        />
        <p className="studio-hint">
          <Droplets size={13} /> Your system reduced-motion setting is always respected, whatever you choose here.
        </p>
      </StudioSection>

      {/* ── Dashboard designer ─────────────────────── */}
      <StudioSection icon={LayoutGrid} title="Dashboard designer" subtitle="Arrange Home exactly how you like it — preview is live">
        <ul className="designer-list">
          {prefs.dashboard.order.map((id, idx) => {
            const meta = SECTION_META[id];
            const hidden = prefs.dashboard.hidden.includes(id);
            return (
              <li key={id} className={`designer-row${hidden ? " is-hidden" : ""}`}>
                <GripVertical size={17} className="designer-grip" aria-hidden="true" />
                <span className="designer-main">
                  <strong>{meta.label}</strong>
                  <small>{meta.hint}</small>
                </span>
                <span className="designer-actions">
                  <button
                    type="button"
                    className="designer-icon-btn"
                    aria-label={`Move ${meta.label} up`}
                    disabled={idx === 0}
                    onClick={() => moveSection(id, -1)}
                  >
                    <ChevronUp size={17} />
                  </button>
                  <button
                    type="button"
                    className="designer-icon-btn"
                    aria-label={`Move ${meta.label} down`}
                    disabled={idx === prefs.dashboard.order.length - 1}
                    onClick={() => moveSection(id, 1)}
                  >
                    <ChevronDown size={17} />
                  </button>
                  <button
                    type="button"
                    className={`designer-icon-btn designer-eye${hidden ? " is-off" : ""}`}
                    aria-label={hidden ? `Show ${meta.label}` : `Hide ${meta.label}`}
                    aria-pressed={!hidden}
                    onClick={() => toggleSection(id)}
                  >
                    {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="studio-hint">Hidden sections disappear from Home instantly. Use the arrows to reorder.</p>
      </StudioSection>

      {/* ── Presets ────────────────────────────────── */}
      <StudioSection icon={Sparkles} title="Presets" subtitle="One tap, a whole new feel — or save your own">
        <div className="preset-grid">
          {BUILT_IN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`preset-card${prefs.presetId === preset.id ? " is-active" : ""}`}
              aria-pressed={prefs.presetId === preset.id}
              onClick={() => applyBuiltIn(preset.id)}
            >
              <strong>{preset.label}</strong>
              <small>{preset.description}</small>
              {prefs.presetId === preset.id && <span className="preset-active-note"><Check size={12} /> Active</span>}
            </button>
          ))}
        </div>

        {prefs.customPresets.length > 0 && (
          <ul className="custom-presets">
            {prefs.customPresets.map((preset) => (
              <li key={preset.id} className={`custom-preset${prefs.presetId === preset.id ? " is-active" : ""}`}>
                <button type="button" className="custom-preset-main" onClick={() => applyCustom(preset.id)}>
                  <strong>{preset.name}</strong>
                  <small>{preset.snapshot.mode === "dark" ? "Dark" : "Light"} · {preset.snapshot.themeId}</small>
                </button>
                <button
                  type="button"
                  className="designer-icon-btn"
                  aria-label={`Delete preset ${preset.name}`}
                  onClick={() => deleteCustom(preset.id)}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="preset-save">
          <input
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Name your look — e.g. Midnight Focus"
            aria-label="Custom preset name"
            onKeyDown={(e) => {
              if (e.key === "Enter" && presetName.trim()) saveCustom();
            }}
          />
          <button
            type="button"
            className="m3-btn m3-btn-filled"
            disabled={!presetName.trim()}
            onClick={saveCustom}
          >
            <Plus size={16} /> Save preset
          </button>
        </div>

        {confirmReset ? (
          <div className="reset-confirm">
            <p>Restore all defaults? Your saved custom presets are kept.</p>
            <div className="sheet-actions">
              <button type="button" className="m3-btn m3-btn-tonal" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="m3-btn m3-btn-danger"
                onClick={() => {
                  resetPrefs();
                  setConfirmReset(false);
                }}
              >
                <RotateCcw size={16} /> Reset everything
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="reset-btn" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={16} /> Restore defaults
          </button>
        )}
      </StudioSection>
    </div>
  );
}
