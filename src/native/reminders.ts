/**
 * CashDrift — Android Local Reminders Bridge (POST_NOTIFICATIONS + inexact AlarmManager)
 *
 * Privacy & battery guarantees:
 * - Only SENDS CashDrift reminders. Never reads other apps' notifications.
 * - Never requests exact-alarm, SMS, Accessibility, or Notification Listener permissions.
 * - Gracefully reports unsupported on web so in-app reminders keep working everywhere.
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import type { ScheduledReminderPayload } from '@/finance/reminders';

export type ReminderPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface ReminderStatusResult {
  supported: boolean;
  permission: ReminderPermissionState;
  enabled: boolean;
  scheduledCount: number;
}

export interface ReminderTapPayload {
  route: 'bills' | 'reminders';
  targetId: string;
}

interface ReminderNativePlugin {
  getStatus(): Promise<ReminderStatusResult>;
  requestPermission(): Promise<{ permission: ReminderPermissionState }>;
  syncReminders(options: {
    enabled: boolean;
    reminders: ScheduledReminderPayload[];
  }): Promise<{ scheduledCount: number }>;
  cancelAll(): Promise<void>;
  consumePendingTap(): Promise<{ hasTap: boolean; route?: 'bills' | 'reminders'; targetId?: string }>;
  addListener(
    eventName: 'reminderTapped',
    listener: (payload: ReminderTapPayload) => void
  ): Promise<{ remove: () => void }>;
}

const nativePlugin = registerPlugin<ReminderNativePlugin>('CashDriftReminders');

export function isRemindersNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function getReminderNativeStatus(): Promise<ReminderStatusResult> {
  if (!isRemindersNative()) {
    return {
      supported: false,
      permission: 'unsupported',
      enabled: false,
      scheduledCount: 0,
    };
  }
  try {
    return await nativePlugin.getStatus();
  } catch {
    return {
      supported: false,
      permission: 'unsupported',
      enabled: false,
      scheduledCount: 0,
    };
  }
}

export async function requestReminderPermission(): Promise<ReminderPermissionState> {
  if (!isRemindersNative()) return 'unsupported';
  try {
    const res = await nativePlugin.requestPermission();
    return res.permission;
  } catch {
    return 'denied';
  }
}

export async function syncNativeReminders(
  enabled: boolean,
  reminders: ScheduledReminderPayload[]
): Promise<number> {
  if (!isRemindersNative()) return 0;
  try {
    const res = await nativePlugin.syncReminders({ enabled, reminders });
    return res.scheduledCount;
  } catch {
    return 0;
  }
}

export async function cancelAllNativeReminders(): Promise<void> {
  if (!isRemindersNative()) return;
  try {
    await nativePlugin.cancelAll();
  } catch {
    // Non-fatal
  }
}

export async function consumePendingReminderTap(): Promise<ReminderTapPayload | null> {
  if (!isRemindersNative()) return null;
  try {
    const res = await nativePlugin.consumePendingTap();
    if (res.hasTap && (res.route === 'bills' || res.route === 'reminders')) {
      return { route: res.route, targetId: res.targetId ?? '' };
    }
    return null;
  } catch {
    return null;
  }
}

export function listenForReminderTaps(cb: (payload: ReminderTapPayload) => void): () => void {
  if (!isRemindersNative()) return () => {};
  let handle: { remove: () => void } | null = null;
  let active = true;
  void nativePlugin
    .addListener('reminderTapped', (payload) => {
      if (active && payload) cb(payload);
    })
    .then((h) => {
      if (!active) h.remove();
      else handle = h;
    })
    .catch(() => {});
  return () => {
    active = false;
    handle?.remove();
  };
}
