import { useState } from 'react';
import {
  CircularProgress,
  LinearProgress,
  Surface,
  ValueScoreChips,
  type ValueScore,
} from '@/components';

export function ProgressAndScore() {
  const [score, setScore] = useState<ValueScore | null>('worth');

  return (
    <section className="cd-section" aria-labelledby="sec-progress">
      <div className="cd-section__head">
        <h2 id="sec-progress" className="cd-section__title">Progress & Value Score</h2>
        <p className="cd-section__desc">
          Visual meters and one-tap removable satisfaction tags (icon + label, never colour alone).
        </p>
      </div>

      <Surface level="lowest" bordered radius="lg" className="cd-stack">
        <span className="cd-mini-label">Interactive Value Score Picker</span>
        <ValueScoreChips value={score} onChange={setScore} />
        <p style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-muted)' }}>
          {score
            ? `Selected: ${score === 'worth' ? 'Worth It' : score === 'neutral' ? 'Neutral' : 'Regret'} — tap again to clear.`
            : 'No tag selected (optional).'}
        </p>

        <span className="cd-mini-label" style={{ marginTop: 'var(--space-2)' }}>Linear Progress</span>
        <LinearProgress value={68} label="Worth It share (sample by ₹ spent)" tone="calm" showPercent />
        <LinearProgress value={42} label="Emergency cushion goal" tone="secondary" size="sm" showPercent />
        <LinearProgress value={84} label="Dining budget pace" tone="warm" showPercent />

        <span className="cd-mini-label" style={{ marginTop: 'var(--space-2)' }}>Circular Progress</span>
        <div className="cd-row" style={{ justifyContent: 'space-around', paddingTop: 'var(--space-2)' }}>
          <CircularProgress value={68} tone="primary" ariaLabel="Worth It percentage sample">
            <strong className="tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>68%</strong>
            <span style={{ fontSize: '0.6875rem', color: 'var(--ink-muted)' }}>Worth It</span>
          </CircularProgress>
          <CircularProgress value={22} tone="secondary" ariaLabel="Neutral percentage sample">
            <strong className="tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>22%</strong>
            <span style={{ fontSize: '0.6875rem', color: 'var(--ink-muted)' }}>Neutral</span>
          </CircularProgress>
          <CircularProgress value={10} tone="warm" ariaLabel="Regret percentage sample">
            <strong className="tabular-nums" style={{ fontFamily: 'var(--font-display)' }}>10%</strong>
            <span style={{ fontSize: '0.6875rem', color: 'var(--ink-muted)' }}>Regret</span>
          </CircularProgress>
        </div>
      </Surface>
    </section>
  );
}
