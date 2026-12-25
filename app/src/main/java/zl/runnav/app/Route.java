package zl.runnav.app;

/**
 * 一場賽事的路線幾何：海拔、坡度、GPS 對位。與 assets/index.html 的 JS 同一套算法。
 * 路線資料來自賽事包的 route.json（由畫面透過 setCourse 一起傳進來），不再寫死在程式裡。
 */
final class Route {
    final int N;
    final double TOTAL, STEP;
    final double LAT0, LON0, CX;
    final double[] PX, PY, ES, ES3;

    Route(double[] lat, double[] lon, double[] elev, double total, double lat0, double lon0) {
        N = elev.length; TOTAL = total; STEP = total / (N - 1);
        LAT0 = lat0; LON0 = lon0; CX = Math.cos(Math.toRadians(LAT0));
        PX = new double[N]; PY = new double[N]; ES = new double[N]; ES3 = new double[N];
        for (int i = 0; i < N; i++) { PX[i] = toX(lon[i]); PY[i] = toY(lat[i]); }
        for (int i = 0; i < N; i++) {
            double s = 0; for (int k = -2; k <= 2; k++) s += elev[Math.max(0, Math.min(N - 1, i + k))]; ES[i] = s / 5;
            ES3[i] = (elev[Math.max(0, i - 1)] + elev[i] + elev[Math.min(N - 1, i + 1)]) / 3;
        }
    }
    double toX(double lon) { return (lon - LON0) * CX * 111320; }
    double toY(double lat) { return (lat - LAT0) * 110574; }

    double interp(double[] a, double s) {
        s = Math.max(0, Math.min(TOTAL, s));
        double f = s / STEP; int i = Math.min(N - 2, (int) Math.floor(f)); double t = f - i;
        return a[i] + (a[i + 1] - a[i]) * t;
    }
    double elev(double s) { return interp(ES, s); }
    double elev3(double s) { return interp(ES3, s); }
    double grade(double s) {
        double a = Math.max(0, s - 150), b = Math.min(TOTAL, s + 150);
        return (elev(b) - elev(a)) / (b - a) * 100;
    }
    static String gradeWord(double g) { return g >= 7 ? "陡上" : g >= 4 ? "上坡" : g >= 2 ? "緩上" : g <= -7 ? "陡下" : g <= -4 ? "下坡" : g <= -2 ? "緩下" : "平路"; }
    /** 平面座標 (x,y) 到終點的直線距離（公尺），完賽判定用 */
    double distToFinish(double x, double y) { return Math.hypot(x - PX[N - 1], y - PY[N - 1]); }
    boolean isLoop() { return N >= 3 && Math.hypot(PX[N - 1] - PX[0], PY[N - 1] - PY[0]) <= 250.0; }
    double distToPoint(double x, double y, double sTarget) {
        double[] p = ptAt(sTarget);
        return Math.hypot(x - p[0], y - p[1]);
    }

    /** 路線轉彎點資訊（供 GpsService 提前 50m/10m 語音導航，僅保留 ≥48° 真實轉彎並排除微彎） */
    static final class Turn {
        final String kind;     // left | right | sharp_left | sharp_right | uturn | finish
        final String dirWord;  // 左轉 | 右轉 | 大左轉 | 大右轉 | 迴轉 | 抵達終點
        final double turnS;    // 轉彎所在里程 (m)
        final double endS;     // 同一彎道群組結束里程 (m)
        final double distM;    // 距目前位置的距離 (m)
        final double deg;      // 轉向角 (+左 / -右)
        Turn(String kind, String dirWord, double turnS, double endS, double distM, double deg) {
            this.kind = kind; this.dirWord = dirWord; this.turnS = turnS; this.endS = endS; this.distM = distM; this.deg = deg;
        }
    }

    double[] ptAt(double s) {
        double sc = Math.max(0, Math.min(TOTAL, s));
        double f = sc / STEP;
        int i = Math.min(N - 2, (int) Math.floor(f));
        double t = f - i;
        return new double[]{PX[i] + (PX[i + 1] - PX[i]) * t, PY[i] + (PY[i + 1] - PY[i]) * t};
    }

    private double vertexDeg(int i, double arm) {
        double si = i * STEP;
        if (si < 15 || si > TOTAL - 15) return 0;
        double sIn = Math.max(0, si - arm), sOut = Math.min(TOTAL, si + arm);
        if (si - sIn < 10 || sOut - si < 10) return 0;
        double[] p0 = ptAt(sIn), p1 = ptAt(sOut);
        double v1x = PX[i] - p0[0], v1y = PY[i] - p0[1];
        double v2x = p1[0] - PX[i], v2y = p1[1] - PY[i];
        if (Math.hypot(v1x, v1y) < 2 || Math.hypot(v2x, v2y) < 2) return 0;
        return Math.toDegrees(Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y));
    }

    private Turn makeTurn(double peakDeg, double turnS, double endS, double distM) {
        double absDeg = Math.abs(peakDeg);
        String kind, word;
        if (absDeg >= 135) { kind = "uturn"; word = "迴轉"; }
        else if (absDeg >= 105) { kind = peakDeg > 0 ? "sharp_left" : "sharp_right"; word = peakDeg > 0 ? "大左轉" : "大右轉"; }
        else { kind = peakDeg > 0 ? "left" : "right"; word = peakDeg > 0 ? "左轉" : "右轉"; }
        return new Turn(kind, word, turnS, endS, distM, peakDeg);
    }

    private Turn findTurnInRange(double sFrom, double sTo, double distOffset) {
        double arm = Math.max(22, Math.min(40, STEP * 1.1));
        int startIdx = Math.max(1, (int) Math.ceil((sFrom + 4) / STEP));
        int endIdx = Math.min(N - 2, (int) Math.floor((sTo - 15) / STEP));
        for (int i = startIdx; i <= endIdx; i++) {
            double d0 = vertexDeg(i, arm);
            if (Math.abs(d0) < 28) continue;
            int iPeak = i, iEnd = i;
            double peakDeg = d0;
            for (int j = i + 1; j <= N - 2 && (j - i) * STEP <= 55; j++) {
                double dj = vertexDeg(j, arm);
                if (Math.abs(dj) >= 22 && dj * d0 > 0) {
                    iEnd = j;
                    if (Math.abs(dj) > Math.abs(peakDeg)) { iPeak = j; peakDeg = dj; }
                } else break;
            }
            if (Math.abs(peakDeg) < 48.0) { i = iEnd; continue; }   // 排除微彎（< 48°）
            double turnS = iPeak * STEP;
            if (turnS > sTo - 15) { i = iEnd; continue; }
            double endS = iEnd * STEP;
            double distM = distOffset + Math.max(0, turnS - sFrom);
            return makeTurn(peakDeg, turnS, endS, distM);
        }
        return null;
    }

    /** 找出 sM 前方最近的一個顯著轉彎（≥ 48°），沒有則回傳 null */
    Turn nextTurn(double sM) {
        return nextTurn(sM, false, 0, false);
    }

    /** 支援環形賽道中途切入繞圈（loopWrap=true）的轉彎偵測 */
    Turn nextTurn(double sM, boolean loopWrap, double entryS, boolean wrapped) {
        if (N < 3 || TOTAL <= 0) return null;
        double sCur = Math.max(0, Math.min(TOTAL, sM));
        if (!loopWrap || entryS <= 200) {
            Turn t = findTurnInRange(sCur, TOTAL, 0);
            if (t != null && TOTAL - sCur <= 35 && TOTAL - sCur < t.distM) return null;
            return t;
        }
        if (!wrapped) {
            Turn t = findTurnInRange(sCur, TOTAL, 0);
            if (t != null) return t;
            // 檢查起終點接縫（TOTAL → 0）是否構成 ≥48° 真實轉彎
            double arm = Math.max(22, Math.min(40, STEP * 1.1));
            double[] p0 = ptAt(TOTAL - arm), pc = ptAt(0), p1 = ptAt(arm);
            double v1x = pc[0] - p0[0], v1y = pc[1] - p0[1];
            double v2x = p1[0] - pc[0], v2y = p1[1] - pc[1];
            if (TOTAL - sCur >= 4 && Math.hypot(v1x, v1y) >= 2 && Math.hypot(v2x, v2y) >= 2) {
                double seamDeg = Math.toDegrees(Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y));
                if (Math.abs(seamDeg) >= 48.0) return makeTurn(seamDeg, 0, arm * 0.5, TOTAL - sCur);
            }
            return findTurnInRange(0, entryS, TOTAL - sCur);
        }
        Turn t = findTurnInRange(sCur, entryS, 0);
        if (t != null && entryS - sCur <= 35 && entryS - sCur < t.distM) return null;
        return t;
    }

    /**
     * 在路線片段 [i0,i1] 找「離得近、又接近預期里程 sExp」的點；回傳 {距離 m, 路線里程 m}。
     * 折返段（例如京都北山通、丸太町、今出川）去程回程只隔一條馬路，所以用預期里程（w＝每偏離 1 m 加幾分）來分辨。
     * 比賽不會往回跑：落在預期里程「後面」的點再多扣 wBack 分。短折返（例如烏丸）去回程在 GPX 上是同一條線，
     * 只靠 w 會變成平手、被雜訊拉回去程；加了 wBack 就會往前選。
     */
    double[] match(double x, double y, int i0, int i1, double sExp, double w) { return match(x, y, i0, i1, sExp, w, 0); }
    double[] match(double x, double y, int i0, int i1, double sExp, double w, double wBack) {
        double bd = 1e9, bs = 0, bsc = 1e18;
        for (int i = Math.max(0, i0); i <= Math.min(N - 2, i1); i++) {
            double ax = PX[i], ay = PY[i], dx = PX[i + 1] - ax, dy = PY[i + 1] - ay, L2 = dx * dx + dy * dy;
            double t = L2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
            double d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy)), s = (i + t) * STEP;
            double sc = d + (sExp < 0 ? 0 : w * Math.abs(s - sExp) + wBack * Math.max(0, sExp - s));
            if (sc < bsc) { bsc = sc; bd = d; bs = s; }
        }
        return new double[]{bd, bs};
    }
}
