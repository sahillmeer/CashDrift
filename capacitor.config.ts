import type { CapacitorConfig } from '@capacitor/cli';

/**
 * CashDrift — Capacitor Android Configuration
 *
 * NOTE:
 * - `app.cashdrift.finance` is the confirmed Android application ID.
 * - Background color is intentionally omitted here so Android's day/night
 *   windowBackground and MainActivity.applyStartupBackground() match the
 *   user's light/dark theme seamlessly without flashing light on dark mode.
 */
const config: CapacitorConfig = {
  appId: 'app.cashdrift.finance',
  appName: 'CashDrift',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
    },
  },
};

export default config;
