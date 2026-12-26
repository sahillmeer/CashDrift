import { Amount, Surface } from '@/components';

export function TypographyScale() {
  return (
    <section className="cd-section" aria-labelledby="sec-type">
      <div className="cd-section__head">
        <h2 id="sec-type" className="cd-section__title">Typography & Amounts</h2>
        <p className="cd-section__desc">
          Plus Jakarta Sans for expressive headings and numerals; Instrument Sans for calm body copy.
        </p>
      </div>

      <Surface level="lowest" bordered radius="lg">
        <div className="cd-type-item">
          <span className="cd-type-meta">Hero Amount · Tabular Numerals</span>
          <Amount value="1,180" size="hero" timeCost="5.9 hours of work" />
        </div>
        <div className="cd-type-item">
          <span className="cd-type-meta">Large Amount · Section Total</span>
          <Amount value="18,450" size="lg" timeCost="Monthly variable spend" />
        </div>
        <div className="cd-type-item">
          <span className="cd-type-meta">Positive Credit · Teal Status</span>
          <Amount value="4,200" sign="+" size="md" tone="positive" timeCost="Freelance payout" />
        </div>
        <div className="cd-type-item">
          <span className="cd-type-meta">Headline Medium · 20px Bold</span>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-headline-md)', fontWeight: 700 }}>
            Understand · Personalise · Improve
          </span>
        </div>
        <div className="cd-type-item">
          <span className="cd-type-meta">Body Medium · 15px Regular</span>
          <span style={{ color: 'var(--ink-secondary)' }}>
            Calm, readable financial copy designed for mobile screens with generous line-height and zero clutter.
          </span>
        </div>
        <div className="cd-type-item">
          <span className="cd-type-meta">Label Micro · 11px Semibold</span>
          <span style={{ fontSize: 'var(--text-label-sm)', fontWeight: 600, letterSpacing: 'var(--tracking-wider)', textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
            Local-first · Offline · Private
          </span>
        </div>
      </Surface>
    </section>
  );
}
