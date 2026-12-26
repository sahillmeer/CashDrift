import { useTheme } from '@/theme/ThemeContext';
import { BRAND_SWATCHES, SEMANTIC_SWATCHES, SURFACE_SWATCHES, type SwatchToken } from '@/theme/tokens';

function SwatchGrid({ items, mode }: { items: SwatchToken[]; mode: 'light' | 'dark' }) {
  return (
    <div className="cd-swatch-grid">
      {items.map((item) => {
        const hex = mode === 'dark' ? item.darkHex : item.lightHex;
        return (
          <div key={item.token} className="cd-swatch">
            <div
              className="cd-swatch__color"
              style={{ backgroundColor: `var(${item.token})` }}
              aria-hidden="true"
            />
            <div className="cd-swatch__info">
              <span className="cd-swatch__name">{item.name}</span>
              <span className="cd-swatch__hex">{hex}</span>
              <span className="cd-swatch__role">{item.role}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ColorPalette() {
  const { theme } = useTheme();

  return (
    <section className="cd-section" aria-labelledby="sec-palette">
      <div className="cd-section__head">
        <h2 id="sec-palette" className="cd-section__title">Lagoon Colour System</h2>
        <p className="cd-section__desc">
          Showing live <strong>{theme === 'dark' ? 'Dark' : 'Light'}</strong> tokens — authored independently, not inverted.
        </p>
      </div>

      <span className="cd-mini-label">Brand Anchors</span>
      <SwatchGrid items={BRAND_SWATCHES} mode={theme} />

      <span className="cd-mini-label">Tonal Surfaces</span>
      <SwatchGrid items={SURFACE_SWATCHES} mode={theme} />

      <span className="cd-mini-label">Semantic & Value Score</span>
      <SwatchGrid items={SEMANTIC_SWATCHES} mode={theme} />
    </section>
  );
}
