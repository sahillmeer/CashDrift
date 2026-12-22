package com.cashdrift.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.PluginMethod

/**
 * Opens Android's Storage Access Framework save-document picker
 * (ACTION_CREATE_DOCUMENT) and writes the backup JSON to the document
 * the user explicitly picks. No storage permission is required at any
 * API level (24–36): the user grants access to the chosen document only.
 */
@CapacitorPlugin(name = "BackupSaver")
class BackupSaverPlugin : Plugin() {

    private var pendingJson: String? = null
    private var saveInProgress = false

    @PluginMethod
    fun saveBackup(call: PluginCall) {
        if (saveInProgress) {
            call.reject("A save is already in progress")
            return
        }
        val json = call.getString("json") ?: run {
            call.reject("Missing backup JSON")
            return
        }
        val filename = call.getString("filename") ?: "cashdrift-backup-v2.json"
        val mimeType = call.getString("mimeType") ?: "application/json"

        pendingJson = json
        saveInProgress = true
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mimeType
            putExtra(Intent.EXTRA_TITLE, filename)
        }
        try {
            startActivityForResult(call, intent, "saveResult")
        } catch (e: Exception) {
            saveInProgress = false
            pendingJson = null
            call.reject("Could not open the save dialog: ${e.message}")
        }
    }

    @ActivityCallback
    fun saveResult(call: PluginCall, result: ActivityResult) {
        saveInProgress = false
        val json = pendingJson
        pendingJson = null

        val uri: Uri? = if (result.resultCode == Activity.RESULT_OK) result.data?.data else null
        if (uri == null) {
            call.resolve(JSObject()
                .put("saved", false)
                .put("cancelled", true))
            return
        }
        if (json == null) {
            call.reject("Backup content was lost — please export again")
            return
        }

        try {
            val output = context.contentResolver.openOutputStream(uri, "wt") ?: run {
                call.reject("Could not open the selected file for writing")
                return
            }
            output.use { stream ->
                val bytes = json.toByteArray(Charsets.UTF_8)
                var offset = 0
                while (offset < bytes.size) {
                    val chunk = minOf(8192, bytes.size - offset)
                    stream.write(bytes, offset, chunk)
                    offset += chunk
                }
                stream.flush()
            }
        } catch (e: Exception) {
            // Best-effort removal of the partial document the picker created.
            // Cleanup failure must never mask the original write error.
            try {
                DocumentsContract.deleteDocument(context.contentResolver, uri)
            } catch (_: Exception) {
            }
            call.reject("Failed to write backup: ${e.message}")
            return
        }

        // Display-name lookup is cosmetic: its failure must not turn a
        // successful, fully-written save into a reported failure.
        var displayName: String? = null
        try {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) displayName = cursor.getString(idx)
                }
            }
        } catch (_: Exception) {
            displayName = null
        }

        // Resolved only after the stream above has been written and closed.
        call.resolve(JSObject()
            .put("saved", true)
            .put("cancelled", false)
            .put("uri", uri.toString())
            .put("name", displayName ?: "cashdrift-backup-v2.json"))
    }
}
