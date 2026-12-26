import { useState } from 'react';
import { Clock, GraduationCap } from 'lucide-react';
import { SafeToSpendHero, SegmentedControl, type SafeToSpendMode } from '@/components';
import { HERO_SAMPLE_DATA } from '@/data/sampleData';

export function HeroShowcase() {
  const [mode, setMode] = useState<SafeToSpendMode>('income');

  return (
    <section className="cd-section" aria-labelledby="sec-hero">
      <div className="cd-section__head">
        <h2 id="sec-hero" className="cd-section__title">Safe-to-Spend Hero Concept</h2>
        <p className="cd-section__desc">
          Reusable flagship hero with daily allowance, Time-Cost pill, distribution bar, and expandable calculation tray.
        </p>
      </div>

      <SegmentedControl
        ariaLabel="Time-Cost mode sample"
        value={mode}
        onChange={setMode}
        fullWidth
        options={[
          { value: 'income', label: 'Income Mode', icon: <Clock /> },
          { value: 'student', label: 'Student Mode', icon: <GraduationCap /> },
        ]}
      />

      <SafeToSpendHero data={HERO_SAMPLE_DATA[mode]} />
    </section>
  );
}
