package zl.runnav.app;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Random;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 發版保護（Java 端）：用畫面算出來的計畫（setCourse 的 JSON），把每個賽事包「假裝跑一遍」。
 *
 *   照計畫配速沿路線前進，每秒產生一個 GPS 點（加 ±8 m 雜訊）
 *     → 交給背景服務同一個 Tracker 對位
 *     → 檢查：對位誤差、有沒有誤判「不在賽道上」、折返段有沒有跳到另一條腿、終點有沒有自動完賽
 *
 * 用法：java -cp ... zl.runnav.app.TrackerCheck course-kyoto.json course-sml.json
 */
public class TrackerCheck {
    public static void main(String[] args) throws Exception {
        int fails = 0;
        // 每場跑 6 種情境：慢／照計畫／快 × GPS 誤差 8 m／15 m（雜訊用固定種子，每次結果一樣）
        double[][] cases = {{1, 8, 42}, {1.25, 8, 7}, {0.8, 8, 11}, {1, 15, 3}, {1.25, 15, 5}, {0.8, 15, 9}};
        for (String f : args) { String js = Files.readString(Path.of(f)); fails += checkZones(js); fails += checkCustom(js); fails += checkTurns(js); for (double[] c : cases) fails += check(js, c[0], c[1], (long) c[2]); }
        if (fails > 0) { System.out.println("❌ Java 對位檢查失敗 " + fails + " 項"); System.exit(1); }
        System.out.println("✅ Java 對位檢查全部通過");
    }

    static int checkTurns(String js) {
        Course C = Course.parse(js);
        if (!C.ok || C.R == null) return 0;
        Route R = C.R;
        int fails = 0;
        if ("tunghai-4k-2027".equals(C.id)) {
            int count = 0;
            double s = 0;
            while (s < R.TOTAL - 15) {
                Route.Turn t = R.nextTurn(s);
                if (t == null) break;
                if (Math.abs(t.deg) < 48.0) {
                    System.out.println("[" + C.id + "] ❌ nextTurn 不應回傳 <48° 微彎: " + t.deg + "° @" + t.turnS);
                    fails++;
                }
                count++;
                s = Math.max(t.endS + 20, t.turnS + 32);
            }
            if (count != 8) {
                System.out.println("[" + C.id + "] ❌ 預期 8 個 >=48° 真實轉彎，實為 " + count);
                fails++;
            }
            Route.Turn after540 = R.nextTurn(540);
            if (after540 == null || after540.turnS < 800) {
                System.out.println("[" + C.id + "] ❌ 600m -33.3° 微彎應被排除，但 nextTurn(540) 回傳: " + (after540 == null ? "null" : (after540.turnS + "m " + after540.deg + "°")));
                fails++;
            }
            if (fails == 0) System.out.println("[" + C.id + " 轉彎偵測] 8 個 >=48° 真實轉彎、排除 600m 微彎 ✅");
        } else if ("prac_tunghai-4k-2027".equals(C.id)) {
            Route.Turn seam = R.nextTurn(4150, true, 1950, false);
            if (seam == null || Math.abs(seam.deg) < 48.0 || seam.distM <= 0) {
                System.out.println("[" + C.id + "] ❌ 環形練習跨接縫轉彎偵測失敗: " + (seam == null ? "null" : (seam.turnS + "m " + seam.deg + "° d=" + seam.distM)));
                fails++;
            } else {
                System.out.println("[" + C.id + " 跨接縫轉彎] nextTurn(4150) → " + seam.dirWord + " @" + Math.round(seam.turnS) + "m d=" + Math.round(seam.distM) + "m ✅");
            }
        }
        return fails;
    }

    static int checkCustom(String js) {
        Course C = Course.parse(js);
        if (!C.custom) return 0;
        String id = C.id;
        int fails = 0;
        if (!C.ok || C.offWarnM != 50 || C.cutKm.length != 0 || Math.abs(C.deadlineMin(1.0) - C.limit) > 1e-6 || Math.abs(C.cutLineKm(10.0) - C.totalKm()) > 1e-6) {
            System.out.println("[" + id + "] ❌ 自訂路線欄位/無關門檢查失敗");
            return 1;
        }
        if ((id.startsWith("prac_tunghai") || id.startsWith("prac_kyoto")) && C.aidKm.length == 0) {
            System.out.println("[" + id + "] ❌ 練習模式應保留水站播報資料");
            return 1;
        }
        // 中途切入測試：閉環路線模擬從中段（如東海 1.95K 路思義教堂）起跑，必須無縫跨過 TOTAL→0 繞滿一圈回到 entryS 才完賽
        Route R = C.R;
        long t0 = 1_000_000_000_000L;
        if (!"prac_kyoto-2027".equals(id)) {
            if (R.isLoop()) {
                Tracker T = new Tracker(C, 0);
                double sStart = Math.round(0.464 * R.TOTAL);
                double[] pStart = lonlat(R, sStart);
                int r0 = T.fix(t0, pStart[0], pStart[1], 8, 0.1);
                if (r0 != Tracker.OK || !T.loopWrap || Math.abs(T.entryS - sStart) >= 50) {
                    System.out.println("[" + id + "] ❌ 環形中途切入初始化失敗: r=" + r0 + " loopWrap=" + T.loopWrap + " entryS=" + T.entryS + " sStart=" + sStart);
                    fails++;
                }
                double prevRunS = T.runS;
                boolean earlyFin = false, didWrap = false, finBack = false;
                long ts = t0;
                // 第一段：sStart -> TOTAL（不可提前完賽）
                for (double s = sStart + 20; s <= R.TOTAL + 1; s += 20) {
                    ts += 5000;
                    double[] p = lonlat(R, Math.min(R.TOTAL, s));
                    int r = T.fix(ts, p[0], p[1], 8, (ts - t0) / 60000.0);
                    if (r == Tracker.OK) {
                        if (T.runS < prevRunS - 1) { System.out.println("[" + id + "] ❌ 跨接縫前 runS 倒退: " + prevRunS + " -> " + T.runS); fails++; break; }
                        prevRunS = T.runS;
                        if (T.atFinish()) { earlyFin = true; break; }
                    }
                }
                if (earlyFin) { System.out.println("[" + id + "] ❌ 環形中途切入於 TOTAL 提前誤判完賽"); fails++; }
                // 第二段：0 -> sStart（應觸發 wrapped=true，runS 單調遞增，回到 entryS 才完賽）
                for (double s = 20; s <= sStart + 40; s += 20) {
                    ts += 5000;
                    double[] p = lonlat(R, Math.min(R.TOTAL, s));
                    int r = T.fix(ts, p[0], p[1], 8, (ts - t0) / 60000.0);
                    if (r == Tracker.OK) {
                        if (T.wrapped) didWrap = true;
                        if (T.runS < prevRunS - 1) { System.out.println("[" + id + "] ❌ 跨接縫後 runS 倒退: " + prevRunS + " -> " + T.runS); fails++; break; }
                        prevRunS = T.runS;
                        if (T.atFinish()) {
                            if (!T.wrapped || T.runS < C.finFrac * R.TOTAL) {
                                System.out.println("[" + id + "] ❌ 環形完賽條件不足: wrapped=" + T.wrapped + " runS=" + T.runS);
                                fails++;
                            } else {
                                finBack = true;
                            }
                            break;
                        }
                    }
                }
                if (!didWrap) { System.out.println("[" + id + "] ❌ 環形練習未觸發 wrapped=true"); fails++; }
                if (!finBack) { System.out.println("[" + id + "] ❌ 環形練習繞回切入點未觸發完賽 (curS=" + T.curS + " runS=" + T.runS + " wrapped=" + T.wrapped + ")"); fails++; }
            } else {
                Tracker T = new Tracker(C, 0);
                double sMid = 0.5 * R.TOTAL;
                double[] pMid = lonlat(R, sMid);
                int r0 = T.fix(t0, pMid[0], pMid[1], 8, 0.1);
                if (r0 != Tracker.OK || Math.abs(T.curS - sMid) >= 50) {
                    System.out.println("[" + id + "] ❌ 中途切入失敗: r=" + r0 + " curS=" + T.curS + " sMid=" + sMid);
                    fails++;
                }
                boolean fin = false;
                long ts = t0;
                for (double s = sMid + 20; s <= R.TOTAL + 1; s += 20) {
                    ts += 5000;
                    double[] p = lonlat(R, Math.min(R.TOTAL, s));
                    int r = T.fix(ts, p[0], p[1], 8, (ts - t0) / 60000.0);
                    if (r == Tracker.OK && T.atFinish()) { fin = true; break; }
                }
                if (!fin) { System.out.println("[" + id + "] ❌ 中途切入後跑到終點未觸發自動完賽"); fails++; }
            }
        }

        // >50m 偏離偵測與回到 30m 內測試（在第一段中點處垂直偏移）
        Tracker T2 = new Tracker(C, 0);
        double sRef = Math.min(400.0, 0.125 * R.TOTAL);
        double[] pA = lonlat(R, sRef), pB = lonlat(R, sRef + 20);
        double dx = (pB[0] - pA[0]) * R.CX * 111320, dy = (pB[1] - pA[1]) * 110574;
        double len = Math.max(1e-6, Math.hypot(dx, dy));
        double nx = -dy / len, ny = dx / len;
        T2.fix(t0, pA[0], pA[1], 8, 0.1);
        int rOff = T2.fix(t0 + 5000, pA[0] + (65 * nx) / (R.CX * 111320), pA[1] + (65 * ny) / 110574, 8, 0.2);
        if (rOff != Tracker.OK || !(T2.dev > 50 && T2.dev < 85)) {
            System.out.println("[" + id + "] ❌ 65m 偏離偵測失敗: r=" + rOff + " dev=" + T2.dev);
            fails++;
        }
        int rBack = T2.fix(t0 + 10000, pA[0] + (15 * nx) / (R.CX * 111320), pA[1] + (15 * ny) / 110574, 8, 0.3);
        if (rBack != Tracker.OK || !(T2.dev <= 30)) {
            System.out.println("[" + id + "] ❌ 15m 回到路線偵測失敗: r=" + rBack + " dev=" + T2.dev);
            fails++;
        }
        if (fails == 0) System.out.println("[" + id + " 自訂路線] " + (R.isLoop() ? "環形中途繞圈" : "中途切入") + "、完賽與 >50m 偏離偵測 ✅");
        return fails;
    }

    static int checkZones(String js) {
        try {
            JSONObject o0 = new JSONObject(js);
            o0.remove("plan2"); o0.remove("target2");
            Course cNo = Course.parse(o0.toString());
            if (!cNo.ok || cNo.hasRange()) { System.out.println("[" + cNo.id + "] ❌ 拿掉 plan2 後應仍為 ok 且無區間"); return 1; }
            JSONObject o1 = new JSONObject(js);
            if (!o1.has("plan2")) {
                int tgt = o1.optInt("target", 330);
                o1.put("target2", tgt + 5);
                JSONArray p1 = o1.getJSONArray("plan"), p2 = new JSONArray();
                for (int i = 0; i < p1.length(); i++) p2.put(Math.round(p1.getDouble(i) * 1.05 * 100.0) / 100.0);
                o1.put("plan2", p2);
            }
            Course cR = Course.parse(o1.toString());
            if (!cR.ok || !cR.hasRange()) { System.out.println("[" + cR.id + "] ❌ 有 plan2 應有目標區間"); return 1; }
            double km = Math.min(10.0, cR.totalKm() * 0.5), a = cR.planMin(km), b = cR.plan2Min(km);
            String z1 = cR.zone(km, a - 1.0).z, z2 = cR.zone(km, (a + b) / 2.0).z, z3 = cR.zone(km, b + 1.0).z;
            if (!"ahead".equals(z1) || !"in".equals(z2) || !"behind".equals(z3)) {
                System.out.println("[" + cR.id + "] ❌ zone() 判定失敗: " + z1 + "/" + z2 + "/" + z3); return 1;
            }
            return 0;
        } catch (Exception e) { System.out.println("❌ checkZones 例外: " + e); return 1; }
    }

    static double[] lonlat(Route R, double s) {
        double f = Math.max(0, Math.min(R.TOTAL, s)) / R.STEP; int i = Math.min(R.N - 2, (int) Math.floor(f)); double t = f - i;
        double x = R.PX[i] + (R.PX[i + 1] - R.PX[i]) * t, y = R.PY[i] + (R.PY[i + 1] - R.PY[i]) * t;
        return new double[]{x / (R.CX * 111320) + R.LON0, y / 110574 + R.LAT0};
    }

    static int check(String json, double slow, double sigma, long seed) {
        Course C = Course.parse(json);
        String id = C.id;
        if (!C.ok) { System.out.println("[" + id + "] ❌ course JSON 解析失敗"); return 1; }
        Route R = C.R;
        Tracker T = new Tracker(C, 0);
        Random rnd = new Random(seed);
        long t0 = 1_000_000_000_000L;
        int n = 0, ok = 0, off = 0, within50 = 0, back = 0; double maxErr = 0, finishAt = -1, prevS = 0;
        double total = C.planTotal() * 60 * slow, nx = 0, ny = 0, worstAt = 0;
        for (int sec = 0; sec <= total + 120; sec++) {
            double el = sec / 60.0, sTrue = Math.min(R.TOTAL, C.planKm(el / slow) * 1000);
            double[] p = lonlat(R, sTrue);
            // GPS 誤差會「慢慢飄」而不是每秒亂跳：用 AR(1) 雜訊，標準差約 8 m
            nx = 0.95 * nx + 0.312 * sigma * rnd.nextGaussian(); ny = 0.95 * ny + 0.312 * sigma * rnd.nextGaussian();
            double lon = p[0] + nx / (R.CX * 111320), lat = p[1] + ny / 110574;
            int r = T.fix(t0 + sec * 1000L, lon, lat, sigma, el);
            n++;
            if (r == Tracker.OFF) off++;
            if (r == Tracker.OK) {
                ok++;
                double e = Math.abs(T.curS - sTrue); if (e > maxErr) { maxErr = e; worstAt = sTrue; } if (e <= 50) within50++;
                if (T.curS < prevS - 1) back++;
                prevS = T.curS;
                if (finishAt < 0 && T.atFinish()) finishAt = sTrue;
            }
        }
        // 完賽後在終點旁邊 60 m 處休息：不能被當成「不在賽道上」
        double[] fp = lonlat(R, R.TOTAL);
        int restOff = 0;
        for (int sec = 0; sec < 300; sec++) {
            int r = T.fix(t0 + (long) (total + 200 + sec) * 1000L, fp[0] + 60 / (R.CX * 111320), fp[1], 8, (total + 200 + sec) / 60);
            if (r == Tracker.OFF) restOff++;
        }
        int fails = 0;
        StringBuilder sb = new StringBuilder();
        double pct = 100.0 * within50 / Math.max(1, ok);
        sb.append(String.format("[%s 配速×%.2f、誤差 %.0f m] %d 點、對到 %d 點；誤差 ≤50 m 的比例 %.1f%%、最大誤差 %.0f m；不在賽道上 %d 次；倒退 %d 次；",
            id, slow, sigma, n, ok, pct, maxErr, off, back));
        if (pct < 98) { fails++; sb.append("❌誤差太大 "); }
        double lim = sigma > 10 ? 300 : 150;    // GPS 很差（15 m）時，山路之字彎偶爾會短暫對到隔壁那一彎，容許到 300 m
        if (maxErr > lim) { fails++; sb.append(String.format("❌有跳到別段（最大誤差>%.0f m，在 %.2fK）", lim, worstAt / 1000)); }
        if (off > 0) { fails++; sb.append("❌誤判不在賽道上 "); }
        if (finishAt < 0) { fails++; sb.append("❌終點沒有自動完賽 "); }
        else {
            sb.append(String.format("在 %.0f m 判定完賽（全程 %.0f m）；", finishAt, R.TOTAL));
            if (finishAt < C.finFrac * R.TOTAL) { fails++; sb.append("❌太早判定完賽 "); }
        }
        if (restOff > 0) { fails++; sb.append("❌終點旁休息被判不在賽道上 "); }
        System.out.println(sb + (fails == 0 ? " ✅" : ""));
        return fails;
    }
}
