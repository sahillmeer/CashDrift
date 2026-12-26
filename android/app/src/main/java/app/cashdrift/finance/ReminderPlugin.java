package app.cashdrift.finance;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;

/**
 * Capacitor plugin for local CashDrift reminders.
 * - Requests POST_NOTIFICATIONS ONLY when the user taps "Enable system reminders".
 * - Schedules battery-conscious inexact alarms via AlarmManager.
 * - Never reads other apps' notifications, SMS, or messages.
 */
@CapacitorPlugin(
    name = "CashDriftReminders",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class ReminderPlugin extends Plugin {
    private static volatile ReminderPlugin instance;
    private static volatile String pendingTapRoute = null;
    private static volatile String pendingTapTargetId = null;

    @Override
    public void load() {
        instance = this;
        ReminderReceiver.ensureChannel(getContext());
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
        super.handleOnDestroy();
    }

    public static void handleLaunchIntentStatic(Context context, Intent intent) {
        if (intent == null) return;
        String route = intent.getStringExtra(ReminderReceiver.EXTRA_ROUTE);
        if (route == null || route.isEmpty()) return;
        String targetId = intent.getStringExtra(ReminderReceiver.EXTRA_TARGET_ID);
        if (targetId == null) targetId = "";

        intent.removeExtra(ReminderReceiver.EXTRA_ROUTE);
        intent.removeExtra(ReminderReceiver.EXTRA_TARGET_ID);

        ReminderPlugin live = instance;
        if (live != null) {
            JSObject payload = new JSObject();
            payload.put("route", route);
            payload.put("targetId", targetId);
            live.notifyListeners("reminderTapped", payload);
        } else {
            pendingTapRoute = route;
            pendingTapTargetId = targetId;
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean(ReminderReceiver.KEY_ENABLED, false);
        int count = 0;
        try {
            count = new JSONArray(prefs.getString(ReminderReceiver.KEY_LIST, "[]")).length();
        } catch (Exception ignored) {
        }

        JSObject out = new JSObject();
        out.put("supported", true);
        out.put("permission", resolvePermissionString());
        out.put("enabled", enabled);
        out.put("scheduledCount", enabled ? count : 0);
        call.resolve(out);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || ReminderReceiver.hasPostNotificationPermission(getContext())) {
            JSObject out = new JSObject();
            out.put("permission", "granted");
            call.resolve(out);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsPermCallback");
    }

    @PermissionCallback
    private void notificationsPermCallback(PluginCall call) {
        JSObject out = new JSObject();
        out.put("permission", resolvePermissionString());
        call.resolve(out);
    }

    @PluginMethod
    public void syncReminders(PluginCall call) {
        Context ctx = getContext();
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        JSArray arr = call.getArray("reminders", new JSArray());

        // Cancel existing alarms before updating to prevent duplicate scheduling
        ReminderReceiver.cancelAllFromStore(ctx);

        SharedPreferences prefs = ctx.getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putBoolean(ReminderReceiver.KEY_ENABLED, enabled)
            .putString(ReminderReceiver.KEY_LIST, arr.toString())
            .apply();

        int scheduledCount = 0;
        if (enabled && ReminderReceiver.hasPostNotificationPermission(ctx)) {
            scheduledCount = ReminderReceiver.rescheduleAllFromStore(ctx);
        }

        JSObject out = new JSObject();
        out.put("scheduledCount", scheduledCount);
        call.resolve(out);
    }

    @PluginMethod
    public void cancelAll(PluginCall call) {
        Context ctx = getContext();
        ReminderReceiver.cancelAllFromStore(ctx);
        SharedPreferences prefs = ctx.getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putBoolean(ReminderReceiver.KEY_ENABLED, false).putString(ReminderReceiver.KEY_LIST, "[]").apply();
        call.resolve();
    }

    @PluginMethod
    public void consumePendingTap(PluginCall call) {
        JSObject out = new JSObject();
        String route = pendingTapRoute;
        String targetId = pendingTapTargetId;
        pendingTapRoute = null;
        pendingTapTargetId = null;
        if (route != null && !route.isEmpty()) {
            out.put("hasTap", true);
            out.put("route", route);
            out.put("targetId", targetId != null ? targetId : "");
        } else {
            out.put("hasTap", false);
        }
        call.resolve(out);
    }

    private String resolvePermissionString() {
        if (Build.VERSION.SDK_INT < 33 || ReminderReceiver.hasPostNotificationPermission(getContext())) {
            return "granted";
        }
        PermissionState state = getPermissionState("notifications");
        if (state == PermissionState.GRANTED) return "granted";
        if (state == PermissionState.DENIED) return "denied";
        return "prompt";
    }
}
