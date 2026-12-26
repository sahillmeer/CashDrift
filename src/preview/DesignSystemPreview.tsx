import { ArrowLeft, Moon, ShieldCheck, Sun } from 'lucide-react';
import { IconButton, SegmentedControl, Surface } from '@/components';
import { CashDriftLogo } from '@/components/BrandMark/CashDriftLogo';
import { useRouter } from '@/navigation/RouterContext';
import { useTheme, type DensityMode } from '@/theme/ThemeContext';
import { HeroShowcase } from './sections/HeroShowcase';
import { ColorPalette } from './sections/ColorPalette';
import { TypographyScale } from './sections/TypographyScale';
import { SurfacesElevation } from './sections/SurfacesElevation';
import { ControlsShowcase } from './sections/ControlsShowcase';
import { TransactionSamples } from './sections/TransactionSamples';
import { ProgressAndScore } from './sections/ProgressAndScore';
import { MotionShowcase } from './sections/MotionShowcase';
import { SheetAndDockDemo } from './sections/SheetAndDockDemo';
import './DesignSystemPreview.css';

export function DesignSystemPreview() {
  const { theme, toggleTheme, density, setDensity } = useTheme();
  const { navigate } = useRouter();

  return (
    <div className="cd-preview-shell">
      <header className="cd-preview-header">
        <div className="cd-preview-header__inner">
          <div className="cd-brand">
            <IconButton
              label="Back to CashDrift app"
              icon={<ArrowLeft />}
              variant="standard"
              size="sm"
              onClick={() => navigate('home')}
            />
            <CashDriftLogo size={32} />
            <div className="cd-brand__text">
              <span className="cd-brand__name">CashDrift</span>
              <span className="cd-brand__tag">Dev · Design System</span>
            </div>
          </div>

          <div className="cd-preview-header__actions">
            <IconButton
              label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              icon={theme === 'dark' ? <Sun /> : <Moon />}
              variant="tonal"
              size="sm"
              onClick={toggleTheme}
            />
          </div>
        </div>
      </header>

      <main className="cd-preview-main">
        <div className="cd-intro">
          <span className="cd-intro__eyebrow">Lagoon Palette · Visual Foundation</span>
          <h1 className="cd-intro__title">Understand · Personalise · Improve.</h1>
          <p className="cd-intro__copy">
            Mobile-first visual preview of CashDrift’s Phase 1 design tokens and reusable components.
            All numbers shown are static INR sample data for visual evaluation.
          </p>

          <SegmentedControl<DensityMode>
            ariaLabel="Interface density preview"
            value={density}
            onChange={setDensity}
            fullWidth
            options={[
              { value: 'compact', label: 'Compact' },
              { value: 'comfortable', label: 'Comfortable' },
            ]}
          />
        </div>

        <HeroShowcase />
        <ColorPalette />
        <TypographyScale />
        <SurfacesElevation />
        <ControlsShowcase />
        <TransactionSamples />
        <ProgressAndScore />
        <MotionShowcase />
        <SheetAndDockDemo />

        <Surface level="container" radius="lg" className="cd-note-card">
          <ShieldCheck aria-hidden="true" />
          <p>
            <strong>Phase 1 scope check:</strong> Local-first foundation only. No database, financial
            calculations, OCR, notification capture, authentication, or cloud integrations are included.
          </p>
        </Surface>
      </main>
    </div>
  );
}
