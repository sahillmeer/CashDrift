/**
 * CashDrift — Minimal Native Android Bridge (Capacitor)
 * Strictly safe no-op on web/desktop browsers.
 * Handles status bar theme sync, hardware back button, and app exit.
 * (Screenshot OCR lives in smartCapture.ts; local reminders live in reminders.ts.)
 */

import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function syncAndroidStatusBar(
  theme: 'light' | 'dark',
  backgroundColor: string
): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: backgroundColor });
    await StatusBar.setStyle({
      style: theme === 'dark' ? Style.Dark : Style.Light,
    });
  } catch {
    // Keep UI responsive if StatusBar API is unavailable on older WebView builds
  }
}

export function registerAndroidBackHandler(
  onBack: () => void
): () => void {
  if (!isAndroidNative()) return () => {};
  let disposed = false;
  let removeHandle: (() => Promise<void>) | null = null;

  void CapApp.addListener('backButton', () => {
    if (!disposed) onBack();
  })
    .then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        removeHandle = () => handle.remove();
      }
    })
    .catch(() => {
      // Ignore if listener cannot attach
    });

  return () => {
    disposed = true;
    if (removeHandle) void removeHandle();
  };
}

export async function exitAndroidApp(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await CapApp.exitApp();
  } catch {
    // Ignore
  }
}
