package app.cashdrift.finance;

import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Install AndroidX SplashScreen before super.onCreate so cold starts
        // never flash a blank white window or default ActionBar.
        SplashScreen.installSplashScreen(this);
        // Register local offline Smart Capture OCR & local Reminders plugins.
        registerPlugin(SmartCapturePlugin.class);
        registerPlugin(ReminderPlugin.class);
        super.onCreate(savedInstanceState);
        applyStartupBackground();
        SmartCapturePlugin.handleIncomingIntentStatic(this, getIntent());
        ReminderPlugin.handleLaunchIntentStatic(this, getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        SmartCapturePlugin.handleIncomingIntentStatic(this, intent);
        ReminderPlugin.handleLaunchIntentStatic(this, intent);
    }

    private void applyStartupBackground() {
        int bgColor = resolveThemeBackground();
        getWindow().getDecorView().setBackgroundColor(bgColor);
        if (getBridge() != null) {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.setBackgroundColor(bgColor);
            }
        }
    }

    private int resolveThemeBackground() {
        int color = ContextCompat.getColor(this, R.color.cd_splash_bg);
        if (color != 0) {
            return color;
        }
        int nightFlags = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return nightFlags == Configuration.UI_MODE_NIGHT_YES
            ? Color.parseColor("#0D0C14")
            : Color.parseColor("#F5F3FA");
    }
}
