package zl.runnav.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.location.GnssStatus;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.widget.RemoteViews;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Locale;

/**
 * 前景服務：螢幕鎖著也持續抓 GPS、對到路線、語音（每 1K、進區段、地標、補給、關門、停下 10 秒）、
 * 震動、記錄分段、判定完賽，並每 5 秒更新通知列（含「你／計畫／關門線」對照圖）。
 *
 * 同時只有一場賽事在定位：pref 的 "active" 記著是哪一場，該場的資料與紀錄都存在它自己的 race_&lt;id&gt;。
 */
public class GpsService extends Service implements LocationListener {
    static final String ACT_START = "start", ACT_STOP = "stop", ACT_TIMER = "timer", ACT_FINISH = "finish";
    static final String CH = "race", EXTRA_RACE = "race";

    interface Listener { void onState(String json); }
    static volatile Listener listener;
    static volatile boolean running;
    static volatile boolean courseDirty = true;
    static volatile boolean ttsSpeaking = false;
    static volatile double lastKnownLat = Double.NaN, lastKnownLon = Double.NaN;
    private static volatile long ttsSpeakAt = 0;
    private static volatile GpsService instance;

    private LocationManager lm;
    private PowerManager pm;
    private PowerManager.WakeLock wl;
    private Vibrator vib;
    private TextToSpeech tts; private boolean ttsReady;
    private SharedPreferences pref, rs;      // pref＝個人偏好（全 App 共用）；rs＝這場賽事自己的一格
    private String raceId = "";
    private final Handler h = new Handler(Looper.getMainLooper());
    private Course C = new Course();
    private Tracker T;

    // 狀態
    double acc = -1; long lastFix = 0, lastGpsFix = 0, lastSave = 0, lastNotif = 0, lastWakeRenew = 0;
    int satsUsed = 0, satsSeen = 0; long lastAnyFix = 0;
    boolean finished = false;
    private boolean fusedOn = false;
    private boolean screenOn = true;
    private long gpsIntervalMs = 0L;
    private GnssStatus.Callback gnssCb;
    private final LocationListener fusedCb = p -> handleLocation(p, false);
    private final BroadcastReceiver screenRx = new BroadcastReceiver() {
        @Override public void onReceive(Context ctx, Intent in) {
            if (!running) return;
            String act = in == null ? "" : in.getAction();
            if (Intent.ACTION_SCREEN_ON.equals(act)) {
                screenOn = true;
                applyGpsPowerProfile();
                updateNotif();
                lastNotif = System.currentTimeMillis();
                pushState();
                h.removeCallbacks(tickR);
                h.postDelayed(tickR, 1000L);
            } else if (Intent.ACTION_SCREEN_OFF.equals(act)) {
                screenOn = false;
                applyGpsPowerProfile();
            }
        }
    };
    String lastAlert = ""; long lastAlertAt = 0;
    double lastSplitS = 0; int lastKm = -1, lastSec = -1; boolean stopped = false;
    private double lastTurn50S = -1, lastTurn10S = -1;
    private double lastLat = Double.NaN, lastLon = Double.NaN;
    private float lastBearing = -1f, lastSpeed = -1f;
    private long lastBearingAt = 0L;
    private double brgLat = Double.NaN, brgLon = Double.NaN;
    private boolean offWarnActive = false, wasOnCourse = false, splitInit = false;
    private int offWarnStreak = 0;
    private long lastOffWarnAt = 0;
    private double entryS = -1; // -1 = 未決定；>= 0 = 實際切入里程 (m)
    private boolean lastSavedWrapped = false;

    static SharedPreferences racePrefs(Context c, String id) { return c.getSharedPreferences("race_" + id, MODE_PRIVATE); }
    static void pushStateNow() {
        GpsService s = instance;
        if (s != null) s.pushState();
    }

    @Override public void onCreate() {
        super.onCreate();
        instance = this;
        pref = getSharedPreferences("pref", MODE_PRIVATE);
        pm = (PowerManager) getSystemService(POWER_SERVICE);
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        screenOn = pm == null || pm.isInteractive();
        if (Build.VERSION.SDK_INT >= 31) vib = ((VibratorManager) getSystemService(VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator();
        else vib = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        tts = new TextToSpeech(this, st -> {
            if (st == TextToSpeech.SUCCESS) {
                int r = tts.setLanguage(Locale.TAIWAN);
                ttsReady = r >= 0;
                tts.setSpeechRate(1.05f);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String u) { ttsSpeakAt = System.currentTimeMillis(); ttsSpeaking = true; }
                    @Override public void onDone(String u) { ttsSpeaking = false; }
                    @Override public void onError(String u) { ttsSpeaking = false; }
                });
            }
        });
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, getString(R.string.notif_channel), NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false); ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); nm.createNotificationChannel(ch);
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(screenRx, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(screenRx, f);
    }

    /** 換到某一場賽事：讀它自己的計畫、位置、完賽狀態 */
    void openRace(String id) {
        raceId = id; rs = racePrefs(this, id);
        pref.edit().putString("active", id).apply();
        double s = rs.getFloat("pos", 0); long pt = rs.getLong("posT", 0);
        boolean fresh = System.currentTimeMillis() - pt <= 2 * 3600_000L;
        if (!fresh) s = 0;
        C = Course.parse(rs.getString("course", "")); courseDirty = false;
        T = new Tracker(C, s);
        entryS = rs.contains("entryS") ? rs.getFloat("entryS", -1) : -1;
        boolean savedWrap = fresh && rs.getBoolean("wrapped", false);
        T.restoreEntry(entryS, savedWrap);
        lastSavedWrapped = T.wrapped;
        lastSplitS = s; lastKm = -1; lastSec = -1; stopped = false; lastAlert = "";
        lastTurn50S = -1; lastTurn10S = -1;
        lastLat = Double.NaN; lastLon = Double.NaN;
        lastBearing = -1f; lastSpeed = -1f; lastBearingAt = 0L; brgLat = Double.NaN; brgLon = Double.NaN;
        offWarnActive = false; wasOnCourse = false; splitInit = false;
        offWarnStreak = 0; lastOffWarnAt = 0;
        finished = !rs.getString("finished", "").isEmpty();
    }
    void loadCourse() {
        C = Course.parse(rs.getString("course", ""));
        courseDirty = false;
        if (T != null) {
            T.C = C;
            T.restoreEntry(entryS, T.wrapped);
        }
    }

    private void acquireWake() {
        try {
            if (wl == null) {
                wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "runnav:gps");
                wl.setReferenceCounted(false);
            }
            wl.acquire(15 * 60_000L);
            lastWakeRenew = System.currentTimeMillis();
        } catch (Exception ignored) { }
    }

    private void releaseWake() {
        try { if (wl != null && wl.isHeld()) wl.release(); } catch (Exception ignored) { }
    }

    private void setGnssCb(boolean on) {
        try {
            if (on && gnssCb == null) {
                gnssCb = new GnssStatus.Callback() {
                    @Override public void onSatelliteStatusChanged(GnssStatus s) { int u = 0, k = s.getSatelliteCount(); for (int i = 0; i < k; i++) if (s.usedInFix(i)) u++; satsUsed = u; satsSeen = k; }
                    @Override public void onStopped() { satsUsed = satsSeen = 0; }
                };
                lm.registerGnssStatusCallback(gnssCb, h);
            } else if (!on && gnssCb != null) {
                lm.unregisterGnssStatusCallback(gnssCb);
                gnssCb = null;
            }
        } catch (Exception ignored) { }
    }

    /** 依螢幕亮滅與轉彎／終點距離動態調整 GPS 取樣率，兼顧省電與轉彎準度 */
    private void applyGpsPowerProfile() {
        if (finished || lm == null) return;
        long targetMs = 1000L;
        if (!screenOn) {
            setGnssCb(false);
            boolean needFast = T == null || !T.hasHist || offWarnActive || !C.ok || C.R == null;
            if (!needFast) {
                Route.Turn nt = C.R.nextTurn(T.curS, T.loopWrap, T.entryS, T.wrapped);
                double remFin = C.R.TOTAL - T.runS;
                needFast = (nt != null && nt.distM <= 150.0) || remFin <= 250.0;
            }
            targetMs = needFast ? 1000L : 2500L;
        } else {
            setGnssCb(true);
        }
        if (targetMs != gpsIntervalMs) {
            try {
                lm.removeUpdates(this);
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, targetMs, 0, this, Looper.getMainLooper());
                gpsIntervalMs = targetMs;
            } catch (SecurityException e) {
                push("{\"err\":\"noperm\"}");
                stopSelf();
            } catch (Exception ignored) { }
        }
    }

    @Override public int onStartCommand(Intent in, int flags, int id) {
        if (in == null) { stopSelf(); return START_NOT_STICKY; }
        String a = in.getAction();
        if (ACT_STOP.equals(a)) { stopSelf(); return START_NOT_STICKY; }
        if (ACT_TIMER.equals(a) || ACT_FINISH.equals(a)) {
            if (!running || rs == null) { stopSelf(); return START_NOT_STICKY; }
            if (ACT_TIMER.equals(a)) {          // 通知列「我過線了」：以現在為起跑
                rs.edit().putLong("start", System.currentTimeMillis()).remove("splits").remove("finished").remove("pos").remove("posT").remove("entryS").remove("wrapped").apply();
                finished = false; splitInit = false; entryS = -1; lastSavedWrapped = false;
                if (T != null) T.restoreEntry(-1, false);
                offWarnActive = false; offWarnStreak = 0; wasOnCourse = false; lastTurn50S = -1; lastTurn10S = -1;
                lastBearing = -1f; lastSpeed = -1f; lastBearingAt = 0L; brgLat = Double.NaN; brgLon = Double.NaN;
                buzz(new long[]{0, 300, 100, 300}); speak("開始計時，加油", true);
            } else finish("manual");           // 畫面「我完賽了」
            updateNotif(); pushState(); return START_NOT_STICKY;
        }
        String rid = in.getStringExtra(EXTRA_RACE);
        if (rid == null || rid.isEmpty()) rid = pref.getString("active", "");
        if (rid.isEmpty()) { stopSelf(); return START_NOT_STICKY; }
        if (!running || !rid.equals(raceId)) openRace(rid);
        else { finished = !rs.getString("finished", "").isEmpty(); if (courseDirty) loadCourse(); }
        if (finished) { rs.edit().remove("finished").apply(); finished = false; }   // 取消完賽、繼續定位
        Notification n = buildNotif("正在搜尋 GPS…", "請到空曠處", null, null);
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(1, n);
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        try {
            screenOn = pm == null || pm.isInteractive();
            acquireWake();
            gpsIntervalMs = 0L;
            applyGpsPowerProfile();
            setFused(true);
        } catch (SecurityException e) { push("{\"err\":\"noperm\"}"); stopSelf(); return START_NOT_STICKY; }
        running = true;
        h.removeCallbacks(tickR); h.removeCallbacks(stopR); h.post(tickR);
        return START_NOT_STICKY;
    }

    /** 未完成首次鎖定或 GPS 訊號中斷超過 8 秒時開啟 FUSED_PROVIDER 備援；穩定後關閉以省電 */
    private void setFused(boolean on) {
        if (Build.VERSION.SDK_INT < 31 || !lm.hasProvider(LocationManager.FUSED_PROVIDER)) return;
        if (on == fusedOn) return;
        try {
            if (on) lm.requestLocationUpdates(LocationManager.FUSED_PROVIDER, 3000, 0, fusedCb, Looper.getMainLooper());
            else lm.removeUpdates(fusedCb);
            fusedOn = on;
        } catch (Exception ignored) { }
    }

    /** 螢幕亮時 1 秒、熄屏時 5 秒巡檢一次：省電續航＋滾動續約 WakeLock＋動態調整 GPS 頻率 */
    private final Runnable tickR = new Runnable() { @Override public void run() {
        if (!running) return;
        if (courseDirty) loadCourse();
        long now = System.currentTimeMillis();
        if (!finished && now - lastWakeRenew >= 5 * 60_000L) acquireWake();
        if (ttsSpeaking && now - ttsSpeakAt > 8000) ttsSpeaking = false;
        screenOn = pm == null || pm.isInteractive();
        if (!finished) {
            checkStop(now);
            boolean needFused = T == null || !T.hasHist || (now - lastGpsFix > 8000);
            if (needFused != fusedOn) setFused(needFused);
            applyGpsPowerProfile();
        }
        if (screenOn && now - lastNotif > 5000) { updateNotif(); lastNotif = now; }
        if (screenOn || listener != null) pushState();
        h.postDelayed(this, screenOn ? 1000L : 5000L);
    } };
    private final Runnable stopR = this::stopSelf;

    @Override public void onDestroy() {
        running = false; ttsSpeaking = false; h.removeCallbacks(tickR); h.removeCallbacks(stopR);
        MetroService.stop(this);
        setFused(false);
        setGnssCb(false);
        try { unregisterReceiver(screenRx); } catch (Exception ignored) { }
        try { lm.removeUpdates(this); } catch (Exception ignored) { }
        releaseWake();
        if (tts != null) tts.shutdown();
        pref.edit().remove("active").apply();
        Listener l = listener; if (l != null) l.onState(state());
        if (instance == this) instance = null;
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent i) { return null; }

    // ---------- GPS → 路線里程 ----------
    @Override public void onLocationChanged(Location p) { handleLocation(p, true); }
    private void handleLocation(Location p, boolean isGps) {
        if (T == null || finished) return;
        long now = System.currentTimeMillis();
        if (!isGps && now - lastGpsFix < 3000) return;   // GPS 正常定位時略過 FUSED 雜訊點
        if (isGps) lastGpsFix = now;
        lastAnyFix = now;
        if (p.getAccuracy() > 80) { if (acc < 0 || now - lastFix > 10000) acc = p.getAccuracy(); return; }
        acc = p.getAccuracy(); lastFix = now;
        lastLat = p.getLatitude(); lastLon = p.getLongitude();
        lastKnownLat = lastLat; lastKnownLon = lastLon;
        lastSpeed = p.hasSpeed() ? p.getSpeed() : -1f;
        if (p.hasBearing() && p.getBearing() >= 0 && (!p.hasSpeed() || p.getSpeed() >= 1.2f)) {
            float b = p.getBearing() % 360f;
            if (b < 0f) b += 360f;
            lastBearing = b;
            lastBearingAt = now;
            brgLat = lastLat; brgLon = lastLon;
        } else if (Double.isNaN(brgLat)) {
            brgLat = lastLat; brgLon = lastLon;
        } else {
            double cx = Math.cos(Math.toRadians(lastLat));
            double dx = (lastLon - brgLon) * cx * 111320.0;
            double dy = (lastLat - brgLat) * 110574.0;
            if (Math.hypot(dx, dy) >= 4.0) {
                lastBearing = (float) ((Math.toDegrees(Math.atan2(dx, dy)) + 360.0) % 360.0);
                lastBearingAt = now;
                brgLat = lastLat; brgLon = lastLon;
            }
        }
        int r = T.fix(now, p.getLongitude(), p.getLatitude(), p.getAccuracy(), elapsedMin());
        if (r == Tracker.SKIP) return;
        if (r == Tracker.OK) {
            wasOnCourse = true;
            if (T.entryS != entryS && T.entryS >= 0) {
                entryS = T.entryS;
                rs.edit().putFloat("entryS", (float) entryS).apply();
            }
            if (T.wrapped != lastSavedWrapped) {
                lastSavedWrapped = T.wrapped;
                rs.edit().putBoolean("wrapped", T.wrapped).apply();
            }
        }
        if (C.custom && !(elapsedMin() >= 0 && r == Tracker.OK && T.atFinish())) {
            double warnM = C.offWarnM > 0 ? C.offWarnM : 50;
            if (T.dev > warnM && (wasOnCourse || r == Tracker.OK)) {
                offWarnStreak++;
                if (offWarnStreak >= 2) {
                    boolean first = !offWarnActive;
                    offWarnActive = true;
                    if (first || now - lastOffWarnAt >= 60_000L) {
                        buzz(new long[]{0, 400, 200, 400});
                        speak("偏離路線" + Math.round(T.dev) + "公尺", true);
                        lastOffWarnAt = now;
                        if (screenOn) { updateNotif(); lastNotif = now; }
                    }
                }
            } else if (T.dev >= 0 && T.dev <= 30) {
                if (offWarnActive) {
                    offWarnActive = false;
                    if (now - lastOffWarnAt >= 5000L) speak("已回到路線", false);
                    if (screenOn) { updateNotif(); lastNotif = now; }
                }
                offWarnStreak = 0;
            } else if (T.dev >= 0 && T.dev <= warnM) {
                offWarnStreak = 0;
            }
        }
        if (r == Tracker.OFF) {
            if (!C.custom) {
                if (!lastAlert.equals("away")) { speak("你目前不在賽道上", true); lastAlert = "away"; lastAlertAt = now; if (screenOn) { updateNotif(); lastNotif = now; } }
            } else if (!wasOnCourse) {
                if (!lastAlert.equals("away")) { speak("你目前不在路線上", true); lastAlert = "away"; lastAlertAt = now; if (screenOn) { updateNotif(); lastNotif = now; } }
            }
            if (!screenOn) applyGpsPowerProfile();
            pushState(); return;
        }
        if (now - lastSave > 20_000) {
            rs.edit().putFloat("pos", (float) T.curS).putLong("posT", now).putBoolean("wrapped", T.wrapped).apply();
            lastSave = now;
        }
        if (!screenOn) applyGpsPowerProfile();
        checkSplits(now);
        if (elapsedMin() >= 0 && T.atFinish()) { finish("auto"); pushState(); return; }
        checkVoice(now); checkTurnVoice(now); checkAlerts(now);
        if (screenOn || listener != null) pushState();
    }
    @Override public void onProviderDisabled(String p) { push("{\"err\":\"gpsoff\"}"); }
    @Override public void onProviderEnabled(String p) { }

    // ---------- 完賽：記下成績、停語音與偏離提醒、20 秒後停止定位 ----------
    void finish(String how) {
        if (finished) return;
        long now = System.currentTimeMillis();
        double el = elapsedMin();
        double finS = (T != null && T.loopWrap) ? T.runS : (T == null ? 0 : T.curS);
        try {
            JSONObject f = new JSONObject().put("how", how).put("c", now).put("s", Math.round(finS)).put("d", Math.round(T == null ? 0 : T.finDist));
            if (el >= 0) f.put("t", Math.round(el * 60));
            rs.edit().putString("finished", f.toString()).putFloat("pos", (float) (T == null ? 0 : T.curS)).putLong("posT", now).putBoolean("wrapped", T != null && T.wrapped).apply();
        } catch (JSONException ignored) { }
        finished = true;
        offWarnActive = false; offWarnStreak = 0;
        MetroService.stop(this);
        setFused(false);
        setGnssCb(false);
        releaseWake();
        buzz(new long[]{0, 500, 150, 500});
        speak("完賽！" + (el >= 0 ? "淨時間" + sayHMS(el * 60) + "。" : "") + "定位會自動停止，辛苦了。", true);
        try { lm.removeUpdates(this); } catch (Exception ignored) { }
        updateNotif(); lastNotif = now;
        h.postDelayed(stopR, 20_000);
    }

    // ---------- 時間 ----------
    long startMs() {
        long s = rs.getLong("start", 0), now = System.currentTimeMillis();
        if (s > 0 && Math.abs(now - s) < 20 * 3600_000L) return s;
        if (C.ok && C.raceWindow(now)) return C.gun + C.delay * 60_000L;
        return 0;
    }
    double elapsedMin() { long s = startMs(); return s == 0 ? -1 : (System.currentTimeMillis() - s) / 60000.0; }
    /** 鳴槍後分鐘（關門用）；練習時＝已跑＋預估延遲 */
    double gunMin() { long now = System.currentTimeMillis(); if (C.raceWindow(now)) return (now - C.gun) / 60000.0; double el = elapsedMin(); return el < 0 ? -1 : el + C.delay; }
    long baseStart() { long s = startMs(); return s != 0 ? s : C.gun + C.delay * 60_000L; }
    double curS() { return T == null ? 0 : T.curS; }
    double runS() { return T == null ? 0 : T.runS; }
    double entryPlanMin() { return (C.custom && entryS > 200) ? C.planMin(entryS / 1000.0) : 0; }
    double effPlanMinAt(double curKm, boolean isWrapped) {
        if (T != null && T.loopWrap && entryS > 200) {
            double eMin = C.planMin(entryS / 1000.0);
            return isWrapped ? (C.planTotal() - eMin + C.planMin(curKm)) : Math.max(0, C.planMin(curKm) - eMin);
        }
        return Math.max(0, C.planMin(curKm) - entryPlanMin());
    }

    // ---------- 分段紀錄（通過地標，支援環形接縫） ----------
    void checkSplits(long now) {
        double emin = elapsedMin(), curS = curS(); if (emin < 0 || !C.ok) { lastSplitS = curS; return; }
        if (!splitInit) { lastSplitS = curS; splitInit = true; return; }
        boolean didWrap = T != null && T.loopWrap && curS < lastSplitS - 500;
        try {
            JSONObject sj = new JSONObject(rs.getString("splits", "{}"));
            boolean changed = false;
            for (int i = 1; i < C.lmKm.length; i++) {
                double m = C.lmKm[i] * 1000;
                boolean crossed = didWrap ? (m > lastSplitS || m <= curS + 1) : (m > lastSplitS && m <= curS + 1);
                if (crossed && !sj.has(C.lmN[i])) {
                    boolean itemWrap = T != null && T.loopWrap && entryS > 200 && m < entryS - 20;
                    int t = (int) Math.round(emin * 60), plan = (int) Math.round(effPlanMinAt(C.lmKm[i], itemWrap) * 60);
                    sj.put(C.lmN[i], new JSONObject().put("t", t).put("c", now).put("plan", plan));
                    changed = true;
                    buzz(new long[]{0, 120}); speak(C.lmName[i] + "，" + vsPlan(plan - t) + "。", false);
                }
            }
            if (changed) rs.edit().putString("splits", sj.toString()).apply();
        } catch (JSONException ignored) { }
        lastSplitS = curS;
    }

    // ---------- 語音：每 1K（環形以累積 runS 計）、進入新區段（排隊播放，不互相打斷） ----------
    void checkVoice(long now) {
        double el = elapsedMin(), runKm = runS() / 1000, posKm = curS() / 1000;
        int k = (int) Math.floor(runKm + 1e-6), si = C.secIndex(posKm);
        if (el < 0 || !C.ok) { lastKm = k; lastSec = si; return; }
        if (lastKm < 0) { lastKm = k; lastSec = si; return; }
        if (si != lastSec && (si > lastSec || (T != null && T.loopWrap && T.wrapped && si < lastSec))) {
            speak("進入區段" + (si + 1) + "，" + C.secFrom[si] + "到" + Course.shortName(C.secTo[si]) + "。" + C.secAct[si], false);
            lastSec = si;
        }
        if (k > lastKm) {
            if (pref.getBoolean("kmv", true) && k >= 1 && k <= C.totalKm()) speak(kmSay(k, el), false);
            lastKm = k;
        }
    }

    /** 兩階段轉彎語音提醒（排除微彎）：50m 提前預告＋10m 即將轉彎與方向震動 */
    void checkTurnVoice(long now) {
        if (!C.ok || C.R == null || finished || offWarnActive || !pref.getBoolean("turnv", true)) return;
        if (elapsedMin() < 0) return;
        boolean lw = T != null && T.loopWrap;
        boolean wr = T != null && T.wrapped;
        double eS = T != null ? T.entryS : -1;
        double s = curS();
        Route.Turn t = C.R.nextTurn(s, lw, eS, wr);
        if (t == null) return;
        double turnKey = t.turnS + ((wr || (lw && t.turnS < s - 10)) ? C.R.TOTAL : 0);
        if (t.distM <= 16.0 && t.distM >= 0.0 && Math.abs(turnKey - lastTurn10S) > 25.0) {
            lastTurn10S = turnKey;
            lastTurn50S = turnKey;
            String msg = (t.distM <= 5.0 ? "立即" : "前方10公尺") + t.dirWord;
            long[] pat = "uturn".equals(t.kind)
                ? new long[]{0, 130, 70, 130, 70, 130}
                : t.kind.endsWith("right")
                    ? new long[]{0, 110, 75, 110}
                    : new long[]{0, 220};
            buzz(pat);
            speak(msg, true);
        } else if (t.distM <= 58.0 && t.distM > 16.0 && Math.abs(turnKey - lastTurn50S) > 25.0 && Math.abs(turnKey - lastTurn10S) > 25.0) {
            lastTurn50S = turnKey;
            Route.Turn nxt = C.R.nextTurn(Math.max(t.endS + 20.0, t.turnS + 32.0), lw, eS, wr || (lw && t.turnS < s - 10));
            double gap = nxt != null ? ((nxt.turnS >= t.turnS ? nxt.turnS : nxt.turnS + C.R.TOTAL) - t.turnS) : 9999.0;
            boolean validThen = nxt != null && gap <= 120.0 && (gap >= 45.0 || !nxt.kind.equals(t.kind));
            String thenPart = validThen ? "，接著" + nxt.dirWord : "";
            buzz(new long[]{0, 90});
            speak("前方50公尺" + t.dirWord + thenPart, false);
        }
    }
    String vsPlan(double diffSec) { return Math.abs(diffSec) < 5 ? "跟計畫一樣" : (diffSec >= 0 ? "比計畫快" : "比計畫慢") + sayMS(diffSec); }
    String kmSay(int k, double el) {
        double km = curS() / 1000, runKm = runS() / 1000;
        boolean lw = T != null && T.loopWrap && entryS > 200;
        double planEl = lw ? el : (el + entryPlanMin());
        double cmpKm = lw ? runKm : km;
        double effPlanAt = lw ? effPlanMinAt(km, T.wrapped) : C.planMin(km);
        String t;
        if (!lw && C.hasRange()) {
            Course.Zone z = C.zone(cmpKm, planEl);
            if ("in".equals(z.z)) t = k + "公里，在目標區間內。";
            else if ("ahead".equals(z.z)) t = k + "公里，" + vsPlan(z.sec) + (cmpKm < 3 && z.sec > 60 ? "，開頭偏快，放慢一點" : "") + "。";
            else t = k + "公里，比保底慢" + sayMS(z.sec) + "。";
        } else {
            t = k + "公里，" + vsPlan(effPlanAt * 60 - planEl * 60) + "。";
        }
        int nc = C.nextCut(k); double gm = gunMin();
        if (nc >= 0 && gm >= 0) {
            double planDur = C.hasRange() ? (C.plan2Min(C.cutKm[nc]) - C.plan2Min(k)) : (C.planMin(C.cutKm[nc]) - C.planMin(k));
            double mar = C.cutMin[nc] - (gm + planDur);
            if (mar < 15 || k % 5 == 0) t += C.cutName[nc] + "關門餘裕" + Math.max(0, (int) Math.floor(mar)) + "分鐘。";
        }
        return t;
    }
    /** 停下 10 秒（補給、走路）：自動報告位置、區段、計畫與底線 */
    void checkStop(long now) {
        if (T == null || !C.ok || !T.hasHist || !pref.getBoolean("stopv", true) || elapsedMin() < 0 || T.runS > C.R.TOTAL - 100 || now - lastFix > 15000) return;
        long[] first = null, last = T.hist.peekLast();
        for (long[] e : T.hist) if (now - e[0] <= 12000) { first = e; break; }
        if (first == null || last == null) return;
        double moved = (last[1] - first[1]) / 1000.0;
        if (now - first[0] >= 9000 && moved < 8) {
            if (!stopped) { stopped = true; speak(stopSay(), false); if (screenOn) { updateNotif(); lastNotif = now; } }
        } else if (moved > 30) stopped = false;
    }
    String stopSay() {
        double km = curS() / 1000, el = elapsedMin();
        boolean lw = T != null && T.loopWrap && entryS > 200;
        double planEl = lw ? el : (el + entryPlanMin());
        int si = C.secIndex(km);
        String to = Course.shortName(C.secTo[si]);
        long planB = baseStart() + (long) (effPlanMinAt(C.secB[si], lw && T.wrapped) * 60000), dl = C.gun + (long) (C.deadlineMin(C.secB[si]) * 60000);
        String diffTxt;
        if (!lw && C.hasRange()) {
            Course.Zone z = C.zone(km, planEl);
            if ("in".equals(z.z)) diffTxt = "在目標區間內";
            else if ("ahead".equals(z.z)) diffTxt = vsPlan(z.sec);
            else diffTxt = "比保底慢" + sayMS(z.sec);
        } else {
            diffTxt = vsPlan(effPlanMinAt(km, lw && T.wrapped) * 60 - planEl * 60);
        }
        String cutPart = (C.custom || C.cutKm.length == 0) ? "" : "，底線" + C.sayClock(dl);
        return "你在" + String.format(Locale.ROOT, "%.1f", lw ? runS() / 1000 : km) + "公里，往" + to + "。" + diffTxt + "。到" + to + "計畫" + C.sayClock(planB) + cutPart + "。" + C.secAct[si];
    }

    // ---------- 提醒（同一事件只提醒一次） ----------
    void checkAlerts(long now) {
        if (!C.ok) return;
        String key = "", say = ""; long[] pat = null; double curS = curS(), km = curS / 1000, gm = gunMin(), dev = T.dev;
        if (!C.custom && dev > 80 && now - lastFix < 20000) { key = "off" + (int) (curS / 500); say = "你離路線" + (int) dev + "公尺，確認有沒有跑錯"; pat = new long[]{0, 400, 200, 400}; }
        else {
            int nc = C.nextCut(km);
            if (nc >= 0 && nc < C.cutKm.length - 1 && gm >= 0 && elapsedMin() >= 0) {
                double left = C.cutMin[nc] - gm, dist = C.cutKm[nc] - km;
                double needMin = C.hasRange() ? (C.plan2Min(C.cutKm[nc]) - C.plan2Min(km)) : (C.planMin(C.cutKm[nc]) - C.planMin(km));
                double marPlan = left - needMin;   // 照計畫（有保底則用保底）跑過去還剩幾分
                if (left > 0 && dist > 0.3 && marPlan < 2) { key = "cut" + nc; say = "關門吃緊，" + C.cutName[nc] + "還有" + (int) left + "分鐘，請加快"; pat = new long[]{0, 400, 200, 400}; }
            }
            if (key.isEmpty()) for (int i = 0; i < C.gelK.length; i++) {
                double d = C.gelK[i] * 1000 - curS;
                if (d > -80 && d < 250 && !C.gelT[i].equals("備用")) { key = "gel" + i; say = C.gelAt[i] + "號水站，站內走路吃" + C.gelT[i].replace("#", "第") + "包能量膠，配水吞下"; pat = new long[]{0, 200, 100, 200}; break; }
            }
            if (key.isEmpty()) for (int i = 0; i < C.aidKm.length; i++) {
                double d = C.aidKm[i] * 1000 - curS;
                if (d > -60 && d < 200) { key = "aid" + C.aidN[i]; say = "前方水站" + C.aidN[i] + "號，有" + C.aidSay[i] + "，靠邊減速"; pat = new long[]{0, 150}; break; }
            }
        }
        if (!key.isEmpty() && !key.equals(lastAlert)) { buzz(pat); speak(say, key.startsWith("off")); lastAlert = key; lastAlertAt = now; if (screenOn) { updateNotif(); lastNotif = now; } }
        if (key.isEmpty() && now - lastAlertAt > 60000) lastAlert = "";
    }

    void buzz(long[] pat) { if (pref.getBoolean("vib", true) && vib != null && pat != null) try { vib.vibrate(VibrationEffect.createWaveform(pat, -1)); } catch (Exception ignored) { } }
    /** urgent＝插隊（離開路線、完賽、10m 轉彎）；其他一律排隊，不會把正在講的話切掉 */
    void speak(String s, boolean urgent) { s = s.replaceAll("（.*?）", "").replaceAll("(\\d{1,2}):(\\d{2})", "$1點$2分"); if (pref.getBoolean("tts", true) && ttsReady) tts.speak(s, urgent ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, "k" + System.nanoTime()); }

    // ---------- 狀態 JSON（給畫面） ----------
    String state() {
        long now = System.currentTimeMillis();
        try {
            JSONObject o = new JSONObject();
            if (rs == null || T == null) return o.put("running", running).toString();
            long st = rs.getLong("start", 0);
            String fin = rs.getString("finished", "");
            o.put("race", raceId).put("s", T.curS).put("runS", T.runS).put("acc", acc).put("dev", T.dev).put("fixAge", lastFix == 0 ? -1 : (now - lastFix) / 1000)
             .put("pace", T.paceSec(now, lastFix)).put("start", st > 0 && Math.abs(now - st) < 20 * 3600_000L ? st : 0).put("splits", new JSONObject(rs.getString("splits", "{}")))
             .put("running", running).put("fix", T.hasHist).put("off", T.off).put("sats", satsUsed).put("satsSeen", satsSeen)
             .put("anyFixAge", lastAnyFix == 0 ? -1 : (now - lastAnyFix) / 1000)
             .put("gpsOn", lm.isProviderEnabled(LocationManager.GPS_PROVIDER))
             .put("offWarn", offWarnActive)
             .put("entryS", entryS > 0 ? entryS : 0)
             .put("loopWrap", T.loopWrap)
             .put("wrapped", T.wrapped)
             .put("bearing", (lastBearing >= 0f && !Float.isNaN(lastBearing)) ? Math.round(lastBearing * 10.0) / 10.0 : -1)
             .put("bearingAge", lastBearingAt == 0 ? -1 : (now - lastBearingAt) / 1000)
             .put("speed", lastSpeed >= 0f ? Math.round(lastSpeed * 10.0) / 10.0 : -1);
            if (!Double.isNaN(lastLat) && !Double.isNaN(lastLon)) o.put("lat", lastLat).put("lon", lastLon);
            if (!fin.isEmpty()) o.put("finished", new JSONObject(fin));
            return o.toString();
        } catch (JSONException e) { return "{}"; }
    }
    void pushState() { Listener l = listener; if (l != null) l.onState(state()); }
    void push(String json) { Listener l = listener; if (l != null) l.onState(json); }

    // ---------- 通知列（鎖屏可見）----------
    Notification buildNotif(String title, String text, String big, Bitmap[] strips) {
        Intent i = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE);
        PendingIntent ps = PendingIntent.getService(this, 1, new Intent(this, GpsService.class).setAction(ACT_STOP), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent pt = PendingIntent.getService(this, 2, new Intent(this, GpsService.class).setAction(ACT_TIMER), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder nb = new Notification.Builder(this, CH).setSmallIcon(R.drawable.ic_notif).setContentTitle(title).setContentText(text)
            .setOngoing(true).setOnlyAlertOnce(true).setContentIntent(pi).setCategory(Notification.CATEGORY_NAVIGATION)
            .setVisibility(Notification.VISIBILITY_PUBLIC).setShowWhen(false);
        if (!finished) nb.addAction(new Notification.Action.Builder(null, "我過線了", pt).build());
        nb.addAction(new Notification.Action.Builder(null, "停止定位", ps).build());
        if (strips != null) {
            RemoteViews small = new RemoteViews(getPackageName(), R.layout.notif_small);
            small.setTextViewText(R.id.nTitle, title); small.setTextViewText(R.id.nText, text); small.setImageViewBitmap(R.id.nStrip, strips[0]);
            RemoteViews large = new RemoteViews(getPackageName(), R.layout.notif_big);
            large.setTextViewText(R.id.nTitle, title); large.setTextViewText(R.id.nText, text); large.setTextViewText(R.id.nBig, big); large.setImageViewBitmap(R.id.nStrip, strips[1]);
            nb.setStyle(new Notification.DecoratedCustomViewStyle()).setCustomContentView(small).setCustomBigContentView(large);
        }
        return nb.build();
    }
    void updateNotif() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        String tag = C.shortName.isEmpty() ? "" : C.shortName + "｜";
        if (finished) {
            String f = rs.getString("finished", ""); String txt = "定位即將停止";
            try { JSONObject o = new JSONObject(f); if (o.has("t")) txt = "淨時間 " + hms(o.getLong("t")) + "｜" + txt; } catch (Exception ignored) { }
            nm.notify(1, buildNotif(tag + "完賽！", txt, null, null)); return;
        }
        if (C.custom && offWarnActive) {
            nm.notify(1, buildNotif(tag + "⚠ 偏離路線 " + Math.round(T.dev) + " m", "目前 " + String.format(Locale.ROOT, "%.1fK", T.runS / 1000) + "｜回到路線 30 m 內解除", null, null)); return;
        }
        if (T == null || T.off) { nm.notify(1, buildNotif(tag + (C.custom ? "不在路線上" : "不在賽道上"), (C.custom ? "距路線 " : "距賽道 ") + dist(T == null ? 0 : T.dev) + "｜GPS ±" + (int) acc + " m", null, null)); return; }
        if (!T.hasHist || !C.ok) { nm.notify(1, buildNotif(tag + "搜尋 GPS… 衛星 " + satsUsed + "/" + satsSeen, "到空曠處，通常 30–60 秒", null, null)); return; }
        double curS = T.curS, km = curS / 1000, runKm = T.runS / 1000, emin = elapsedMin(), gm = gunMin();
        boolean lw = T.loopWrap && entryS > 200;
        double planEl = emin >= 0 ? (lw ? emin : emin + entryPlanMin()) : -1;
        int si = C.secIndex(km);
        String title, text, big;
        String sec = "區段 " + (si + 1) + "｜" + Course.shortName(C.secFrom[si]) + " → " + Course.shortName(C.secTo[si]);
        long planB = baseStart() + (long) (effPlanMinAt(C.secB[si], lw && T.wrapped) * 60000), dlB = C.gun + (long) (C.deadlineMin(C.secB[si]) * 60000);
        boolean noCut = C.custom || C.cutKm.length == 0;
        long nowMs = System.currentTimeMillis();
        if (emin >= 0) {
            String zStr;
            if (!lw && C.hasRange()) {
                Course.Zone z = C.zone(km, planEl);
                zStr = "in".equals(z.z) ? "區間內" : ("ahead".equals(z.z) ? "快 " : "慢於保底 ") + mmss(z.sec);
            } else {
                double d = effPlanMinAt(km, lw && T.wrapped) - planEl;
                zStr = (d >= 0 ? "快 " : "慢 ") + mmss((int) Math.round(Math.abs(d) * 60));
            }
            title = String.format(Locale.ROOT, "%.1fK", lw ? runKm : km) + "｜" + zStr;
            int nc = C.nextCut(km);
            if (nc >= 0 && gm >= 0) {
                double ps = T.paceSec(nowMs, lastFix), pace = ps > 0 ? ps / 60 : C.planPace(km);
                double mar = C.cutMin[nc] - (gm + (C.cutKm[nc] - km) * pace);
                title += "｜關門餘裕 " + (mar >= 0 ? (int) Math.floor(mar) + " 分" : "不足");
            }
            double ps = T.paceSec(nowMs, lastFix), pace = ps > 0 ? ps / 60 : C.paceBetween(km, C.secB[si]);
            long predB = baseStart() + (long) ((emin + (C.secB[si] - km) * pace) * 60000);
            text = "到 " + Course.shortName(C.secTo[si]) + "：計畫 " + C.clk(planB) + "｜預計 " + C.clk(predB) + (noCut ? "" : "｜底線 " + C.clk(dlB));
        } else {
            title = String.format(Locale.ROOT, "%.1fK", lw ? runKm : km) + "｜尚未起跑";
            text = "到 " + Course.shortName(C.secTo[si]) + "：計畫 " + C.clk(planB) + (noCut ? "" : "｜底線 " + C.clk(dlB));
        }
        double g = C.R.grade(curS);
        big = sec + "\n此刻 " + Route.gradeWord(g) + String.format(Locale.ROOT, " %+.0f%%", g) + "｜海拔 " + Math.round(C.R.elev(curS)) + " m\n👉 " + C.secAct[si];
        double stripEl = lw ? (emin >= 0 ? (T.wrapped ? Math.max(0, emin - (C.planTotal() - entryPlanMin())) : (emin + entryPlanMin())) : -1) : planEl;
        Bitmap[] strips = new Bitmap[]{Strip.draw(C, curS, stripEl, gm, false), Strip.draw(C, curS, stripEl, gm, true)};
        nm.notify(1, buildNotif(title, text, big, strips));
    }

    static String mmss(int sec) { return sec / 60 + ":" + (sec % 60 < 10 ? "0" : "") + sec % 60; }
    static String hms(long sec) { return sec / 3600 + ":" + Course.two(sec % 3600 / 60) + ":" + Course.two(sec % 60); }
    static String sayMS(double sec) { int s = (int) Math.round(Math.abs(sec)), m = s / 60; s %= 60; return (m > 0 ? m + "分" : "") + (s > 0 || m == 0 ? s + "秒" : ""); }
    static String sayHMS(double sec) { int s = (int) Math.round(Math.abs(sec)), hh = s / 3600, m = s % 3600 / 60; return (hh > 0 ? hh + "小時" : "") + m + "分" + (s % 60) + "秒"; }
    static String dist(double m) { return m >= 1000 ? String.format(Locale.ROOT, "%.1fK", m / 1000) : (int) (Math.round(m / 10) * 10) + " m"; }

    static void start(Context c, String raceId) { try { c.startForegroundService(new Intent(c, GpsService.class).setAction(ACT_START).putExtra(EXTRA_RACE, raceId)); } catch (Exception ignored) { } }
    static void stop(Context c) { try { c.startService(new Intent(c, GpsService.class).setAction(ACT_STOP)); } catch (Exception ignored) { } }
    static void finishNow(Context c) { if (running) try { c.startService(new Intent(c, GpsService.class).setAction(ACT_FINISH)); } catch (Exception ignored) { } }
}
