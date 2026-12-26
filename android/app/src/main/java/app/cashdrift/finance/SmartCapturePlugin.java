package app.cashdrift.finance;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/**
 * CashDrift — Offline Smart Capture Native Plugin
 *
 * Privacy & security guarantees:
 * - Zero broad storage permissions (uses Android System Photo Picker & ACTION_SEND URI grant).
 * - Uses bundled on-device ML Kit Latin OCR (no network, no remote model download).
 * - Rejects unsupported MIME types and oversized images (> 15 MB).
 * - Copies shared/picked image strictly to app cacheDir during OCR and deletes it immediately.
 * - Never auto-commits financial transactions.
 */
@CapacitorPlugin(name = "SmartCapture")
public class SmartCapturePlugin extends Plugin {

    private static final long MAX_IMAGE_BYTES = 15L * 1024L * 1024L;
    private static final int MAX_OCR_DIM = 1800;
    private static final int MAX_PREVIEW_DIM = 720;
    private static final String TEMP_FILE_NAME = "cashdrift_smart_capture_tmp.jpg";

    private static final Set<String> ALLOWED_MIME = new HashSet<>(Arrays.asList(
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp"
    ));

    private static JSObject pendingSharedResult = null;
    private static SmartCapturePlugin activeInstance = null;

    @Override
    public void load() {
        activeInstance = this;
        deleteTempFile();
        // Check if MainActivity captured a cold-start share intent before WebView loaded
        Activity activity = getActivity();
        if (activity != null) {
            handleIncomingIntentStatic(activity, activity.getIntent());
        }
    }

    @Override
    protected void handleOnDestroy() {
        deleteTempFile();
        if (activeInstance == this) {
            activeInstance = null;
        }
    }

    /** Called by MainActivity on cold launch and onNewIntent() */
    public static void handleIncomingIntentStatic(Activity activity, Intent intent) {
        if (intent == null || activity == null) return;
        String action = intent.getAction();
        String type = intent.getType();
        if (!Intent.ACTION_SEND.equals(action) || type == null || !type.startsWith("image/")) {
            return;
        }

        Uri uri;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            uri = intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
        } else {
            @SuppressWarnings("deprecation")
            Uri legacy = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            uri = legacy;
        }

        // Prevent re-processing the same intent on orientation change or relaunch
        intent.setAction(Intent.ACTION_MAIN);
        intent.removeExtra(Intent.EXTRA_STREAM);

        if (uri == null) return;

        processUriAsync(activity, uri, result -> {
            if (activeInstance != null) {
                pendingSharedResult = result;
                activeInstance.notifyListeners("sharedImageReceived", result);
            } else {
                pendingSharedResult = result;
            }
        });
    }

    @PluginMethod
    public void getPendingSharedImage(PluginCall call) {
        if (pendingSharedResult != null) {
            JSObject out = pendingSharedResult;
            pendingSharedResult = null;
            call.resolve(out);
            return;
        }
        JSObject empty = new JSObject();
        empty.put("status", "cancelled");
        call.resolve(empty);
    }

    @PluginMethod
    public void clearTempImage(PluginCall call) {
        pendingSharedResult = null;
        deleteTempFile();
        call.resolve();
    }

    @PluginMethod
    public void pickAndScanImage(PluginCall call) {
        Intent pickIntent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            // Zero-permission Android 13+ System Photo Picker
            pickIntent = new Intent(MediaStore.ACTION_PICK_IMAGES);
            pickIntent.setType("image/*");
        } else {
            // Zero-permission document picker fallback on API 24–32
            pickIntent = new Intent(Intent.ACTION_GET_CONTENT);
            pickIntent.addCategory(Intent.CATEGORY_OPENABLE);
            pickIntent.setType("image/*");
        }
        startActivityForResult(call, pickIntent, "onImagePicked");
    }

    @ActivityCallback
    private void onImagePicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject cancelled = new JSObject();
            cancelled.put("status", "cancelled");
            call.resolve(cancelled);
            return;
        }
        Uri uri = result.getData().getData();
        processUriAsync(getActivity(), uri, call::resolve);
    }

    private interface ResultCallback {
        void onComplete(JSObject res);
    }

    private static void processUriAsync(Activity activity, Uri uri, ResultCallback callback) {
        new Thread(() -> {
            File tempFile = new File(activity.getCacheDir(), TEMP_FILE_NAME);
            try {
                ContentResolver cr = activity.getContentResolver();
                String mime = cr.getType(uri);
                if (mime == null || !ALLOWED_MIME.contains(mime.toLowerCase())) {
                    callback.onComplete(errorObj("unsupported", mime, "Unsupported image format. Choose a PNG, JPEG, or WebP screenshot."));
                    return;
                }

                // Stream URI into temporary cache file while enforcing size limit
                long total = 0;
                try (InputStream in = cr.openInputStream(uri);
                     FileOutputStream out = new FileOutputStream(tempFile)) {
                    if (in == null) {
                        callback.onComplete(errorObj("error", mime, "Unable to read the selected image."));
                        return;
                    }
                    byte[] buf = new byte[16 * 1024];
                    int read;
                    while ((read = in.read(buf)) != -1) {
                        total += read;
                        if (total > MAX_IMAGE_BYTES) {
                            callback.onComplete(errorObj("too-large", mime, "Screenshot is larger than 15 MB. Please choose a smaller image."));
                            return;
                        }
                        out.write(buf, 0, read);
                    }
                }

                Bitmap ocrBitmap = decodeScaledBitmap(tempFile, MAX_OCR_DIM);
                if (ocrBitmap == null) {
                    callback.onComplete(errorObj("unsupported", mime, "Could not decode image data."));
                    return;
                }

                String previewDataUrl = buildPreviewDataUrl(ocrBitmap);
                String captureId = "cap_" + UUID.randomUUID().toString();

                InputImage image = InputImage.fromBitmap(ocrBitmap, 0);
                TextRecognizer recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
                recognizer.process(image)
                    .addOnSuccessListener(visionText -> {
                        JSObject ok = new JSObject();
                        ok.put("status", "ok");
                        ok.put("captureId", captureId);
                        ok.put("mimeType", mime);
                        ok.put("previewDataUrl", previewDataUrl);
                        ok.put("text", visionText.getText());
                        ocrBitmap.recycle();
                        recognizer.close();
                        safeDelete(tempFile);
                        callback.onComplete(ok);
                    })
                    .addOnFailureListener(err -> {
                        ocrBitmap.recycle();
                        recognizer.close();
                        safeDelete(tempFile);
                        callback.onComplete(errorObj("error", mime, "On-device text recognition failed. You can enter the details manually."));
                    });
            } catch (Exception ex) {
                safeDelete(tempFile);
                callback.onComplete(errorObj("error", null, "Could not process the selected screenshot."));
            }
        }).start();
    }

    private static Bitmap decodeScaledBitmap(File file, int maxDim) {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(file.getAbsolutePath(), bounds);
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;

        int sample = 1;
        while (bounds.outWidth / sample > maxDim || bounds.outHeight / sample > maxDim) {
            sample *= 2;
        }
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inSampleSize = sample;
        return BitmapFactory.decodeFile(file.getAbsolutePath(), opts);
    }

    private static String buildPreviewDataUrl(Bitmap src) {
        int w = src.getWidth();
        int h = src.getHeight();
        Bitmap thumb = src;
        boolean recycleThumb = false;
        if (w > MAX_PREVIEW_DIM || h > MAX_PREVIEW_DIM) {
            float scale = Math.min((float) MAX_PREVIEW_DIM / w, (float) MAX_PREVIEW_DIM / h);
            thumb = Bitmap.createScaledBitmap(src, Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)), true);
            recycleThumb = thumb != src;
        }
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        thumb.compress(Bitmap.CompressFormat.JPEG, 72, baos);
        if (recycleThumb) thumb.recycle();
        String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
        return "data:image/jpeg;base64," + b64;
    }

    private static JSObject errorObj(String status, String mime, String msg) {
        JSObject obj = new JSObject();
        obj.put("status", status);
        if (mime != null) obj.put("mimeType", mime);
        obj.put("errorMessage", msg);
        return obj;
    }

    private void deleteTempFile() {
        if (getActivity() != null) {
            safeDelete(new File(getActivity().getCacheDir(), TEMP_FILE_NAME));
        }
    }

    private static void safeDelete(File file) {
        try {
            if (file != null && file.exists()) {
                //noinspection ResultOfMethodCallIgnored
                file.delete();
            }
        } catch (Exception ignored) {
        }
    }
}
