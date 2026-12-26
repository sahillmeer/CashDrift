package app.cashdrift.finance;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Battery-conscious local reminder receiver.
 * - Sends CashDrift reminders only; never reads other apps' notifications.
 * - Uses inexact AlarmManager delivery (no exact-alarm permission).
 * - Automatically reschedules the next occurrence for repeating reminders.
 */
public class ReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "cashdrift_reminders";
    public static final String PREFS_NAME = "cashdrift_reminders";
    public static final String KEY_ENABLED = "system_enabled";
    public static final String KEY_LIST = "scheduled_json";
    public static final String EXTRA_ID = "cd_rem_id";
    public static final String EXTRA_CODE = "cd_rem_code";
    public static final String EXTRA_TITLE = "cd_rem_title";
    public static final String EXTRA_BODY = "cd_rem_body";
    public static final String EXTRA_ROUTE = "cd_reminder_route";
    public static final String EXTRA_TARGET_ID = "cd_reminder_target_id";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_ENABLED, false)) return;

        String id = intent.getStringExtra(EXTRA_ID);
        int requestCode = intent.getIntExtra(EXTRA_CODE, 1);
        String title = intent.getStringExtra(EXTRA_TITLE);
        String body = intent.getStringExtra(EXTRA_BODY);
        String route = intent.getStringExtra(EXTRA_ROUTE);
        String targetId = intent.getStringExtra(EXTRA_TARGET_ID);

        if (title == null || title.trim().isEmpty()) {
            title = "CashDrift reminder";
        }
        if (body == null) {
            body = "Open CashDrift to review.";
        }
        if (route == null || route.isEmpty()) {
            route = "reminders";
        }

        if (hasPostNotificationPermission(context)) {
            ensureChannel(context);
            Intent tapIntent = new Intent(context, MainActivity.class);
            tapIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            tapIntent.putExtra(EXTRA_ROUTE, route);
            tapIntent.putExtra(EXTRA_TARGET_ID, targetId != null ? targetId : "");

            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
            PendingIntent tapPi = PendingIntent.getActivity(context, requestCode, tapIntent, piFlags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setContentIntent(tapPi);

            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(requestCode, builder.build());
            }
        }

        // Reschedule repeating reminder deterministically (inexact)
        if (id != null && !id.isEmpty()) {
            rescheduleSingleFromStore(context, id);
        }
    }

    public static boolean hasPostNotificationPermission(Context context) {
        if (Build.VERSION.SDK_INT < 33) return true;
        return ContextCompat.checkSelfPermission(context, android.Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED;
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "CashDrift Reminders",
                    NotificationManager.IMPORTANCE_DEFAULT
                );
                ch.setDescription("Scheduled bill and personal budget reminders from CashDrift.");
                nm.createNotificationChannel(ch);
            }
        }
    }

    public static void scheduleAlarm(Context context, JSONObject obj, long triggerAtMs) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null || triggerAtMs <= System.currentTimeMillis()) return;

        int requestCode = obj.optInt("requestCode", 1);
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.putExtra(EXTRA_ID, obj.optString("id", ""));
        intent.putExtra(EXTRA_CODE, requestCode);
        intent.putExtra(EXTRA_TITLE, obj.optString("title", "CashDrift reminder"));
        intent.putExtra(EXTRA_BODY, obj.optString("body", "Open CashDrift to review."));
        intent.putExtra(EXTRA_ROUTE, obj.optString("route", "reminders"));
        intent.putExtra(EXTRA_TARGET_ID, obj.optString("targetId", ""));

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(context, requestCode, intent, flags);

        // Battery-conscious INEXACT scheduling (zero SCHEDULE_EXACT_ALARM / USE_EXACT_ALARM)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        }
    }

    public static void cancelAlarm(Context context, int requestCode) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent intent = new Intent(context, ReminderReceiver.class);
        int flags = PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(context, requestCode, intent, flags);
        if (pi != null) {
            am.cancel(pi);
            pi.cancel();
        }
    }

    public static void cancelAllFromStore(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_LIST, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj != null) {
                    cancelAlarm(context, obj.optInt("requestCode", 0));
                }
            }
        } catch (Exception ignored) {
        }
    }

    public static int rescheduleAllFromStore(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_ENABLED, false)) return 0;
        String raw = prefs.getString(KEY_LIST, "[]");
        long now = System.currentTimeMillis();
        int count = 0;
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                int rc = obj.optInt("requestCode", 0);
                if (rc > 0) cancelAlarm(context, rc);
                long triggerMs = computeNextTriggerMs(obj, now);
                if (triggerMs > now) {
                    scheduleAlarm(context, obj, triggerMs);
                    count++;
                }
            }
        } catch (Exception ignored) {
        }
        return count;
    }

    private static void rescheduleSingleFromStore(Context context, String id) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_LIST, "[]");
        long now = System.currentTimeMillis();
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj != null && id.equals(obj.optString("id", ""))) {
                    String schedule = obj.optString("schedule", "once");
                    if ("once".equals(schedule)) return;
                    long nextMs = computeNextTriggerMs(obj, now + 60_000L);
                    if (nextMs > now) {
                        scheduleAlarm(context, obj, nextMs);
                    }
                    return;
                }
            }
        } catch (Exception ignored) {
        }
    }

    /**
     * Compute next trigger time in local timezone strictly after `nowMs`.
     * Matches JS `getNextReminderOccurrence()` for once, daily, weekly, monthly, and yearly rules,
     * including leap-year/month-end clamping and advance days for bill-linked reminders.
     */
    public static long computeNextTriggerMs(JSONObject obj, long nowMs) {
        long supplied = obj.optLong("triggerAtMs", 0L);
        String schedule = obj.optString("schedule", "once");
        String kind = obj.optString("kind", "custom");
        String linkedFreq = obj.optString("linkedBillFrequency", "");
        String linkedDue = obj.optString("linkedBillDueDate", "");
        int linkedAnchorDay = obj.optInt("linkedBillAnchorDay", 0);
        int advanceDays = Math.max(0, Math.min(30, obj.optInt("advanceDays", 0)));

        if ("bill".equals(kind) && !linkedFreq.isEmpty()) {
            schedule = linkedFreq;
        }

        if ("once".equals(schedule)) {
            return supplied > nowMs ? supplied : 0L;
        }

        String timeOfDay = obj.optString("timeOfDay", "09:00");
        int hour = 9;
        int minute = 0;
        String[] hm = timeOfDay.split(":");
        if (hm.length == 2) {
            try {
                hour = Integer.parseInt(hm[0]);
                minute = Integer.parseInt(hm[1]);
            } catch (Exception ignored) {
            }
        }

        // Exact bill-anchor scheduling (matches JS advanceDueDate + advanceDays across month/year boundaries)
        if ("bill".equals(kind) && !linkedDue.isEmpty()) {
            int[] ymd = parseIsoDate(linkedDue);
            if (ymd != null) {
                int year = ymd[0];
                int month0 = ymd[1] - 1;
                int day = ymd[2];
                int anchorDay = linkedAnchorDay >= 1 && linkedAnchorDay <= 31 ? linkedAnchorDay : day;

                if ("weekly".equals(schedule)) {
                    Calendar due = Calendar.getInstance();
                    due.clear();
                    due.set(Calendar.YEAR, year);
                    due.set(Calendar.MONTH, month0);
                    due.set(Calendar.DAY_OF_MONTH, day);
                    due.set(Calendar.HOUR_OF_DAY, hour);
                    due.set(Calendar.MINUTE, minute);
                    for (int i = 0; i < 120; i++) {
                        Calendar trigger = (Calendar) due.clone();
                        if (advanceDays > 0) trigger.add(Calendar.DAY_OF_MONTH, -advanceDays);
                        if (trigger.getTimeInMillis() > nowMs) {
                            return trigger.getTimeInMillis();
                        }
                        due.add(Calendar.DAY_OF_MONTH, 7);
                    }
                    return supplied > nowMs ? supplied : 0L;
                }

                if ("yearly".equals(schedule)) {
                    for (int i = 0; i < 40; i++) {
                        Calendar due = clampedCalendar(year + i, month0, anchorDay, hour, minute);
                        if (advanceDays > 0) due.add(Calendar.DAY_OF_MONTH, -advanceDays);
                        if (due.getTimeInMillis() > nowMs) {
                            return due.getTimeInMillis();
                        }
                    }
                    return supplied > nowMs ? supplied : 0L;
                }

                // Monthly bill
                int y = year;
                int m0 = month0;
                for (int i = 0; i < 120; i++) {
                    Calendar due = clampedCalendar(y, m0, anchorDay, hour, minute);
                    if (advanceDays > 0) due.add(Calendar.DAY_OF_MONTH, -advanceDays);
                    if (due.getTimeInMillis() > nowMs) {
                        return due.getTimeInMillis();
                    }
                    m0++;
                    if (m0 > 11) {
                        m0 = 0;
                        y++;
                    }
                }
                return supplied > nowMs ? supplied : 0L;
            }
        }

        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(nowMs);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);

        if ("daily".equals(schedule)) {
            cal.set(Calendar.HOUR_OF_DAY, hour);
            cal.set(Calendar.MINUTE, minute);
            if (cal.getTimeInMillis() <= nowMs) {
                cal.add(Calendar.DAY_OF_MONTH, 1);
            }
            return cal.getTimeInMillis();
        }

        if ("weekly".equals(schedule)) {
            int targetDow = obj.optInt("dayOfWeek", 0); // 0=Sun..6=Sat
            int calTarget = targetDow + 1; // Calendar.SUNDAY=1..SATURDAY=7
            cal.set(Calendar.HOUR_OF_DAY, hour);
            cal.set(Calendar.MINUTE, minute);
            int delta = (calTarget - cal.get(Calendar.DAY_OF_WEEK) + 7) % 7;
            cal.add(Calendar.DAY_OF_MONTH, delta);
            if (cal.getTimeInMillis() <= nowMs) {
                cal.add(Calendar.DAY_OF_MONTH, 7);
            }
            return cal.getTimeInMillis();
        }

        if ("yearly".equals(schedule)) {
            int[] startYmd = parseIsoDate(obj.optString("startDate", ""));
            int anchorMonth0 = startYmd != null ? startYmd[1] - 1 : cal.get(Calendar.MONTH);
            int desiredDay = Math.max(1, Math.min(31, obj.optInt("dayOfMonth", startYmd != null ? startYmd[2] : 1)));
            int startYear = startYmd != null ? Math.max(cal.get(Calendar.YEAR), startYmd[0]) : cal.get(Calendar.YEAR);
            for (int i = 0; i < 40; i++) {
                Calendar cand = clampedCalendar(startYear + i, anchorMonth0, desiredDay, hour, minute);
                if (cand.getTimeInMillis() > nowMs) {
                    return cand.getTimeInMillis();
                }
            }
            return supplied > nowMs ? supplied : 0L;
        }

        // Monthly (preserve desired day-of-month, clamping to last day of shorter months)
        int desiredDay = Math.max(1, Math.min(31, obj.optInt("dayOfMonth", 1)));
        int year = cal.get(Calendar.YEAR);
        int month = cal.get(Calendar.MONTH);
        for (int i = 0; i < 36; i++) {
            Calendar cand = clampedCalendar(year, month, desiredDay, hour, minute);
            if (cand.getTimeInMillis() > nowMs) {
                return cand.getTimeInMillis();
            }
            month++;
            if (month > 11) {
                month = 0;
                year++;
            }
        }
        return supplied > nowMs ? supplied : 0L;
    }

    private static Calendar clampedCalendar(int year, int month0, int desiredDay, int hour, int minute) {
        Calendar cand = Calendar.getInstance();
        cand.clear();
        cand.set(Calendar.YEAR, year);
        cand.set(Calendar.MONTH, month0);
        cand.set(Calendar.DAY_OF_MONTH, 1);
        int maxDay = cand.getActualMaximum(Calendar.DAY_OF_MONTH);
        cand.set(Calendar.DAY_OF_MONTH, Math.max(1, Math.min(desiredDay, maxDay)));
        cand.set(Calendar.HOUR_OF_DAY, hour);
        cand.set(Calendar.MINUTE, minute);
        return cand;
    }

    private static int[] parseIsoDate(String iso) {
        if (iso == null || iso.length() != 10) return null;
        try {
            int y = Integer.parseInt(iso.substring(0, 4));
            int m = Integer.parseInt(iso.substring(5, 7));
            int d = Integer.parseInt(iso.substring(8, 10));
            if (m < 1 || m > 12 || d < 1 || d > 31) return null;
            return new int[] { y, m, d };
        } catch (Exception ignored) {
            return null;
        }
    }
}
