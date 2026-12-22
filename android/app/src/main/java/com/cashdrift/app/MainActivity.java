package com.cashdrift.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void load() {
        // SAF save-document picker for backup export (no storage permissions).
        registerPlugin(BackupSaverPlugin.class);
        super.load();
    }
}
