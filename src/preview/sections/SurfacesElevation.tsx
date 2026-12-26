import { Surface } from '@/components';

export function SurfacesElevation() {
  return (
    <section className="cd-section" aria-labelledby="sec-surfaces">
      <div className="cd-section__head">
        <h2 id="sec-surfaces" className="cd-section__title">Surfaces & Elevation</h2>
        <p className="cd-section__desc">
          Intentional upward tonal ladder from canvas to highest well, with crisp hairline edges in dark mode instead of heavy shadows.
        </p>
      </div>

      {/* Nested tonal stack preview so separation is unmistakable */}
      <Surface level="lowest" elevation={0} bordered radius="xl" className="cd-tonal-nest">
        <div className="cd-nest-meta">
          <strong>Lowest · Primary Card</strong>
          <span className="cd-type-meta">--surface-lowest</span>
        </div>
        <Surface level="low" radius="lg" bordered className="cd-tonal-nest">
          <div className="cd-nest-meta">
            <strong>Low · Grouped Plane</strong>
            <span className="cd-type-meta">--surface-low</span>
          </div>
          <Surface level="container" radius="md" bordered className="cd-tonal-nest">
            <div className="cd-nest-meta">
              <strong>Container · Tonal Layer</strong>
              <span className="cd-type-meta">--surface-container</span>
            </div>
            <Surface level="high" radius="md" bordered className="cd-tonal-leaf">
              <strong>High · Active Fill</strong>
              <span className="cd-type-meta">--surface-high</span>
            </Surface>
          </Surface>
        </Surface>
      </Surface>

      <div className="cd-grid-2">
        <Surface level="lowest" elevation={1} bordered radius="lg">
          <div className="cd-stack" style={{ gap: '0.25rem' }}>
            <strong style={{ fontFamily: 'var(--font-display)' }}>Resting · Elev 1</strong>
            <span style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-muted)' }}>
              Subtle lift + catchlight
            </span>
          </div>
        </Surface>
        <Surface level="container" elevation={2} bordered radius="xl">
          <div className="cd-stack" style={{ gap: '0.25rem' }}>
            <strong style={{ fontFamily: 'var(--font-display)' }}>Floating · Elev 2</strong>
            <span style={{ fontSize: 'var(--text-body-sm)', color: 'var(--ink-muted)' }}>
              Dock & sheets
            </span>
          </div>
        </Surface>
      </div>
    </section>
  );
}
