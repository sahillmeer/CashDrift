import { useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkPlus,
  Check,
  Eye,
  EyeOff,
  Lock,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';
import { Button, IconButton, SegmentedControl, Surface, TextField } from '@/components';
import {
  BUILT_IN_PRESETS,
  FONT_PAIR_CATALOG,
  HOME_SECTION_META,
  PALETTE_CATALOG,
  type DefaultActivityFilter,
  type DensityMode,
  type HomeSectionId,
  type InsightsEmphasis,
  type MotionMode,
  type SummaryPeriodDefault,
  type ThemePreference,
} from '@/customization/model';
import { Chip } from '@/components';
import { formatPaise, formatPaiseCompact } from '@/finance/money';
import { useRouter } from '@/navigation/RouterContext';
import { useFinance } from '@/state/FinanceContext';
import { useTheme } from '@/theme/ThemeContext';
import './CustomizationStudioScreen.css';

type StudioTab = 'palette' | 'type' | 'layout' | 'presets';

export function CustomizationStudioScreen() {
  const { navigate } = useRouter();
  const { safeToSpend, profile } = useFinance();
  const {
    theme,
    themePreference,
    palette,
    fontPair,
    density,
    motion,
    customization,
    customPresets,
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
  } = useTheme();

  const [tab, setTab] = useState<StudioTab>('palette');
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [presetError, setPresetError] = useState<string | null>(null);
  const [presetSavedMsg, setPresetSavedMsg] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const handleToggleSection = (id: HomeSectionId) => {
    const res = toggleHomeSection(id);
    if (res.blockedReason) {
      setLockNotice(res.blockedReason);
    } else {
      setLockNotice(null);
    }
  };

  const handleSavePreset = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) {
      setPresetError('Enter a name for your preset.');
      return;
    }
    if (trimmed.length > 32) {
      setPresetError('Keep preset names under 32 characters.');
      return;
    }
    await saveCustomPreset(trimmed);
    setPresetName('');
    setPresetError(null);
    setPresetSavedMsg(`Saved "${trimmed}" locally.`);
    window.setTimeout(() => setPresetSavedMsg(null), 2600);
  };

  const handleResetAll = () => {
    if (!confirmResetAll) {
      setConfirmResetAll(true);
      return;
    }
    resetAllCustomization();
    setLockNotice(null);
    setConfirmResetAll(false);
  };

  const isActivePreset = (settings: typeof customization) =>
    JSON.stringify(settings) === JSON.stringify(customization);

  return (
    <div className="cd-studio-shell">
      <header className="cd-studio-topbar">
        <div className="cd-studio-topbar-inner">
          <div className="cd-studio-topbar-left">
            <IconButton
              label="Back to You"
              icon={<ArrowLeft />}
              variant="tonal"
              size="sm"
              onClick={() => navigate('you')}
            />
            <div>
              <h1 className="cd-studio-title">Customization Studio</h1>
              <span className="cd-studio-subtitle">Live preview · stored in IndexedDB</span>
            </div>
          </div>
          <span className="cd-studio-badge">
            <Palette size={12} aria-hidden="true" />
            {PALETTE_CATALOG.find((p) => p.id === palette)?.name}
          </span>
        </div>
      </header>

      <main className="cd-studio-main">
        {/* Live Miniature CashDrift Preview — reflects theme, palette, font, density & layout order */}
        <section aria-label="Live CashDrift preview" className="cd-mini-phone-wrap">
          <div className="cd-mini-phone" data-testid="studio-live-preview">
            <div className="cd-mini-header">
              <span className="cd-mini-logo">
                <i aria-hidden="true">C</i> CashDrift
              </span>
              <span className="cd-mini-mode-chip">
                {profile.mode === 'income' ? 'Income' : 'Student'} · {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
            </div>

            <div className="cd-mini-sections">
              {customization.homeSections
                .filter((s) => s.visible)
                .map((sec) => {
                  if (sec.id === 'hero') {
                    return (
                      <div key="hero" className="cd-mini-hero" data-mini-section="hero">
                        <div className="cd-mini-hero-top">
                          <span>Safe today</span>
                          <b className="tabular-nums">{safeToSpend.daysLeft}d left</b>
                        </div>
                        <div className="cd-mini-hero-amt tabular-nums">
                          ₹{formatPaise(safeToSpend.safePerDayPaise)}
                          <small>/day</small>
                        </div>
                        <div className="cd-mini-hero-bar" aria-hidden="true">
                          <span style={{ width: `${safeToSpend.fixedPctTenths / 10}%` }} className="seg-f" />
                          <span style={{ width: `${safeToSpend.spentPctTenths / 10}%` }} className="seg-s" />
                          <span style={{ width: `${safeToSpend.leftPctTenths / 10}%` }} className="seg-l" />
                        </div>
                      </div>
                    );
                  }
                  if (sec.id === 'overview') {
                    return (
                      <div key="overview" className="cd-mini-overview" data-mini-section="overview">
                        <div>
                          <span>Today</span>
                          <strong className="tabular-nums">
                            {formatPaise(safeToSpend.spentTodayPaise, { showSymbol: true })}
                          </strong>
                        </div>
                        <div>
                          <span>Pool</span>
                          <strong className="tabular-nums">
                            {formatPaiseCompact(safeToSpend.remainingPoolPaise)}
                          </strong>
                        </div>
                        <div>
                          <span>Rate</span>
                          <strong className="tabular-nums">
                            {safeToSpend.timeCost.shortLabel}
                          </strong>
                        </div>
                      </div>
                    );
                  }
                  if (sec.id === 'budgets') {
                    return (
                      <div key="budgets" className="cd-mini-recent" data-mini-section="budgets">
                        <div className="cd-mini-tx">
                          <i aria-hidden="true" className="tx-dot-s" />
                          <span>Food limit</span>
                          <b className="tabular-nums">62%</b>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div key="recent" className="cd-mini-recent" data-mini-section="recent">
                      <div className="cd-mini-tx">
                        <i aria-hidden="true" className="tx-dot-s" />
                        <span>Coffee</span>
                        <b className="tabular-nums">−₹320</b>
                      </div>
                      <div className="cd-mini-tx">
                        <i aria-hidden="true" className="tx-dot-p" />
                        <span>Metro</span>
                        <b className="tabular-nums">−₹500</b>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </section>

        {/* Studio Category Tabs */}
        <SegmentedControl<StudioTab>
          ariaLabel="Customization Studio sections"
          value={tab}
          onChange={setTab}
          fullWidth
          options={[
            { value: 'palette', label: 'Palette' },
            { value: 'type', label: 'Type' },
            { value: 'layout', label: 'Layout' },
            { value: 'presets', label: 'Presets' },
          ]}
        />

        {/* TAB 1: THEME & ACCENT PALETTES */}
        {tab === 'palette' && (
          <div className="cd-studio-panel">
            <div className="cd-studio-block">
              <span className="cd-studio-lbl">Theme Mode</span>
              <SegmentedControl<ThemePreference>
                ariaLabel="Theme mode"
                value={themePreference}
                onChange={setThemePreference}
                fullWidth
                options={[
                  { value: 'system', label: 'System', icon: <Monitor /> },
                  { value: 'light', label: 'Light', icon: <Sun /> },
                  { value: 'dark', label: 'Dark', icon: <Moon /> },
                ]}
              />
            </div>

            <div className="cd-studio-block">
              <span className="cd-studio-lbl">Accent Palette</span>
              <div className="cd-palette-grid" role="radiogroup" aria-label="Accent palette">
                {PALETTE_CATALOG.map((p) => {
                  const selected = p.id === palette;
                  const swatches = theme === 'dark' ? p.darkSwatches : p.lightSwatches;
                  const canvas = theme === 'dark' ? p.darkCanvas : p.lightCanvas;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`cd-palette-card ${selected ? 'is-selected' : ''}`}
                      onClick={() => setPalette(p.id)}
                    >
                      <div className="cd-palette-preview" style={{ backgroundColor: canvas }}>
                        <span style={{ backgroundColor: swatches[0] }} />
                        <span style={{ backgroundColor: swatches[1] }} />
                        <span style={{ backgroundColor: swatches[2] }} />
                        {selected ? (
                          <i className="cd-palette-check" aria-hidden="true">
                            <Check size={12} strokeWidth={3} />
                          </i>
                        ) : null}
                      </div>
                      <strong className="cd-palette-name">{p.name}</strong>
                      <span className="cd-palette-tag">{p.tagline}</span>
                    </button>
                  );
                })}
              </div>
              <p className="cd-studio-hint">
                Value Score semantics (Worth It, Neutral, Regret) stay consistent across every palette.
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: TYPOGRAPHY, DENSITY & MOTION */}
        {tab === 'type' && (
          <div className="cd-studio-panel">
            <div className="cd-studio-block">
              <span className="cd-studio-lbl">Bundled Typography Pairing</span>
              <div className="cd-font-list" role="radiogroup" aria-label="Font pairing">
                {FONT_PAIR_CATALOG.map((fp) => {
                  const selected = fp.id === fontPair;
                  return (
                    <button
                      key={fp.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`cd-font-card ${selected ? 'is-selected' : ''}`}
                      onClick={() => setFontPair(fp.id)}
                    >
                      <div className="cd-font-card-head">
                        <strong style={{ fontFamily: `'${fp.displayFamily}', sans-serif` }}>
                          {fp.name}
                        </strong>
                        <span
                          className="cd-font-sample-num tabular-nums"
                          style={{ fontFamily: `'${fp.displayFamily}', sans-serif` }}
                        >
                          ₹1,180
                        </span>
                      </div>
                      <span
                        className="cd-font-sample-body"
                        style={{ fontFamily: `'${fp.bodyFamily}', sans-serif` }}
                      >
                        {fp.description}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="cd-studio-hint">
                100% locally bundled fonts — zero external downloads or network requests.
              </p>
            </div>

            <Surface level="lowest" bordered radius="xl" className="cd-studio-feel-card">
              <div className="cd-studio-block">
                <span className="cd-studio-lbl">Interface Density</span>
                <SegmentedControl<DensityMode>
                  ariaLabel="Interface density"
                  value={density}
                  onChange={setDensity}
                  fullWidth
                  options={[
                    { value: 'compact', label: 'Compact' },
                    { value: 'comfortable', label: 'Comfortable' },
                  ]}
                />
              </div>

              <div className="cd-studio-block">
                <span className="cd-studio-lbl">Motion Preference</span>
                <SegmentedControl<MotionMode>
                  ariaLabel="Motion preference"
                  value={motion}
                  onChange={setMotion}
                  fullWidth
                  options={[
                    { value: 'expressive', label: 'Expressive' },
                    { value: 'reduced', label: 'Reduced' },
                  ]}
                />
              </div>
            </Surface>
          </div>
        )}

        {/* TAB 3: DASHBOARD PERSONALIZATION */}
        {tab === 'layout' && (
          <div className="cd-studio-panel">
            <div className="cd-studio-block">
              <span className="cd-studio-lbl">Home Sections Order & Visibility</span>
              <Surface level="lowest" bordered radius="xl" padded={false}>
                {customization.homeSections.map((sec, idx) => {
                  const meta = HOME_SECTION_META[sec.id];
                  return (
                    <div key={sec.id} className="cd-layout-row">
                      <div className="cd-layout-info">
                        <strong>
                          {meta.label}
                          {meta.lockedVisible ? (
                            <span className="cd-lock-tag">
                              <Lock size={10} aria-hidden="true" /> Required
                            </span>
                          ) : null}
                        </strong>
                        <span>{meta.description}</span>
                      </div>
                      <div className="cd-layout-actions">
                        <IconButton
                          label={`Move ${meta.label} up`}
                          icon={<ArrowUp />}
                          size="sm"
                          variant="standard"
                          disabled={idx === 0}
                          onClick={() => reorderHomeSection(sec.id, 'up')}
                        />
                        <IconButton
                          label={`Move ${meta.label} down`}
                          icon={<ArrowDown />}
                          size="sm"
                          variant="standard"
                          disabled={idx === customization.homeSections.length - 1}
                          onClick={() => reorderHomeSection(sec.id, 'down')}
                        />
                        <IconButton
                          label={
                            meta.lockedVisible
                              ? `${meta.label} cannot be hidden`
                              : sec.visible
                                ? `Hide ${meta.label}`
                                : `Show ${meta.label}`
                          }
                          icon={sec.visible ? <Eye /> : <EyeOff />}
                          size="sm"
                          variant={sec.visible ? 'tonal' : 'outlined'}
                          selected={sec.visible}
                          onClick={() => handleToggleSection(sec.id)}
                        />
                      </div>
                    </div>
                  );
                })}
              </Surface>

              {lockNotice ? (
                <p className="cd-studio-lock-note" role="status">
                  {lockNotice}
                </p>
              ) : null}

              <Button
                variant="outline"
                size="sm"
                leadingIcon={<RotateCcw />}
                onClick={() => {
                  resetDashboardLayout();
                  setLockNotice(null);
                }}
                fullWidth
              >
                Restore default layout
              </Button>
            </div>

            <Surface level="lowest" bordered radius="xl" className="cd-studio-feel-card">
              <div className="cd-studio-block">
                <span className="cd-studio-lbl">Default Activity Filter</span>
                <div className="cd-qa-chip-wrap">
                  {(['all', 'worth', 'neutral', 'regret', 'income'] as DefaultActivityFilter[]).map((f) => (
                    <Chip
                      key={f}
                      tone="primary"
                      selected={customization.defaultActivityFilter === f}
                      onClick={() => updatePreferences({ defaultActivityFilter: f })}
                    >
                      {f === 'worth' ? 'Worth It' : f.charAt(0).toUpperCase() + f.slice(1)}
                    </Chip>
                  ))}
                </div>
              </div>

              <div className="cd-studio-block">
                <span className="cd-studio-lbl">Default Insights Period</span>
                <SegmentedControl<SummaryPeriodDefault>
                  ariaLabel="Default Insights summary period"
                  value={customization.summaryPeriodDefault}
                  onChange={(v) => updatePreferences({ summaryPeriodDefault: v })}
                  fullWidth
                  options={[
                    { value: 'day', label: 'Daily' },
                    { value: 'week', label: 'Weekly' },
                    { value: 'month', label: 'Cycle' },
                  ]}
                />
              </div>

              <div className="cd-studio-block">
                <span className="cd-studio-lbl">Insights Top Focus</span>
                <SegmentedControl<InsightsEmphasis>
                  ariaLabel="Insights emphasis"
                  value={customization.insightsEmphasis}
                  onChange={(v) => updatePreferences({ insightsEmphasis: v })}
                  fullWidth
                  options={[
                    { value: 'categories', label: 'Categories' },
                    { value: 'value-score', label: 'Value Score' },
                  ]}
                />
              </div>

              <div className="cd-studio-block">
                <span className="cd-studio-lbl">Optional Features</span>
                <div className="cd-qa-chip-wrap">
                  <Chip
                    tone="secondary"
                    selected={customization.promptValueScore}
                    onClick={() =>
                      updatePreferences({ promptValueScore: !customization.promptValueScore })
                    }
                  >
                    Value Score prompt
                  </Chip>
                  <Chip
                    tone="primary"
                    selected={customization.enableCategoryBudgets}
                    onClick={() =>
                      updatePreferences({
                        enableCategoryBudgets: !customization.enableCategoryBudgets,
                      })
                    }
                  >
                    Category budgets
                  </Chip>
                  <Chip
                    tone="neutral"
                    selected={customization.enableGoals}
                    onClick={() => updatePreferences({ enableGoals: !customization.enableGoals })}
                  >
                    Goals module
                  </Chip>
                </div>
              </div>
            </Surface>
          </div>
        )}

        {/* TAB 4: PRESETS */}
        {tab === 'presets' && (
          <div className="cd-studio-panel">
            <div className="cd-studio-block">
              <span className="cd-studio-lbl">Built-In Presets</span>
              <div className="cd-preset-grid">
                {BUILT_IN_PRESETS.map((preset) => {
                  const pMeta =
                    PALETTE_CATALOG.find((p) => p.id === preset.settings.palette) ??
                    PALETTE_CATALOG[0];
                  const active = isActivePreset(preset.settings);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`cd-preset-card ${active ? 'is-selected' : ''}`}
                      onClick={() => applySettings(preset.settings)}
                    >
                      <div className="cd-preset-dots" aria-hidden="true">
                        <i style={{ backgroundColor: pMeta.lightSwatches[0] }} />
                        <i style={{ backgroundColor: pMeta.lightSwatches[1] }} />
                        <i style={{ backgroundColor: pMeta.lightSwatches[2] }} />
                      </div>
                      <strong>{preset.name}</strong>
                      <span>{preset.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Surface level="lowest" bordered radius="xl" className="cd-studio-feel-card">
              <span className="cd-studio-lbl">Save Current Look as Preset</span>
              <form className="cd-preset-form" onSubmit={handleSavePreset} noValidate>
                <TextField
                  label="Preset name"
                  value={presetName}
                  onChange={(e) => {
                    setPresetName(e.target.value);
                    setPresetError(null);
                  }}
                  placeholder="e.g. Evening Calm"
                  errorText={presetError ?? undefined}
                />
                <Button variant="primary" type="submit" leadingIcon={<BookmarkPlus />} fullWidth>
                  Save Preset
                </Button>
              </form>
              {presetSavedMsg ? (
                <p className="cd-studio-saved" role="status">
                  {presetSavedMsg}
                </p>
              ) : null}
            </Surface>

            {customPresets.length > 0 ? (
              <div className="cd-studio-block">
                <span className="cd-studio-lbl">Your Saved Presets</span>
                <Surface level="lowest" bordered radius="xl" padded={false}>
                  {customPresets.map((preset) => (
                    <div key={preset.id} className="cd-layout-row">
                      <button
                        type="button"
                        className="cd-custom-preset-btn"
                        onClick={() => applySettings(preset.settings)}
                      >
                        <strong>{preset.name}</strong>
                        <span>
                          {preset.settings.palette} · {preset.settings.themePreference} ·{' '}
                          {preset.settings.density}
                        </span>
                      </button>
                      <IconButton
                        label={`Delete preset ${preset.name}`}
                        icon={<Trash2 />}
                        size="sm"
                        variant="standard"
                        onClick={() => deleteCustomPreset(preset.id)}
                      />
                    </div>
                  ))}
                </Surface>
              </div>
            ) : null}
          </div>
        )}

        {/* RESET CONTROLS — never touch financial records */}
        <Surface level="low" bordered radius="xl" className="cd-studio-reset-box">
          <span className="cd-studio-lbl">Reset Options</span>
          <div className="cd-reset-actions">
            <Button variant="outline" size="sm" onClick={resetAppearance} fullWidth>
              Reset appearance
            </Button>
            <Button variant="outline" size="sm" onClick={resetDashboardLayout} fullWidth>
              Reset layout
            </Button>
          </div>
          <Button
            variant={confirmResetAll ? 'secondary' : 'ghost'}
            size="sm"
            leadingIcon={<RotateCcw />}
            onClick={handleResetAll}
            fullWidth
          >
            {confirmResetAll
              ? 'Tap again to reset Studio defaults'
              : 'Reset everything in Studio'}
          </Button>
          <p className="cd-studio-hint">
            Resetting appearance never deletes transactions, goals, bills, profile, or onboarding status.
          </p>
        </Surface>
      </main>
    </div>
  );
}
