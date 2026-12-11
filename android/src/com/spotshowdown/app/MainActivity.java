package com.spotshowdown.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.RelativeLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import java.io.OutputStream;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;

@SuppressWarnings("all")
public class MainActivity extends Activity {

    private static final String TAG = "SpotShowdown";
    private static final String PREFS_NAME = "spotshowdown";
    private static final String PREFS_KEY = "data";

    private WebView web;
    private View adViewInstance;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingBackupJson;
    private long lastRendererRestart = 0;
    private boolean pageRetried = false;

    private static final int FILE_CHOOSER_REQUEST = 4102;
    private static final int SAVE_BACKUP_REQUEST = 4103;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(8, 12, 28));
        getWindow().setNavigationBarColor(Color.rgb(8, 12, 28));

        RelativeLayout rootLayout = new RelativeLayout(this);
        rootLayout.setBackgroundColor(Color.rgb(8, 12, 28));

        web = createWebView();
        adViewInstance = createAdBanner();

        RelativeLayout.LayoutParams webParams = new RelativeLayout.LayoutParams(
                RelativeLayout.LayoutParams.MATCH_PARENT, RelativeLayout.LayoutParams.MATCH_PARENT);

        if (adViewInstance != null) {
            int adBarId = View.generateViewId();
            adViewInstance.setId(adBarId);
            int adHeightPx = (int) (50 * getResources().getDisplayMetrics().density);
            RelativeLayout.LayoutParams adParams = new RelativeLayout.LayoutParams(
                    RelativeLayout.LayoutParams.MATCH_PARENT, adHeightPx);
            adParams.addRule(RelativeLayout.ALIGN_PARENT_BOTTOM);
            adParams.addRule(RelativeLayout.CENTER_HORIZONTAL);
            rootLayout.addView(adViewInstance, adParams);

            webParams.addRule(RelativeLayout.ABOVE, adBarId);
            webParams.addRule(RelativeLayout.ALIGN_PARENT_TOP);
        } else {
            webParams.addRule(RelativeLayout.ALIGN_PARENT_TOP);
            webParams.addRule(RelativeLayout.ALIGN_PARENT_BOTTOM);
        }

        rootLayout.addView(web, webParams);
        setContentView(rootLayout);
        hideSystemUi();
        requestAdsWithConsent();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    this::handleBackPress
            );
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private View createAdBanner() {
        // First try loading Google Mobile Ads SDK dynamically if available
        try {
            Class<?> adViewClass = Class.forName("com.google.android.gms.ads.AdView");
            Object adView = adViewClass.getConstructor(Context.class).newInstance(this);

            Class<?> adSizeClass = Class.forName("com.google.android.gms.ads.AdSize");
            Object bannerSize = adSizeClass.getField("BANNER").get(null);
            adViewClass.getMethod("setAdSize", adSizeClass).invoke(adView, bannerSize);

            // User's Real Google AdMob Banner Ad Unit ID
            adViewClass.getMethod("setAdUnitId", String.class).invoke(adView, "ca-app-pub-7760735354454539/4200295882");

            return (View) adView;
        } catch (Exception e) {
            // No banner beats a non-AdMob creative: AdSense is not permitted inside apps.
            Log.i(TAG, "Google Mobile Ads SDK unavailable; continuing without a banner", e);
            return null;
        }
    }

    // Google's UMP asks EEA/UK/Swiss users for consent before any ad request. The SDK is
    // reflected so build-apk.sh (no Gradle dependencies) still compiles; a missing jar just
    // means ads load without a form, exactly as before.
    private void requestAdsWithConsent() {
        if (adViewInstance == null) return;
        try {
            ClassLoader loader = getClassLoader();
            Class<?> userMessaging = Class.forName("com.google.android.ump.UserMessagingPlatform");
            Class<?> infoClass = Class.forName("com.google.android.ump.ConsentInformation");
            Class<?> builderClass = Class.forName("com.google.android.ump.ConsentRequestParameters$Builder");
            Object params = builderClass.getMethod("build").invoke(builderClass.getConstructor().newInstance());
            Object consentInfo = userMessaging.getMethod("getConsentInformation", Context.class).invoke(null, this);
            Class<?> successClass = Class.forName("com.google.android.ump.ConsentInformation$OnConsentInfoUpdateSuccessListener");
            Class<?> failureClass = Class.forName("com.google.android.ump.ConsentInformation$OnConsentInfoUpdateFailureListener");
            Object onSuccess = Proxy.newProxyInstance(loader, new Class<?>[]{successClass},
                    (proxy, method, args) -> { showConsentForm(userMessaging); return null; });
            Object onFailure = Proxy.newProxyInstance(loader, new Class<?>[]{failureClass},
                    (proxy, method, args) -> { loadBannerAd(); return null; });
            infoClass.getMethod("requestConsentInfoUpdate", Activity.class, params.getClass(), successClass, failureClass)
                    .invoke(consentInfo, this, params, onSuccess, onFailure);
        } catch (Throwable t) {
            Log.i(TAG, "Consent platform unavailable; loading ads directly", t);
            loadBannerAd();
        }
    }

    private void showConsentForm(Class<?> userMessaging) {
        try {
            Class<?> listenerClass = Class.forName("com.google.android.ump.ConsentForm$OnConsentFormDismissedListener");
            Object onDismissed = Proxy.newProxyInstance(getClassLoader(), new Class<?>[]{listenerClass},
                    (proxy, method, args) -> { loadBannerAd(); return null; });
            userMessaging.getMethod("loadAndShowConsentFormIfRequired", Activity.class, listenerClass)
                    .invoke(null, this, onDismissed);
        } catch (Throwable t) {
            Log.i(TAG, "Consent form unavailable; loading ads directly", t);
            loadBannerAd();
        }
    }

    private void loadBannerAd() {
        if (adViewInstance == null) return;
        try {
            // Initialize only after consent so no ad signals leave the device before it.
            Class<?> mobileAdsClass = Class.forName("com.google.android.gms.ads.MobileAds");
            mobileAdsClass.getMethod("initialize", Context.class).invoke(null, this);
            Class<?> adRequestClass = Class.forName("com.google.android.gms.ads.AdRequest");
            Class<?> builderClass = Class.forName("com.google.android.gms.ads.AdRequest$Builder");
            Object request = builderClass.getMethod("build").invoke(builderClass.getConstructor().newInstance());
            adViewInstance.getClass().getMethod("loadAd", adRequestClass).invoke(adViewInstance, request);
        } catch (Exception e) {
            Log.i(TAG, "Could not load banner ad", e);
        }
    }

    private void callAdViewMethod(String methodName) {
        if (adViewInstance != null) {
            try {
                adViewInstance.getClass().getMethod(methodName).invoke(adViewInstance);
            } catch (Exception ignored) {
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView createWebView() {
        WebView view = new WebView(this);
        view.setBackgroundColor(Color.rgb(8, 12, 28));
        view.setLongClickable(false);
        view.setHapticFeedbackEnabled(false);
        view.setOnLongClickListener(ignored -> true);

        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true); // Required for the user-selected JSON backup URI.
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setBlockNetworkLoads(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setSafeBrowsingEnabled(false);

        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                // Network access is used only by the explicit online room feature; never navigate away from bundled assets.
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                pageRetried = false;
                Log.i(TAG, "game page loaded");
            }

            @Override
            public void onReceivedError(final WebView v, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    Log.e(TAG, "main frame load error");
                    if (!pageRetried) {
                        pageRetried = true;
                        v.postDelayed(() -> {
                            if (web == v) v.reload();
                        }, 500);
                    } else {
                        Toast.makeText(MainActivity.this, "Could not load game assets", Toast.LENGTH_LONG).show();
                    }
                }
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                Log.e(TAG, "render process gone, didCrash=" + (detail != null && detail.didCrash()));
                if (web != null) {
                    web.removeJavascriptInterface("Android");
                    web.destroy();
                    web = null;
                }
                long now = SystemClock.elapsedRealtime();
                if (now - lastRendererRestart < 10000) {
                    Toast.makeText(MainActivity.this, "Game display failed to restart", Toast.LENGTH_LONG).show();
                    finish();
                    return true;
                }
                lastRendererRestart = now;
                web = createWebView();
                setContentView(web);
                hideSystemUi();
                Toast.makeText(MainActivity.this, "Restarting game...", Toast.LENGTH_SHORT).show();
                return true;
            }
        });

        view.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*");
                pick.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
                        "application/json", "text/plain", "application/octet-stream"
                });
                try {
                    startActivityForResult(pick, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage msg) {
                Log.d(TAG, msg.message() + " @" + msg.lineNumber());
                return true;
            }
        });

        view.addJavascriptInterface(new Bridge(), "Android");
        view.loadUrl("file:///android_asset/www/index.html");
        return view;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        switch (requestCode) {
            case SAVE_BACKUP_REQUEST: {
                String json = pendingBackupJson;
                pendingBackupJson = null;
                if (resultCode == RESULT_OK && data != null && data.getData() != null && json != null) {
                    try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                        if (out != null) {
                            out.write(json.getBytes(StandardCharsets.UTF_8));
                            out.flush();
                            Toast.makeText(this, "Backup saved", Toast.LENGTH_SHORT).show();
                        }
                    } catch (Exception e) {
                        Log.w(TAG, "saveBackup failed", e);
                        Toast.makeText(this, "Could not save backup file", Toast.LENGTH_SHORT).show();
                    }
                }
                return;
            }
            case FILE_CHOOSER_REQUEST: {
                if (filePathCallback != null) {
                    Uri[] results = resultCode == RESULT_OK && data != null && data.getData() != null
                            ? new Uri[] { data.getData() } : null;
                    filePathCallback.onReceiveValue(results);
                    filePathCallback = null;
                }
                return;
            }
            default:
                super.onActivityResult(requestCode, resultCode, data);
        }
    }

    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            View decor = getWindow().getDecorView();
            decor.setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    private void handleBackPress() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript(
                "(window.SS && SS.androidBack) ? String(SS.androidBack()) : 'false'",
                value -> {
                    boolean handled = value != null && value.contains("true");
                    if (!handled) finish();
                });
    }

    @Override
    public void onBackPressed() {
        handleBackPress();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        callAdViewMethod("pause");
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        callAdViewMethod("resume");
        hideSystemUi();
    }

    @Override
    protected void onDestroy() {
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(null);
            filePathCallback = null;
        }
        if (web != null) {
            web.removeJavascriptInterface("Android");
            web.destroy();
            web = null;
        }
        callAdViewMethod("destroy");
        adViewInstance = null;
        super.onDestroy();
    }

    private void shareBackupFallback(final String json) {
        runOnUiThread(() -> {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("application/json");
            send.putExtra(Intent.EXTRA_SUBJECT, "Spot Showdown backup");
            send.putExtra(Intent.EXTRA_TEXT, json);
            startActivity(Intent.createChooser(send, "Save or share backup"));
        });
    }

    private class Bridge {
        @JavascriptInterface
        public String loadPrefs() {
            SharedPreferences p = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            return p.getString(PREFS_KEY, "");
        }

        @JavascriptInterface
        public void savePrefs(String json) {
            if (json == null) return;
            SharedPreferences p = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            p.edit().putString(PREFS_KEY, json).apply();
        }

        @JavascriptInterface
        public void saveBackup(String json) {
            if (json == null || json.length() > 100000) return;
            final String value = json;
            runOnUiThread(() -> {
                pendingBackupJson = value;
                Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                create.addCategory(Intent.CATEGORY_OPENABLE);
                create.setType("application/json");
                create.putExtra(Intent.EXTRA_TITLE, "spot-showdown-backup.json");
                try {
                    startActivityForResult(create, SAVE_BACKUP_REQUEST);
                } catch (Exception e) {
                    pendingBackupJson = null;
                    shareBackupFallback(value);
                }
            });
        }

        @JavascriptInterface
        public void shareBackup(String json) {
            if (json == null || json.length() > 100000) return;
            shareBackupFallback(json);
        }

        @JavascriptInterface
        public void setKeepScreenOn(final boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void copyText(String text) {
            if (text == null) return;
            final String value = text.length() > 200 ? text.substring(0, 200) : text;
            runOnUiThread(() -> {
                try {
                    ClipboardManager clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (clipboard != null) {
                        clipboard.setPrimaryClip(ClipData.newPlainText("Spot Showdown", value));
                    }
                } catch (Exception e) {
                    Log.w(TAG, "copy failed", e);
                }
            });
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                Vibrator v;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    VibratorManager vibratorManager = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                    v = vibratorManager != null ? vibratorManager.getDefaultVibrator() : null;
                } else {
                    v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                }
                if (v == null || !v.hasVibrator()) return;
                int len = Math.max(1, Math.min(ms, 80));
                v.vibrate(VibrationEffect.createOneShot(len, VibrationEffect.DEFAULT_AMPLITUDE));
            } catch (Exception e) {
                Log.w(TAG, "vibrate failed", e);
            }
        }

        @JavascriptInterface
        public void setAdVisible(final boolean visible) {
            runOnUiThread(() -> {
                if (adViewInstance != null) {
                    adViewInstance.setVisibility(visible ? View.VISIBLE : View.GONE);
                }
            });
        }

        @JavascriptInterface
        public void exit() {
            runOnUiThread(MainActivity.this::finish);
        }
    }
}
