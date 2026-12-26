# CashDrift

**Understand · Personalise · Improve.**

- **Current version:** `v0.1.5` (`versionCode: 6`)
- **Android package ID:** `app.cashdrift.finance`

CashDrift is an offline-first, local-only personal finance companion built for Android (via Capacitor 8) and modern mobile browsers with React, TypeScript, Vite, custom CSS, Lucide icons, and IndexedDB.

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="screenshots/IMG_20261225_094307.jpg" alt="CashDrift Home dashboard showing Safe-to-Spend Today, Time-Cost label, breakdown bar, and recent activity" width="260" /><br />
      <sub><strong>1. Home Dashboard</strong> — Safe-to-Spend Today with Time-Cost label, pool breakdown, and recent activity</sub>
    </td>
    <td align="center" width="50%">
      <img src="screenshots/IMG_20261225_094329.jpg" alt="CashDrift Activity screen with search bar, Value Score filters, and date-grouped transactions" width="260" /><br />
      <sub><strong>2. Activity &amp; Transactions</strong> — Search, Value Score filter chips, Time-Cost labels, and date-grouped entries</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="screenshots/IMG_20261225_094348.jpg" alt="CashDrift Goals screen showing Emergency Fund and Travel Fund progress, Add savings button, and contribution history" width="260" /><br />
      <sub><strong>3. Savings Goals</strong> — Circular and linear progress targets with Add savings and contribution history</sub>
    </td>
    <td align="center" width="50%">
      <img src="screenshots/1000140452-clean.png" alt="CashDrift Insights screen showing By Category donut chart and time-range selector" width="260" /><br />
      <sub><strong>4. Insights — Categories</strong> — Date-range filters and category spending donut chart</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="screenshots/1000140453-clean.png" alt="CashDrift Insights screen showing Spending Trend bar chart, Income vs Expenses line chart, and Budget vs Actual progress" width="260" /><br />
      <sub><strong>5. Insights — Trends &amp; Budgets</strong> — Daily spending bars, income vs expenses line chart, and budget vs actual progress</sub>
    </td>
    <td align="center" width="50%">
      <img src="screenshots/IMG_20261225_094459.jpg" alt="CashDrift Customization Studio showing theme modes, six accent palettes, and reset options" width="260" /><br />
      <sub><strong>6. Customization Studio</strong> — Theme modes, 6 semantic accent palettes, and safe reset controls</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="screenshots/IMG_20261225_094445.jpg" alt="CashDrift You screen showing profile, Customization Studio shortcut, Categories & Budgets, Recurring bills, Reminders, and local backup" width="260" /><br />
      <sub><strong>7. You &amp; Local Data</strong> — Profile, organization shortcuts, IndexedDB status, reminders, and JSON backup</sub>
    </td>
    <td align="center" width="50%">
      <img src="screenshots/IMG_20261225_094511.jpg" alt="CashDrift onboarding screen letting users choose between Income Mode and Student / Budget Mode" width="260" /><br />
      <sub><strong>8. Onboarding — Time-Cost Mode</strong> — Local-only setup for Income Mode or Student / Budget Mode</sub>
    </td>
  </tr>
</table>

## Core Features

- **Time-Cost Translation** — Expresses expenses in working hours (Income Mode) or budget days (Student / Budget Mode) using integer-paise arithmetic only.
- **Safe-to-Spend Today** — Dynamically divides the remaining monthly pool (budget minus fixed commitments, savings allocation, and variable spending) across remaining days in the budget cycle without double-counting recurring bills or savings goal contributions.
- **Value Score** — Optional one-tap `Worth It` / `Neutral` / `Regret` tags weighted by money spent, paired with a weekly review sheet.
- **Offline Screenshot Smart Capture** — Share payment screenshots from Android or choose them via the system photo picker; bundled on-device ML Kit text recognition extracts editable suggestions locally with mandatory user confirmation before saving.
- **Savings Goals & Contributions** — Track targets, multiple contributions, editing/undo, completion, and over-target handling.
- **Recurring Bills** — Weekly, monthly, and yearly bills with anchor-day preservation, active/paused states, mark-paid/undo linked cleanly to transactions, and Safe-to-Spend protection.
- **Reminders** — Custom (one-time, daily, weekly, monthly, yearly) and bill-linked reminders (with advance-day options and leap-year/month-end clamping). Optional Android notifications use battery-conscious inexact `AlarmManager` delivery and never create transactions or mark bills paid automatically.
- **Customization Studio & Personalization** — Live preview, 6 semantic palettes, locally bundled fonts (`Plus Jakarta Sans`, `Instrument Sans`), density modes, Home layout ordering/visibility, custom categories, category budgets, presets, and cycle preferences.
- **Local Backup & Restore** — Versioned JSON snapshot export/restore (including transactions, goals, bills, categories, budgets, reminders, customization, and custom presets) plus spreadsheet-ready CSV export.

## Privacy & Permissions

CashDrift operates completely offline on the device:

- No accounts, cloud servers, analytics, telemetry, advertisements, or AI services.
- Financial data stays in local IndexedDB (`cashdrift-local-v1`, schema v7).
- `android:allowBackup="false"` prevents silent cloud backup of local WebView state.
- Bundled webfonts (`src/assets/fonts/`) include their SIL OFL 1.1 licenses under `src/assets/fonts/licenses/`.
- `INTERNET`, `ACCESS_NETWORK_STATE`, `BIND_NOTIFICATION_LISTENER_SERVICE`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, SMS, Accessibility, and broad storage permissions are **not** requested.
- Android permissions in the merged APK:
  - `POST_NOTIFICATIONS` (runtime on Android 13+, requested only when you explicitly enable system reminders)
  - `RECEIVE_BOOT_COMPLETED` (reschedules local reminders after reboot)
  - `app.cashdrift.finance.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (AndroidX internal)

## Development & Build

### Prerequisites

- Node.js **22+** (required for native TypeScript stripping in `node --test`; tested with Node 26) and npm
- JDK 21 and Android SDK 36 (for Android builds)

### Web Verification

```bash
npm install
npm test            # Pure unit tests (Node test runner)
npm run typecheck   # tsc --noEmit
npm run build       # TypeScript build + Vite production bundle -> dist/
npm run dev         # Local dev server (127.0.0.1:5173)
```

### Android Sync & Debug APK

```bash
npm run android:sync
cd android
./gradlew assembleDebug --no-daemon
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk` (package ID `app.cashdrift.finance`).

### Release Signing & Installation Procedure

Downloadable signed APKs are published separately via **GitHub Releases** (never committed into the Git source tree). Release builds require a local, git-ignored `android/keystore.properties` file and **never** fall back to the debug signing key. Debug builds continue to work without it.

1. **Generate a permanent release keystore outside the repository** (do this once, on your own secure device/machine):

   ```bash
   mkdir -p ~/.local/share/cashdrift-keys
   keytool -genkeypair -v \
     -keystore ~/.local/share/cashdrift-keys/cashdrift-release.p12 \
     -alias cashdrift-release \
     -storetype PKCS12 \
     -keyalg RSA -keysize 4096 -validity 10000
   ```

   Store the **PKCS12 (`.p12`)** keystore **outside** the repository folder (PKCS12 is the default keystore format in JDK 21). Use strong unique passwords.

2. **Back up the keystore securely offline**
   - Keep at least two encrypted offline backups of both the `.p12` file and its credentials (alias, store password, key password), such as an encrypted password manager and an offline encrypted drive.
   - **Reuse this exact same keystore for every future update.** Losing it permanently prevents in-place updates for existing installs of `app.cashdrift.finance`.

3. **Configure local signing credentials**
   - Copy `android/keystore.properties.example` to `android/keystore.properties` (git-ignored).
   - Replace every `REPLACE_WITH_*` placeholder with the absolute path to your external `.p12` file, alias, and passwords.
   - Never commit `android/keystore.properties`, any `.p12`/`.jks`/`.keystore`/`.pfx`/`.pk8`/`.pem` file, or passwords.

4. **Build a signed release APK** (signs with APK Signature Scheme v2 and v3; fails immediately if credentials are missing or invalid):

   ```bash
   npm run android:sync
   cd android
   ./gradlew assembleRelease --no-daemon
   ```

   Output: `android/app/build/outputs/apk/release/app-release.apk`.

5. **Migrating from an installed debug build**
   - Debug builds use Android's debug certificate and cannot be updated in place by a release-signed APK.
   - Export a backup via **You → Export JSON backup**.
   - Uninstall the debug APK.
   - Install the signed release APK.
   - Restore your file via **You → Restore from JSON backup**.

- Exported JSON/CSV backups are unencrypted plaintext containing sensitive financial records — store them privately.

## License

CashDrift is licensed under the MIT License.
See the LICENSE file for details.
