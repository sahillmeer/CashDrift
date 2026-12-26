import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILT_IN_PRESETS,
  createDefaultCustomization,
  moveHomeSection,
  normalizeCustomization,
  resetAppearanceOnly,
  resetDashboardLayoutOnly,
  toggleHomeSectionVisibility,
} from './model.ts';

test('default customization preserves Lagoon identity and all Home sections visible', () => {
  const def = createDefaultCustomization();
  assert.equal(def.palette, 'lagoon');
  assert.equal(def.fontPair, 'jakarta-instrument');
  assert.equal(def.themePreference, 'system');
  assert.equal(def.density, 'comfortable');
  assert.equal(def.motion, 'expressive');
  assert.equal(def.defaultActivityFilter, 'all');
  assert.equal(def.summaryPeriodDefault, 'month');
  assert.equal(def.insightsEmphasis, 'categories');
  assert.equal(def.promptValueScore, true);
  assert.equal(def.enableCategoryBudgets, true);
  assert.equal(def.enableGoals, true);
  assert.deepEqual(def.homeSections, [
    { id: 'hero', visible: true },
    { id: 'overview', visible: true },
    { id: 'budgets', visible: true },
    { id: 'recent', visible: true },
  ]);
});

test('normalizeCustomization safely repairs invalid or legacy settings', () => {
  const normalized = normalizeCustomization({
    themePreference: 'dark',
    palette: 'nonexistent',
    fontPair: 'comic-sans',
    density: 'spacious',
    motion: 'reduced',
    defaultActivityFilter: 'invalid',
    summaryPeriodDefault: 'week',
    insightsEmphasis: 'value-score',
    promptValueScore: false,
    homeSections: [
      { id: 'recent', visible: false },
      { id: 'hero', visible: false },
    ],
  });
  assert.equal(normalized.themePreference, 'dark');
  assert.equal(normalized.palette, 'lagoon');
  assert.equal(normalized.fontPair, 'jakarta-instrument');
  assert.equal(normalized.density, 'comfortable');
  assert.equal(normalized.motion, 'reduced');
  assert.equal(normalized.defaultActivityFilter, 'all');
  assert.equal(normalized.summaryPeriodDefault, 'week');
  assert.equal(normalized.insightsEmphasis, 'value-score');
  assert.equal(normalized.promptValueScore, false);
  assert.deepEqual(normalized.homeSections, [
    { id: 'recent', visible: false },
    { id: 'hero', visible: true },
    { id: 'overview', visible: true },
    { id: 'budgets', visible: true },
  ]);
});

test('moveHomeSection reorders immutably and respects bounds', () => {
  const base = createDefaultCustomization().homeSections;
  const up = moveHomeSection(base, 'recent', 'up');
  assert.deepEqual(
    up.map((s) => s.id),
    ['hero', 'overview', 'recent', 'budgets']
  );
  assert.deepEqual(moveHomeSection(base, 'hero', 'up'), base);
  assert.deepEqual(
    base.map((s) => s.id),
    ['hero', 'overview', 'budgets', 'recent']
  );
});

test('toggleHomeSectionVisibility protects Safe-to-Spend hero with clear explanation', () => {
  const base = createDefaultCustomization().homeSections;
  const blocked = toggleHomeSectionVisibility(base, 'hero');
  assert.equal(blocked.sections[0].visible, true);
  assert.ok(blocked.blockedReason?.includes('Safe-to-Spend'));

  const toggled = toggleHomeSectionVisibility(base, 'budgets');
  assert.equal(toggled.blockedReason, undefined);
  assert.equal(toggled.sections[2].visible, false);
});

test('reset helpers reset appearance and layout independently without losing functional prefs', () => {
  const custom = {
    ...createDefaultCustomization(),
    themePreference: 'dark' as const,
    palette: 'forest' as const,
    fontPair: 'instrument-only' as const,
    density: 'compact' as const,
    motion: 'reduced' as const,
    defaultActivityFilter: 'worth' as const,
    promptValueScore: false,
    homeSections: [
      { id: 'recent' as const, visible: false },
      { id: 'hero' as const, visible: true },
      { id: 'overview' as const, visible: true },
      { id: 'budgets' as const, visible: true },
    ],
  };

  const resetApp = resetAppearanceOnly(custom);
  assert.equal(resetApp.palette, 'lagoon');
  assert.equal(resetApp.themePreference, 'system');
  assert.equal(resetApp.defaultActivityFilter, 'worth');
  assert.equal(resetApp.promptValueScore, false);
  assert.deepEqual(resetApp.homeSections, custom.homeSections);

  const resetLay = resetDashboardLayoutOnly(custom);
  assert.equal(resetLay.palette, 'forest');
  assert.equal(resetLay.themePreference, 'dark');
  assert.deepEqual(
    resetLay.homeSections.map((s) => s.id),
    ['hero', 'overview', 'budgets', 'recent']
  );
});

test('built-in presets normalize cleanly', () => {
  const names = BUILT_IN_PRESETS.map((p) => p.name);
  assert.ok(names.includes('Lagoon Classic'));
  assert.ok(names.includes('Midnight'));
  assert.ok(names.includes('Minimal'));
  assert.ok(names.includes('Ocean Calm'));
  for (const preset of BUILT_IN_PRESETS) {
    assert.deepEqual(normalizeCustomization(preset.settings), preset.settings);
  }
});
