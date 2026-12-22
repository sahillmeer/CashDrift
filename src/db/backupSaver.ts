import { registerPlugin } from "@capacitor/core";
import { BACKUP_FILENAME } from "./backup";

/**
 * JS bridge to the native BackupSaver plugin (Android SAF save picker).
 * On web there is no native implementation; the stub rejects with a clear
 * message instead of Capacitor's generic "not implemented" error.
 */
export interface BackupSaverResult {
  saved: boolean;
  cancelled: boolean;
  uri?: string;
  name?: string;
}

interface BackupSaverPlugin {
  saveBackup(options: {
    json: string;
    filename: string;
    mimeType: string;
  }): Promise<BackupSaverResult>;
}

const BackupSaver = registerPlugin<BackupSaverPlugin>("BackupSaver", {
  web: () =>
    ({
      async saveBackup() {
        throw new Error("The Android save dialog is only available in the CashDrift app");
      },
    }) as BackupSaverPlugin,
});

/** Opens the system save-document picker and writes the backup JSON there. */
export async function saveBackupViaSaf(
  json: string,
  filename: string = BACKUP_FILENAME,
): Promise<BackupSaverResult> {
  return BackupSaver.saveBackup({ json, filename, mimeType: "application/json" });
}
