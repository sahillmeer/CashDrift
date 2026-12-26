# Native Android Integrations

Capacitor TypeScript bridges for CashDrift's Android runtime (safe no-ops on web browsers):

- `androidBridge.ts` — Status bar theme synchronization, Android hardware back-button listener, and app exit (`@capacitor/status-bar`, `@capacitor/app`)
- `smartCapture.ts` — Bridge to `SmartCapturePlugin.java` for Android share-sheet screenshot import (`ACTION_SEND` `image/*`), system photo picker, temporary screenshot cleanup, and offline on-device ML Kit text recognition (zero storage permissions)
- `reminders.ts` — Bridge to `ReminderPlugin.java` for optional `POST_NOTIFICATIONS` runtime requests, inexact `AlarmManager` scheduling (rescheduled across reboot/time/timezone changes by `ReminderBootReceiver`), cancellation, and notification tap deep-links

No Notification Listener, Accessibility Service, SMS, exact-alarm, or network permissions are used.
