package app.vercel.unifieddrive;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.content.FileProvider;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity {

    private static class SharedUriEntry {
        final Uri uri;
        final String name;
        final String mimeType;
        final long size;

        SharedUriEntry(Uri uri, String name, String mimeType, long size) {
            this.uri = uri;
            this.name = name;
            this.mimeType = mimeType;
            this.size = size;
        }
    }

    private final List<SharedUriEntry> pendingShares = Collections.synchronizedList(new ArrayList<>());
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile String pendingDeepLink = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            CookieManager cookieManager = CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            cookieManager.setAcceptThirdPartyCookies(webView, true);
            webView.addJavascriptInterface(new UnifiedNativeBridge(), "UnifiedNative");
        }

        handleIncomingIntent(getIntent(), false);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent, true);
    }

    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    private void handleIncomingIntent(Intent intent, boolean dispatchImmediately) {
        if (intent == null) return;
        String action = intent.getAction();

        if (Intent.ACTION_VIEW.equals(action) && intent.getData() != null) {
            String uriStr = intent.getData().toString();
            pendingDeepLink = uriStr;
            if (dispatchImmediately) {
                dispatchJsDeepLink(uriStr);
            }
            return;
        }

        if (Intent.ACTION_SEND.equals(action)) {
            Uri streamUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (streamUri != null) {
                enqueueSharedUri(streamUri);
                if (dispatchImmediately) {
                    dispatchJsPendingShares();
                }
            }
            return;
        }

        if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> uris = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (uris != null && !uris.isEmpty()) {
                for (Uri u : uris) {
                    enqueueSharedUri(u);
                }
                if (dispatchImmediately) {
                    dispatchJsPendingShares();
                }
            }
        }
    }

    private void enqueueSharedUri(Uri uri) {
        if (uri == null) return;
        String mimeType = getContentResolver().getType(uri);
        if (mimeType == null || mimeType.isEmpty()) {
            mimeType = "application/octet-stream";
        }
        String displayName = "shared-item";
        long size = 0;

        try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (nameIdx >= 0 && !cursor.isNull(nameIdx)) {
                    displayName = cursor.getString(nameIdx);
                }
                int sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) {
                    size = cursor.getLong(sizeIdx);
                }
            }
        } catch (Exception ignored) {
        }

        pendingShares.add(new SharedUriEntry(uri, displayName, mimeType, size));
    }

    private void dispatchJsDeepLink(String uriStr) {
        runOnUiThread(() -> {
            if (bridge == null || bridge.getWebView() == null) return;
            String js = "window.__unifiedReceiveDeepLink && window.__unifiedReceiveDeepLink(" + JSONObject.quote(uriStr) + ");";
            bridge.getWebView().evaluateJavascript(js, null);
        });
    }

    private void dispatchJsPendingShares() {
        runOnUiThread(() -> {
            if (bridge == null || bridge.getWebView() == null) return;
            String js = "window.__unifiedPendingSharesReady && window.__unifiedPendingSharesReady();";
            bridge.getWebView().evaluateJavascript(js, null);
        });
    }

    private class UnifiedNativeBridge {

        @JavascriptInterface
        public boolean isAndroidApk() {
            return true;
        }

        @JavascriptInterface
        public String consumeInitialDeepLink() {
            String link = pendingDeepLink;
            pendingDeepLink = null;
            return link == null ? "" : link;
        }

        @JavascriptInterface
        public void openAuthTab(String url) {
            runOnUiThread(() -> {
                try {
                    CustomTabsIntent tabsIntent = new CustomTabsIntent.Builder()
                            .setShowTitle(true)
                            .build();
                    tabsIntent.launchUrl(MainActivity.this, Uri.parse(url));
                } catch (Exception e) {
                    Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(fallback);
                }
            });
        }

        @JavascriptInterface
        public void shareText(String title, String text, String url) {
            runOnUiThread(() -> {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_SUBJECT, title);
                send.putExtra(Intent.EXTRA_TEXT, text + "\n" + url);
                startActivity(Intent.createChooser(send, "Share Unified Drive Link"));
            });
        }

        @JavascriptInterface
        public void openExternalUrl(String url, String fileName, String mimeType) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, "Preparing " + fileName + "...", Toast.LENGTH_SHORT).show());
            executor.execute(() -> {
                HttpURLConnection conn = null;
                try {
                    File cacheDir = new File(getCacheDir(), "open_cache");
                    if (!cacheDir.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        cacheDir.mkdirs();
                    }
                    String safeName = (fileName == null || fileName.isEmpty() ? "document" : fileName)
                            .replaceAll("[^a-zA-Z0-9._-]", "_");
                    File outFile = new File(cacheDir, System.currentTimeMillis() + "_" + safeName);

                    conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(60000);
                    conn.connect();

                    try (InputStream in = conn.getInputStream();
                         FileOutputStream out = new FileOutputStream(outFile)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            out.write(buf, 0, n);
                        }
                    }

                    Uri contentUri = FileProvider.getUriForFile(
                            MainActivity.this,
                            getPackageName() + ".fileprovider",
                            outFile
                    );
                    String resolvedMime = (mimeType == null || mimeType.isEmpty()) ? "*/*" : mimeType;

                    runOnUiThread(() -> {
                        Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                        viewIntent.setDataAndType(contentUri, resolvedMime);
                        viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(viewIntent, "Open with"));
                    });
                } catch (Exception e) {
                    runOnUiThread(() -> {
                        Intent browserFallback = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        startActivity(browserFallback);
                    });
                } finally {
                    if (conn != null) conn.disconnect();
                }
            });
        }

        @JavascriptInterface
        public int getPendingSharesCount() {
            return pendingShares.size();
        }

        @JavascriptInterface
        public String getPendingShareMeta(int index) {
            if (index < 0 || index >= pendingShares.size()) return "{}";
            SharedUriEntry entry = pendingShares.get(index);
            try {
                JSONObject obj = new JSONObject();
                obj.put("name", entry.name);
                obj.put("mimeType", entry.mimeType);
                obj.put("size", entry.size);
                return obj.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public String readPendingShareChunk(int index, int offset, int length) {
            if (index < 0 || index >= pendingShares.size() || offset < 0 || length <= 0) {
                return "";
            }
            SharedUriEntry entry = pendingShares.get(index);
            try (InputStream in = getContentResolver().openInputStream(entry.uri)) {
                if (in == null) return "";
                long remainingToSkip = offset;
                while (remainingToSkip > 0) {
                    long skipped = in.skip(remainingToSkip);
                    if (skipped <= 0) {
                        if (in.read() == -1) return "";
                        skipped = 1;
                    }
                    remainingToSkip -= skipped;
                }
                int maxRead = Math.min(length, 1024 * 1024);
                byte[] buffer = new byte[8192];
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                int totalRead = 0;
                while (totalRead < maxRead) {
                    int toRead = Math.min(buffer.length, maxRead - totalRead);
                    int n = in.read(buffer, 0, toRead);
                    if (n == -1) break;
                    baos.write(buffer, 0, n);
                    totalRead += n;
                }
                if (totalRead == 0) return "";
                return Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void clearPendingShares() {
            pendingShares.clear();
        }
    }
}
