package zl.runnav.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Surface;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

/** 畫面外殼：WebView 載入 assets/index.html（先出現賽事清單），透過 Android 橋接取得服務狀態。 */
public class MainActivity extends Activity {
    private WebView web;
    private SharedPreferences sp, customSp;
    private static final int REQ_LOC = 1, REQ_NOTIF = 2;
    private boolean pendingStart = false;
    private String pendingRace = "";
    private SensorManager sm;
    private Sensor rotSensor;
    private final float[] rotMat = new float[9], remapMat = new float[9], orient = new float[3];
    private float compassDeg = -1f, lastSentCompass = -1f;
    private long lastCompassMs = 0L;
    private boolean resumed = false;
    private volatile boolean compassActive = false;
    private float magDeclinationDeg = 0f;
    private boolean declComputed = false;
    private android.speech.tts.TextToSpeech testTts;
    private volatile boolean testTtsReady = false;
    private final SensorEventListener compassCb = new SensorEventListener() {
        @Override public void onSensorChanged(SensorEvent e) {
            if (e.values == null || e.values.length < 3) return;
            SensorManager.getRotationMatrixFromVector(rotMat, e.values);
            int rot = Surface.ROTATION_0;
            try {
                if (Build.VERSION.SDK_INT >= 30 && getDisplay() != null) rot = getDisplay().getRotation();
            } catch (Exception ignored) { }
            int ax = SensorManager.AXIS_X, ay = SensorManager.AXIS_Y;
            if (rot == Surface.ROTATION_90) { ax = SensorManager.AXIS_Y; ay = SensorManager.AXIS_MINUS_X; }
            else if (rot == Surface.ROTATION_180) { ax = SensorManager.AXIS_MINUS_X; ay = SensorManager.AXIS_MINUS_Y; }
            else if (rot == Surface.ROTATION_270) { ax = SensorManager.AXIS_MINUS_Y; ay = SensorManager.AXIS_X; }
            SensorManager.remapCoordinateSystem(rotMat, ax, ay, remapMat);
            // 以裝置 +X 軸水平投影 (-remapMat[3], remapMat[0]) 旋轉 90° 得手機「上方朝前」水平向量，避免直立拿手機發生萬向節鎖死
            double hx = Math.hypot(remapMat[0], remapMat[3]);
            float deg;
            if (hx >= 0.25) {
                deg = (float) ((Math.toDegrees(Math.atan2(-remapMat[3], remapMat[0])) + 360.0) % 360.0);
            } else {
                SensorManager.getOrientation(remapMat, orient);
                deg = (float) ((Math.toDegrees(orient[0]) + 360.0) % 360.0);
            }
            if (!declComputed && !Double.isNaN(GpsService.lastKnownLat) && !Double.isNaN(GpsService.lastKnownLon)) {
                try {
                    magDeclinationDeg = new android.hardware.GeomagneticField(
                        (float) GpsService.lastKnownLat, (float) GpsService.lastKnownLon, 100f, System.currentTimeMillis()
                    ).getDeclination();
                    declComputed = true;
                } catch (Exception ignored) { }
            }
            deg = (deg + magDeclinationDeg + 360f) % 360f;
            if (compassDeg < 0f) compassDeg = deg;
            else {
                float diff = ((deg - compassDeg + 540f) % 360f) - 180f;
                compassDeg = (compassDeg + diff * 0.35f + 360f) % 360f;
            }
            long now = System.currentTimeMillis();
            float delta = lastSentCompass < 0f ? 999f : Math.abs(((compassDeg - lastSentCompass + 540f) % 360f) - 180f);
            if (now - lastCompassMs >= 70L && delta >= 1.0f) {
                lastCompassMs = now;
                lastSentCompass = compassDeg;
                final float out = Math.round(compassDeg * 10f) / 10f;
                runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.onCompass&&window.onCompass(" + out + ")", null); });
            }
        }
        @Override public void onAccuracyChanged(Sensor s, int acc) { }
    };

    private void updateCompassRegistration() {
        if (sm == null || rotSensor == null) return;
        try { sm.unregisterListener(compassCb); } catch (Exception ignored) { }
        if (resumed && compassActive) {
            lastCompassMs = 0L;
            try { sm.registerListener(compassCb, rotSensor, SensorManager.SENSOR_DELAY_UI); } catch (Exception ignored) { }
        }
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("pref", MODE_PRIVATE);   // 個人偏好（全 App 共用）
        customSp = getSharedPreferences("custom_routes", MODE_PRIVATE);
        sm = (SensorManager) getSystemService(SENSOR_SERVICE);
        if (sm != null) {
            rotSensor = sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (rotSensor == null) rotSensor = sm.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
        }
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(true);
        s.setTextZoom(100); s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setBackgroundColor(0xFF0B0F11);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith("file:") || url.startsWith("about:")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        GpsService.listener = json -> runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.onNativeState&&window.onNativeState(" + json + ")", null); });
        MetroService.listener = json -> runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.onMetroState&&window.onMetroState(" + json + ")", null); });
        web.evaluateJavascript("window.onMetroState&&window.onMetroState(" + MetroService.stateJson() + ")", null);
        GpsService.pushStateNow();
        updateCompassRegistration();
        applyKeepOn();
    }
    @Override protected void onPause() {
        super.onPause();
        resumed = false;
        GpsService.listener = null; MetroService.listener = null;
        if (sm != null) { try { sm.unregisterListener(compassCb); } catch (Exception ignored) { } }
    }
    @Override protected void onDestroy() {
        testTtsReady = false;
        if (testTts != null) { try { testTts.shutdown(); } catch (Exception ignored) { } testTts = null; }
        super.onDestroy();
    }

    void applyKeepOn() {
        if (sp.getBoolean("keepOn", false)) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // ---------- 權限流程：定位 → 通知 → 啟動服務 ----------
    void startRace(String id) {
        pendingRace = id;
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            pendingStart = true;
            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOC);
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            pendingStart = true; requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF); return;
        }
        pendingStart = false;
        GpsService.start(this, pendingRace);
        askIgnoreBattery();
    }
    @Override public void onRequestPermissionsResult(int req, String[] p, int[] r) {
        super.onRequestPermissionsResult(req, p, r);
        if (req == REQ_LOC) {
            if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) { if (pendingStart) startRace(pendingRace); }
            else web.evaluateJavascript("window.onNativeState&&window.onNativeState({err:'noperm'})", null);
        } else if (req == REQ_NOTIF && pendingStart) { pendingStart = false; GpsService.start(this, pendingRace); askIgnoreBattery(); }
    }
    void askIgnoreBattery() {
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (!pm.isIgnoringBatteryOptimizations(getPackageName()) && !sp.getBoolean("askedBat", false)) {
                sp.edit().putBoolean("askedBat", true).apply();
                openBatteryOptSettings();
            }
        } catch (Exception ignored) { }
    }
    void openBatteryOptSettings() {
        try {
            startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
        } catch (Exception e) {
            try { startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } catch (Exception ignored) { }
        }
    }

    /** JS 可呼叫的介面。個人偏好存 pref（全 App 共用），賽事參數與紀錄存 race_<id>（每場各一格）。 */
    static final java.util.Set<String> SHARED = new java.util.HashSet<>(java.util.Arrays.asList("name", "vib", "tts", "kmv", "stopv", "turnv", "keepOn", "theme", "win", "mbpm", "macc", "msnd", "mvib", "mdur", "pbs", "cseed"));
    static final java.util.Set<String> BOOLS = new java.util.HashSet<>(java.util.Arrays.asList("vib", "tts", "kmv", "stopv", "turnv", "keepOn", "mvib"));
    SharedPreferences race(String id) { return GpsService.racePrefs(this, id); }

    class Bridge {
        /** 開始定位這一場。另一場正在定位時不會啟動，回傳那一場的 id（畫面會先請你停止它）。 */
        @JavascriptInterface public String start(String id) {
            String act = activeRace();
            if (!act.isEmpty() && !act.equals(id)) return act;
            runOnUiThread(() -> startRace(id)); return "";
        }
        @JavascriptInterface public void stop() { MetroService.stop(MainActivity.this); GpsService.stop(MainActivity.this); }
        @JavascriptInterface public boolean isRunning() { return GpsService.running; }
        @JavascriptInterface public void setCompassActive(boolean on) {
            compassActive = on;
            runOnUiThread(MainActivity.this::updateCompassRegistration);
        }
        @JavascriptInterface public boolean isBatteryIgnored() {
            try {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
            } catch (Exception e) { return true; }
        }
        @JavascriptInterface public void requestIgnoreBattery() { runOnUiThread(MainActivity.this::openBatteryOptSettings); }
        /** 回傳目前安裝 APK 的真實版本號、Build 編號與套件類型（正式版／測試版） */
        @JavascriptInterface public String appVersion() {
            try {
                android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                long code = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
                String pkg = getPackageName();
                return new JSONObject()
                    .put("versionName", pi.versionName == null ? "" : pi.versionName)
                    .put("versionCode", code)
                    .put("packageName", pkg)
                    .put("debug", pkg.endsWith(".debug"))
                    .toString();
            } catch (Exception e) { return "{}"; }
        }
        /** 正在定位的是哪一場（沒有就是空字串） */
        @JavascriptInterface public String activeRace() { return GpsService.running ? sp.getString("active", "") : ""; }
        @JavascriptInterface public String getPrefs(String id) {
            try {
                SharedPreferences r = race(id);
                int defBpm = sp.getInt("mbpm", 180);
                JSONObject o = new JSONObject().put("vib", sp.getBoolean("vib", true)).put("tts", sp.getBoolean("tts", true))
                    .put("kmv", sp.getBoolean("kmv", true)).put("stopv", sp.getBoolean("stopv", true)).put("turnv", sp.getBoolean("turnv", true))
                    .put("keepOn", sp.getBoolean("keepOn", false)).put("name", sp.getString("name", "")).put("theme", sp.getString("theme", "")).put("win", sp.getString("win", ""))
                    .put("mbpm", defBpm).put("macc", sp.getInt("macc", 2)).put("msnd", sp.getString("msnd", "wood"))
                    .put("mvib", sp.getBoolean("mvib", false)).put("mdur", sp.getInt("mdur", 0))
                    .put("cseed", sp.getString("cseed", ""))
                    .put("raceBpm", r.contains("raceBpm") ? r.getInt("raceBpm", 0) : defBpm).put("regCat", r.getString("regCat", ""))
                    .put("start", r.getLong("start", 0)).put("splits", new JSONObject(r.getString("splits", "{}")));
                if (r.contains("target")) o.put("target", r.getInt("target", 0));
                if (r.contains("target2")) o.put("target2", r.getInt("target2", 0));
                if (r.contains("delay")) o.put("delay", r.getInt("delay", 0));
                if (r.contains("entryS")) o.put("entryS", r.getFloat("entryS", -1));
                if (r.contains("wrapped")) o.put("wrapped", r.getBoolean("wrapped", false));
                String f = r.getString("finished", ""); if (!f.isEmpty()) o.put("finished", new JSONObject(f));
                String cy = r.getString("cycle", ""); if (!cy.isEmpty()) o.put("cycle", new JSONObject(cy));
                String pb = sp.getString("pbs", ""); if (!pb.isEmpty()) try { o.put("pbs", new JSONArray(pb)); } catch (Exception ignored) { }
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public void setPref(String id, String k, String v) {
            SharedPreferences.Editor e = SHARED.contains(k) ? sp.edit() : race(id).edit();
            if (v == null || v.equals("null")) e.remove(k);
            else switch (k) {
                case "target": case "target2": case "delay": case "mbpm": case "macc": case "mdur": case "raceBpm": e.putInt(k, Integer.parseInt(v)); break;
                case "start": e.putLong(k, Long.parseLong(v)); break;
                default: if (BOOLS.contains(k)) e.putBoolean(k, "1".equals(v)); else e.putString(k, v);
            }
            e.apply();
            if ("keepOn".equals(k)) runOnUiThread(MainActivity.this::applyKeepOn);
        }
        @JavascriptInterface public void setMetro(int bpm, int acc, String snd, boolean vibOn, int remainSec) {
            if (bpm <= 0) { MetroService.stop(MainActivity.this); return; }
            MetroService.startOrUpdate(MainActivity.this, bpm, acc, snd, vibOn, remainSec);
            runOnUiThread(() -> {
                if (!pendingStart && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && !sp.getBoolean("askedNotifM", false)) {
                    sp.edit().putBoolean("askedNotifM", true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
                }
                if (!pendingStart) askIgnoreBattery();
            });
        }
        @JavascriptInterface public String getMetroState() { return MetroService.stateJson(); }
        /** 畫面算好的路線計畫（路線、區段、關門、水站、每點計畫分鐘），存進那一場自己的儲存格，背景服務用同一份 */
        @JavascriptInterface public void setCourse(String json) {
            try {
                String id = new JSONObject(json).getString("id");
                race(id).edit().putString("course", json).commit();
                if (id.equals(sp.getString("active", ""))) GpsService.courseDirty = true;
            } catch (Exception ignored) { }
        }
        @JavascriptInterface public void adjustStart(String id, long ms) { if (ms <= 0) race(id).edit().remove("start").apply(); else race(id).edit().putLong("start", ms).apply(); }
        @JavascriptInterface public void clearSplits(String id) { race(id).edit().remove("splits").apply(); }
        @JavascriptInterface public void setStart(String id, long ms) {
            SharedPreferences.Editor ed = race(id).edit().remove("splits").remove("finished").remove("pos").remove("posT").remove("entryS").remove("wrapped");
            if (ms <= 0) ed.remove("start"); else ed.putLong("start", ms);
            ed.commit();
        }
        @JavascriptInterface public String getCustomRoutes() {
            try {
                java.util.List<JSONObject> list = new java.util.ArrayList<>();
                for (Object v : customSp.getAll().values()) {
                    if (v instanceof String) {
                        try { list.add(new JSONObject((String) v)); } catch (Exception ignored) { }
                    }
                }
                java.util.Collections.sort(list, (a, b) -> Long.compare(
                    b.optLong("updatedAt", b.optLong("createdAt", 0)),
                    a.optLong("updatedAt", a.optLong("createdAt", 0))));
                JSONArray arr = new JSONArray();
                for (JSONObject o : list) arr.put(o);
                return arr.toString();
            } catch (Exception e) { return "[]"; }
        }
        @JavascriptInterface public String getCustomRoute(String id) {
            return id == null ? "" : customSp.getString(id, "");
        }
        @JavascriptInterface public String saveCustomRoute(String id, String json) {
            if (id == null || !id.matches("custom_[a-zA-Z0-9_-]{1,60}") || json == null) return "";
            try {
                new JSONObject(json);
                customSp.edit().putString(id, json).commit();
                return "ok";
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void deleteCustomRoute(String id) {
            if (id == null || id.isEmpty()) return;
            if (id.equals(activeRace())) GpsService.stop(MainActivity.this);
            customSp.edit().remove(id).commit();
            race(id).edit().clear().commit();
        }
        /** 「我完賽了」：正在定位這一場就交給背景服務記成績並停止；沒在定位就只記下 */
        @JavascriptInterface public void finish(String id, String json) {
            if (id.equals(activeRace())) GpsService.finishNow(MainActivity.this);
            else race(id).edit().putString("finished", json).apply();
        }
        @JavascriptInterface public void unfinish(String id) { race(id).edit().remove("finished").apply(); }
        @JavascriptInterface public void testVibrate() { try { android.os.Vibrator v = Build.VERSION.SDK_INT >= 31 ? ((android.os.VibratorManager) getSystemService(VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator() : (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE); v.vibrate(android.os.VibrationEffect.createWaveform(new long[]{0, 200, 100, 200}, -1)); } catch (Exception ignored) { } }
        @JavascriptInterface public void testSpeak() {
            runOnUiThread(() -> {
                final String sample = "語音測試。前方50公尺右轉。18公里，比計畫快2分10秒。";
                if (testTts != null && testTtsReady) {
                    try { testTts.speak(sample, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, "t"); return; }
                    catch (Exception ignored) { }
                }
                testTtsReady = false;
                if (testTts != null) { try { testTts.shutdown(); } catch (Exception ignored) { } testTts = null; }
                final android.speech.tts.TextToSpeech[] holder = new android.speech.tts.TextToSpeech[1];
                holder[0] = new android.speech.tts.TextToSpeech(MainActivity.this, st -> {
                    if (holder[0] != testTts) {
                        try { holder[0].shutdown(); } catch (Exception ignored) { }
                        return;
                    }
                    if (st == android.speech.tts.TextToSpeech.SUCCESS) {
                        testTtsReady = true;
                        testTts.setLanguage(java.util.Locale.TAIWAN);
                        testTts.speak(sample, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, "t");
                    }
                });
                testTts = holder[0];
            });
        }
        @JavascriptInterface public void copy(String text) { runOnUiThread(() -> { android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE); cm.setPrimaryClip(android.content.ClipData.newPlainText("splits", text)); }); }
        @JavascriptInterface public void openSettings() { try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) { } }
    }

    /** 返回鍵：在某一場賽事裡 → 回賽事清單；已在清單 → App 退到背景（定位照常） */
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBack?window.onBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }
}
