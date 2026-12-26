/**
 * CashDrift — Smart Capture Capacitor Bridge (Offline On-Device OCR)
 * Safe no-op / web preview fallback outside native Android.
 */

import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface SmartCaptureImageResult {
  status: 'ok' | 'cancelled' | 'unsupported' | 'too-large' | 'error';
  captureId?: string;
  previewDataUrl?: string;
  mimeType?: string;
  text?: string;
  errorMessage?: string;
}

interface SmartCaptureNativePlugin {
  pickAndScanImage(): Promise<SmartCaptureImageResult>;
  getPendingSharedImage(): Promise<SmartCaptureImageResult>;
  clearTempImage(): Promise<void>;
  addListener(
    eventName: 'sharedImageReceived',
    listenerFunc: (result: SmartCaptureImageResult) => void
  ): Promise<PluginListenerHandle>;
}

const SmartCaptureNative = registerPlugin<SmartCaptureNativePlugin>('SmartCapture');

export function isSmartCaptureNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function pickAndScanScreenshot(): Promise<SmartCaptureImageResult> {
  if (!isSmartCaptureNative()) {
    return { status: 'unsupported', errorMessage: 'Offline OCR runs in the Android app.' };
  }
  return SmartCaptureNative.pickAndScanImage();
}

export async function consumePendingSharedScreenshot(): Promise<SmartCaptureImageResult> {
  if (!isSmartCaptureNative()) {
    return { status: 'cancelled' };
  }
  return SmartCaptureNative.getPendingSharedImage();
}

export async function clearTempScreenshot(): Promise<void> {
  if (!isSmartCaptureNative()) return;
  try {
    await SmartCaptureNative.clearTempImage();
  } catch {
    // Non-fatal
  }
}

export function listenForSharedScreenshots(
  onReceive: (result: SmartCaptureImageResult) => void
): () => void {
  if (!isSmartCaptureNative()) return () => {};
  let disposed = false;
  let handle: PluginListenerHandle | null = null;

  void SmartCaptureNative.addListener('sharedImageReceived', (res) => {
    if (!disposed) onReceive(res);
  })
    .then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handle = h;
      }
    })
    .catch(() => {});

  return () => {
    disposed = true;
    if (handle) void handle.remove();
  };
}
