import { CashDriftLogo } from '../BrandMark/CashDriftLogo';
import './StartupSplash.css';

/**
 * Static, zero-delay opening screen displayed only while IndexedDB initializes.
 * Disappears immediately once the app is ready — no animations, timers, or artificial holds.
 */
export function StartupSplash() {
  return (
    <div
      className="cd-startup-splash"
      role="status"
      aria-live="polite"
      aria-label="Opening CashDrift"
    >
      <div className="cd-startup-splash__content">
        <CashDriftLogo size={88} />
        <div className="cd-startup-splash__text">
          <span className="cd-startup-splash__name">CashDrift</span>
          <span className="cd-startup-splash__tag">
            Understand your money. Shape your spending.
          </span>
        </div>
      </div>
    </div>
  );
}
