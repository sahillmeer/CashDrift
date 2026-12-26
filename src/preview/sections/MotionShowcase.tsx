import { useState } from 'react';
import { Play, Sparkles, Zap } from 'lucide-react';
import { Button, SegmentedControl, Surface } from '@/components';
import { useTheme } from '@/theme/ThemeContext';

export function MotionShowcase() {
  const [atEnd, setAtEnd] = useState(false);
  const { motion, setMotion } = useTheme();

  return (
    <section className="cd-section" aria-labelledby="sec-motion">
      <div className="cd-section__head">
        <h2 id="sec-motion" className="cd-section__title">Motion & Preferences</h2>
        <p className="cd-section__desc">
          Compare standard, snappy spring, and emphasized deceleration curves. Respects OS reduced-motion automatically.
        </p>
      </div>

      <Surface level="lowest" bordered radius="lg" className="cd-stack">
        <SegmentedControl
          ariaLabel="Motion preference"
          value={motion}
          onChange={setMotion}
          fullWidth
          options={[
            { value: 'expressive', label: 'Expressive', icon: <Sparkles /> },
            { value: 'reduced', label: 'Reduced', icon: <Zap /> },
          ]}
        />

        <div className="cd-motion-stage">
          <span className="cd-mini-label">Standard · 260ms</span>
          <div className={`cd-motion-track ${atEnd ? 'is-end' : ''}`}>
            <div className="cd-motion-puck cd-motion-puck--standard" />
          </div>

          <span className="cd-mini-label">Snappy Spring · 420ms</span>
          <div className={`cd-motion-track ${atEnd ? 'is-end' : ''}`}>
            <div className="cd-motion-puck cd-motion-puck--spring" />
          </div>

          <span className="cd-mini-label">Emphasized Decel · 560ms</span>
          <div className={`cd-motion-track ${atEnd ? 'is-end' : ''}`}>
            <div className="cd-motion-puck cd-motion-puck--decel" />
          </div>
        </div>

        <Button
          variant="tonal"
          leadingIcon={<Play />}
          onClick={() => setAtEnd((prev) => !prev)}
        >
          {atEnd ? 'Reset Curves' : 'Trigger Motion'}
        </Button>
      </Surface>
    </section>
  );
}
