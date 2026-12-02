package it.labirintodigitale.rsspaper;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * RSS Paper: the news card of Home Assistant, full screen.
 *
 * The app logs in to Home Assistant with address, user and password (kept in the
 * app's private storage) and shows the same rss-news-card that is on the dashboard,
 * with the same settings. The page that hosts the card (assets/web/app.html) is
 * served by this activity under Home Assistant's own address, in the path
 * /&lt;dashboard&gt;/__rsspaper/, so its calls to Home Assistant and to the news
 * server work exactly as they do in the Home Assistant frontend.
 */
public class MainActivity extends Activity {

    private static final String PREFS = "rsspaper";
    private static final String MARK = "/__rsspaper/";
    private static final String SETUP_URL = "file:///android_asset/web/setup.html";

    private WebView web;
    private SharedPreferences prefs;
    private volatile String currentUrl = "";
    private volatile String lastError = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);

        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(17, 17, 17));
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " RSSPaperApp/" + appVersion());

        web.addJavascriptInterface(new Bridge(), "RSSPaperApp");
        // Same name and method the card already uses in the Home Assistant Android app.
        web.addJavascriptInterface(new ExternalApp(), "externalApp");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient());

        applyKeepScreenOn();
        hideSystemBars();
        start();
    }

    private void start() {
        String base = prefs.getString("url", "");
        String user = prefs.getString("user", "");
        String pwd = prefs.getString("pwd", "");
        if (base.isEmpty() || user.isEmpty() || pwd.isEmpty()) {
            loadSetup();
        } else {
            loadApp();
        }
    }

    private void loadSetup() {
        web.loadUrl(SETUP_URL);
    }

    private void loadApp() {
        String base = prefs.getString("url", "");
        String seg = prefs.getString("dashboard", "lovelace");
        if (!seg.matches("[A-Za-z0-9_.-]+")) seg = "lovelace";
        web.loadUrl(base + "/" + seg + MARK + "app.html");
    }

    // ── Full screen ───────────────────────────────────────────────────────────

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void applyKeepScreenOn() {
        if (prefs.getBoolean("keep_screen_on", true)) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        hideSystemBars();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        // The page closes the summary, the settings or the menu if one is open.
        web.evaluateJavascript("(window.rssPaperBack && window.rssPaperBack()) ? '1' : '0'",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String v) {
                        if (!"\"1\"".equals(v)) finish();
                    }
                });
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private String appVersion() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            return pi.versionName;
        } catch (Exception e) {
            return "?";
        }
    }

    /** "192.168.1.10:8123/lovelace/0" -> "http://192.168.1.10:8123" */
    static String normalizeUrl(String raw) {
        String u = raw == null ? "" : raw.trim();
        if (u.isEmpty()) return "";
        if (!u.matches("(?i)^https?://.*")) u = "http://" + u;
        Uri p = Uri.parse(u);
        if (p.getScheme() == null || p.getAuthority() == null || p.getAuthority().isEmpty()) return "";
        return p.getScheme().toLowerCase() + "://" + p.getAuthority();
    }

    private boolean sameOrigin(Uri u, String base) {
        if (base == null || base.isEmpty() || u == null || u.getScheme() == null) return false;
        Uri b = Uri.parse(base);
        return b.getScheme().equalsIgnoreCase(u.getScheme())
                && b.getAuthority() != null && b.getAuthority().equalsIgnoreCase(u.getAuthority());
    }

    private boolean isAppPage(Uri u) {
        String path = u.getPath();
        return sameOrigin(u, prefs.getString("url", "")) && path != null && path.contains(MARK);
    }

    /** Only our own pages may use the bridge (the password never reaches other sites). */
    private boolean trusted() {
        String cur = currentUrl;
        if (cur.startsWith("file:///android_asset/web/")) return true;
        return isAppPage(Uri.parse(cur));
    }

    private boolean onSetupPage() {
        return currentUrl.startsWith(SETUP_URL);
    }

    private void openExternal(String url) {
        if (url == null || !url.matches("(?i)^https?://.*")) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException ignored) {
        }
    }

    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html");
        MIME.put("js", "application/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("png", "image/png");
        MIME.put("svg", "image/svg+xml");
    }

    // ── WebView client: serve our page under Home Assistant's address ─────────

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!"GET".equalsIgnoreCase(req.getMethod()) || !isAppPage(u)) return null;
            String path = u.getPath();
            String name = path.substring(path.indexOf(MARK) + MARK.length());
            if (!name.matches("[A-Za-z0-9_-]+\\.[a-z]+")) return null;
            String ext = name.substring(name.lastIndexOf('.') + 1);
            String mime = MIME.get(ext);
            if (mime == null) return null;
            try {
                InputStream in = getAssets().open("web/" + name);
                WebResourceResponse r = new WebResourceResponse(mime, "UTF-8", in);
                Map<String, String> h = new HashMap<>();
                h.put("Cache-Control", "no-store");
                r.setResponseHeaders(h);
                return r;
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                        new HashMap<String, String>(), null);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            String url = u.toString();
            if (url.startsWith("file:///android_asset/web/") || isAppPage(u)) return false;
            // Articles, the source pages and everything else open in the browser.
            openExternal(url);
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            currentUrl = url == null ? "" : url;
            super.onPageStarted(view, url, favicon);
        }
    }

    // ── Bridge for the pages ──────────────────────────────────────────────────

    private class Bridge {
        @JavascriptInterface
        public String getCredentials() {
            JSONObject o = new JSONObject();
            if (!trusted()) return o.toString();
            try {
                o.put("url", prefs.getString("url", ""));
                o.put("user", prefs.getString("user", ""));
                o.put("pwd", prefs.getString("pwd", ""));
            } catch (JSONException ignored) {
            }
            return o.toString();
        }

        @JavascriptInterface
        public String getSetup() {
            JSONObject o = new JSONObject();
            if (!trusted()) return o.toString();
            try {
                o.put("url", prefs.getString("url", ""));
                o.put("user", prefs.getString("user", ""));
                o.put("hasPwd", !prefs.getString("pwd", "").isEmpty());
                o.put("err", lastError);
                o.put("version", appVersion());
            } catch (JSONException ignored) {
            }
            return o.toString();
        }

        /** From the setup page. An empty password keeps the saved one. Returns "" or an error. */
        @JavascriptInterface
        public String saveSetup(String url, String user, String pwd) {
            if (!onSetupPage()) return "denied";
            String base = normalizeUrl(url);
            if (base.isEmpty()) return "url";
            String u = user == null ? "" : user.trim();
            if (u.isEmpty()) return "user";
            String p = (pwd == null || pwd.isEmpty()) ? prefs.getString("pwd", "") : pwd;
            if (p.isEmpty()) return "pwd";
            boolean changedServer = !base.equals(prefs.getString("url", ""));
            SharedPreferences.Editor e = prefs.edit().putString("url", base).putString("user", u).putString("pwd", p);
            if (changedServer) e.remove("dashboard");
            e.apply();
            lastError = "";
            runOnUiThread(new Runnable() { public void run() { loadApp(); } });
            return "";
        }

        @JavascriptInterface
        public void loginFailed(String message) {
            if (!trusted()) return;
            lastError = message == null ? "" : message;
            runOnUiThread(new Runnable() { public void run() { loadSetup(); } });
        }

        /** Back to the setup page; the password is forgotten. */
        @JavascriptInterface
        public void logout() {
            if (!trusted()) return;
            prefs.edit().remove("pwd").apply();
            lastError = "";
            runOnUiThread(new Runnable() { public void run() { loadSetup(); } });
        }

        /** Closes the app; address, user and password stay saved. */
        @JavascriptInterface
        public void exitApp() {
            if (!trusted()) return;
            runOnUiThread(new Runnable() { public void run() { finishAndRemoveTask(); } });
        }

        @JavascriptInterface
        public void setDashboard(String seg) {
            if (!trusted() || seg == null || !seg.matches("[A-Za-z0-9_.-]+")) return;
            prefs.edit().putString("dashboard", seg).apply();
        }

        @JavascriptInterface
        public boolean getKeepScreenOn() {
            return prefs.getBoolean("keep_screen_on", true);
        }

        @JavascriptInterface
        public void setKeepScreenOn(boolean on) {
            if (!trusted()) return;
            prefs.edit().putBoolean("keep_screen_on", on).apply();
            runOnUiThread(new Runnable() { public void run() { applyKeepScreenOn(); } });
        }

        @JavascriptInterface
        public String appVersion() {
            return MainActivity.this.appVersion();
        }
    }

    private class ExternalApp {
        @JavascriptInterface
        public void openExternalUrl(String url) {
            openExternal(url);
        }
    }
}
