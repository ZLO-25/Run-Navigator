(function (g) {
  'use strict';

  const PRESETS = [
    { id: 'thu', name: '東海大學（故事盃路線）', lat: 24.1774, lon: 120.6065, z: 15 },
    { id: 'tcc', name: '臺中市政府', lat: 24.1618, lon: 120.6469, z: 15 },
    { id: 'tpe', name: '臺北車站', lat: 25.0478, lon: 121.5170, z: 15 },
    { id: 'daan', name: '大安森林公園', lat: 25.0297, lon: 121.5356, z: 16 },
    { id: 'sml', name: '日月潭向山', lat: 23.8515, lon: 120.9022, z: 14 }
  ];

  // 2027 東海大學故事盃 1 圈 4.20K 路線（57 點，含大肚山東坡實測海拔 m）
  const TUNGHAI_4200_1LAP = [
    [24.179473, 120.609859, 134.6], [24.179564, 120.608781, 138.9], [24.179737, 120.607725, 143.3], [24.179454, 120.607115, 145.8],
    [24.178694, 120.607220, 145.0], [24.177707, 120.607434, 143.0], [24.176884, 120.607697, 140.2], [24.176597, 120.607694, 139.6],
    [24.175819, 120.607461, 139.2], [24.175042, 120.607183, 140.4], [24.174347, 120.606862, 142.7], [24.174661, 120.606033, 145.8],
    [24.174955, 120.605225, 149.1], [24.175495, 120.604489, 152.3], [24.176034, 120.603841, 155.8], [24.176264, 120.603304, 158.9],
    [24.176435, 120.602405, 163.7], [24.176748, 120.601824, 167.5], [24.176920, 120.600881, 172.9], [24.177154, 120.599849, 179.1],
    [24.177341, 120.599581, 180.9], [24.177586, 120.599740, 180.5], [24.178097, 120.599948, 180.1], [24.178670, 120.600156, 179.5],
    [24.179202, 120.600364, 178.7], [24.178930, 120.600991, 175.2], [24.178576, 120.601708, 171.1], [24.178262, 120.602379, 167.4],
    [24.177989, 120.603232, 162.8], [24.177692, 120.604218, 157.5], [24.177459, 120.605273, 152.1], [24.178175, 120.605482, 152.2],
    [24.178748, 120.605690, 151.8], [24.179075, 120.605851, 151.2], [24.179072, 120.606256, 149.4], [24.179232, 120.606663, 147.7],
    [24.179515, 120.607115, 145.8], [24.179819, 120.607703, 143.4], [24.179687, 120.608782, 138.9], [24.179534, 120.609860, 134.6],
    [24.179424, 120.610804, 131.0], [24.179335, 120.611612, 128.0], [24.179392, 120.612221, 125.9], [24.179593, 120.612718, 124.3],
    [24.179918, 120.613081, 123.2], [24.180429, 120.613355, 122.5], [24.179629, 120.613280, 122.4], [24.178932, 120.613206, 122.4],
    [24.178522, 120.613112, 122.5], [24.178217, 120.612884, 123.0], [24.178076, 120.612477, 124.2], [24.178081, 120.611960, 126.0],
    [24.178168, 120.611241, 128.6], [24.178258, 120.610343, 132.0], [24.178324, 120.609736, 134.4], [24.178919, 120.609809, 134.5],
    [24.179473, 120.609859, 134.6]
  ];

  const TUNGHAI_TEMPLATES = {
    '4k': { id: 'custom_tunghai_4k', name: '東海故事盃 4.2K（單圈練習）', laps: 1, targetMin: 28 },
    '8k': { id: 'custom_tunghai_8k', name: '東海故事盃 8.4K（2圈練習）', laps: 2, targetMin: 56 },
    '21k': { id: 'custom_tunghai_21k', name: '東海故事盃 21K（5圈模擬）', laps: 5, targetMin: 140 }
  };

  function buildTunghaiWaypoints(laps) {
    const n = Math.max(1, Math.round(Number(laps) || 1));
    const pts = TUNGHAI_4200_1LAP.map(p => p.slice());
    for (let l = 1; l < n; l++) {
      for (let i = 1; i < TUNGHAI_4200_1LAP.length; i++) pts.push(TUNGHAI_4200_1LAP[i].slice());
    }
    return pts;
  }

  const STORE_KEY = 'rn_custom_routes';
  const SEED_VERSION = 'tunghai_v1';
  const RACE_PREF_KEYS = ['target', 'target2', 'delay', 'start', 'splits', 'finished', 'raceBpm', 'cycle', 'pos', 'posT', 'entryS'];
  const SELFTEST_FIXTURE = {
    id: 'custom_selftest',
    name: '東海大學測試路線',
    targetMin: 20,
    waypoints: [
      [24.1820, 120.6000],
      [24.1892, 120.6000],
      [24.1892, 120.6080],
      [24.1820, 120.6080],
      [24.1820, 120.6000]
    ],
    createdAt: 1700000000000,
    updatedAt: 1700000000000
  };

  let _memStore = {};

  const p2 = n => String(n).padStart(2, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function isNative() {
    return !!(g.Android && g.Android.getCustomRoutes);
  }
  function isSelftest() {
    try { return new URLSearchParams(g.location.hash.slice(1)).has('selftest'); } catch (e) { return false; }
  }

  // ---------- 幾何與等距重採樣 ----------
  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = Math.PI / 180;
    const dLat = (lat2 - lat1) * toRad;
    const dLon = (lon2 - lon1) * toRad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * (Math.sin(dLon / 2) ** 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function polylineLength(pts) {
    if (!Array.isArray(pts) || pts.length < 2) return 0;
    let sum = 0;
    for (let i = 1; i < pts.length; i++) sum += haversine(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    return sum;
  }

  function resamplePolyline(rawPts) {
    if (!Array.isArray(rawPts) || rawPts.length < 2) return null;
    const hasElev = rawPts.every(p => Array.isArray(p) && p.length >= 3 && Number.isFinite(Number(p[2])));
    const take = p => hasElev ? [p[0], p[1], Number(p[2])] : [p[0], p[1]];
    const pts = [take(rawPts[0])];
    for (let i = 1; i < rawPts.length - 1; i++) {
      const prev = pts[pts.length - 1], cur = rawPts[i];
      if (haversine(prev[0], prev[1], cur[0], cur[1]) >= 2) pts.push(take(cur));
    }
    const last = rawPts[rawPts.length - 1];
    if (haversine(pts[pts.length - 1][0], pts[pts.length - 1][1], last[0], last[1]) >= 2 || pts.length === 1) {
      pts.push(take(last));
    } else if (pts.length > 1) {
      pts[pts.length - 1] = take(last);
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + haversine(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
    const rawTotal = cum[cum.length - 1];
    const total_m = Math.round(rawTotal);
    if (total_m < 10) return null;
    const N = Math.max(21, Math.min(1201, Math.round(total_m / 30) + 1));
    const lat = new Array(N), lon = new Array(N), elev = new Array(N);
    let seg = 0;
    for (let i = 0; i < N; i++) {
      const d = i === N - 1 ? rawTotal : (i / (N - 1)) * rawTotal;
      while (seg < cum.length - 2 && cum[seg + 1] < d) seg++;
      const d0 = cum[seg], d1 = cum[seg + 1], span = d1 - d0;
      const t = span > 0 ? Math.max(0, Math.min(1, (d - d0) / span)) : 0;
      lat[i] = Math.round((pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * t) * 1e6) / 1e6;
      lon[i] = Math.round((pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * t) * 1e6) / 1e6;
      elev[i] = hasElev ? Math.round((pts[seg][2] + (pts[seg + 1][2] - pts[seg][2]) * t) * 10) / 10 : 0;
    }
    return { total_m, lat, lon, elev };
  }

  function localTzStr() {
    const offMin = -new Date().getTimezoneOffset();
    const sign = offMin >= 0 ? '+' : '-';
    const abs = Math.abs(offMin);
    return sign + p2(Math.floor(abs / 60)) + ':' + p2(abs % 60);
  }

  function buildRace(rec) {
    if (!rec || !Array.isArray(rec.waypoints) || rec.waypoints.length < 2) return null;
    const route = resamplePolyline(rec.waypoints);
    if (!route) return null;
    const distance_m = route.total_m;
    const totalKm = Math.round(distance_m) / 1000;
    const endKm = Math.round(totalKm * 1000) / 1000;
    const targetMin = Math.max(1, Math.round(Number(rec.targetMin) || Math.max(5, totalKm * 6.5)));

    // 目標選項：約 3:30/km 到 10:00/km，步距 1 分（<3K）或 5 分，取中心最多 11 個並必定含 targetMin
    const stepOpt = totalKm < 3 ? 1 : 5;
    const minOpt = Math.max(1, Math.floor(totalKm * 3.5 / stepOpt) * stepOpt);
    const maxOpt = Math.max(minOpt + stepOpt, Math.ceil(totalKm * 10 / stepOpt) * stepOpt);
    const allOpts = [];
    for (let v = minOpt; v <= maxOpt; v += stepOpt) allOpts.push(v);
    if (!allOpts.includes(targetMin)) allOpts.push(targetMin);
    allOpts.sort((a, b) => a - b);
    let picked = allOpts;
    if (allOpts.length > 11) {
      const idx = allOpts.indexOf(targetMin);
      const start = Math.max(0, Math.min(allOpts.length - 11, idx - 5));
      picked = allOpts.slice(start, start + 11);
    }

    const stepKm = totalKm <= 6 ? 1 : totalKm <= 15 ? 2 : 5;
    const landmarks = [{ n: '起', name: '起點', km: 0, note: '自訂路線起點。' }];
    let lmIdx = 1;
    for (let k = stepKm; k < endKm - 0.15; k += stepKm) {
      const kmR = Math.round(k * 100) / 100;
      landmarks.push({ n: String(lmIdx++), name: kmR + 'K', km: kmR, note: '自訂路線 ' + kmR + ' 公里處。' });
    }
    landmarks.push({ n: '終', name: '終點', km: endKm, note: '自訂路線終點。' });

    const secStep = totalKm <= 2 ? endKm : totalKm <= 10 ? 2 : 5;
    const sections = [];
    let a = 0;
    while (a < endKm - 1e-6) {
      let b = (endKm - a <= secStep + 0.5) ? endKm : Math.round((a + secStep) * 100) / 100;
      if (b <= a) b = endKm;
      sections.push({
        a,
        b,
        from: a === 0 ? '起點' : (Math.round(a * 10) / 10) + 'K',
        to: Math.abs(b - endKm) < 1e-6 ? '終點' : (Math.round(b * 10) / 10) + 'K',
        terr: '自訂練習路線',
        act: '照目標配速穩定前進'
      });
      a = b;
    }
    if (!sections.length) {
      sections.push({ a: 0, b: Math.max(0.01, endKm), from: '起點', to: '終點', terr: '自訂練習路線', act: '照目標配速穩定前進' });
    }

    const name = String(rec.name || '自訂路線').trim() || '自訂路線';
    return {
      id: rec.id,
      name,
      short: name.length > 10 ? name.slice(0, 10) : name,
      distance_m,
      start_name: '起點',
      finish_name: '終點',
      time: {
        tz: 'local',
        tz_label: '當地時間',
        tz_short: '當地',
        gun: '2020-01-01T06:00:00' + localTzStr(),
        limit_min: Math.max(1440, targetMin * 3)
      },
      params: {
        target: { default: targetMin, options: picked.map(v => ({ v })) },
        delay: { default: 0, options: [{ v: 0, label: '0 分（立即起跑）' }], note: '' }
      },
      landmarks,
      sections,
      cutoffs: [],
      aid: { labels: { w: '水' }, say: { w: '水' }, legend: [], stations: [] },
      gels: [],
      plan: { model: 'grade', adjust: [], fatigue: null, tight_hint: '' },
      finish: {
        radius_m: Math.min(100, Math.max(20, Math.round(distance_m * 0.012))),
        min_frac: distance_m >= 10000 ? 0.98 : 0.96
      },
      text: {
        tips_title: '練習提醒',
        tips: [
          '自訂練習路線無關門限制，按「開始定位」立即從 0:00 計時。',
          '偏離路線超過 50 公尺會語音提醒，回到 30 公尺內解除。',
          '可從路線中途切入，App 會從切入點對照計畫配速。'
        ]
      },
      route,
      custom: true,
      offWarnM: 50,
      waypoints: rec.waypoints.map(p => [p[0], p[1]]),
      createdAt: rec.createdAt || Date.now(),
      updatedAt: rec.updatedAt || Date.now()
    };
  }

  // ---------- 儲存層（APK + 網頁版 + &selftest 完全隔離） ----------
  function readWebMap() {
    try {
      const raw = g.localStorage.getItem(STORE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const m = {};
        for (const r of parsed) if (r && r.id) m[r.id] = r;
        return m;
      }
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) { return {}; }
  }

  function writeWebMap(map) {
    try { g.localStorage.setItem(STORE_KEY, JSON.stringify(map)); } catch (e) { }
  }

  function sortRecords(arr) {
    return arr.slice().sort((a, b) => ((b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)));
  }

  function listRecordsRaw() {
    if (isSelftest()) return sortRecords(Object.values(_memStore));
    if (isNative()) {
      try {
        const arr = JSON.parse(g.Android.getCustomRoutes() || '[]');
        return Array.isArray(arr) ? sortRecords(arr) : [];
      } catch (e) { return []; }
    }
    return sortRecords(Object.values(readWebMap()));
  }

  function getRecordRaw(id) {
    if (!id) return null;
    if (isSelftest()) return _memStore[id] || null;
    if (isNative()) {
      try {
        const s = g.Android.getCustomRoute(id);
        return s ? JSON.parse(s) : null;
      } catch (e) { return null; }
    }
    return readWebMap()[id] || null;
  }

  function getSeedMarker() {
    if (isSelftest()) return SEED_VERSION;
    if (isNative()) {
      try { return JSON.parse(g.Android.getPrefs('_') || '{}').cseed || ''; } catch (e) { return ''; }
    }
    try { return g.localStorage.getItem('rn_cseed') || ''; } catch (e) { return ''; }
  }

  function setSeedMarker(val) {
    if (isSelftest()) return;
    if (isNative()) {
      if (g.Android && g.Android.setPref) g.Android.setPref('_', 'cseed', val);
    } else {
      try { g.localStorage.setItem('rn_cseed', val); } catch (e) { }
    }
  }

  function ensureSeeded() {
    if (isSelftest()) return;
    if (getSeedMarker() === SEED_VERSION) return;
    const cur = listRecordsRaw();
    if (!cur.some(r => r && r.id === 'custom_tunghai_4k')) {
      const t = TUNGHAI_TEMPLATES['4k'];
      saveRecord({
        id: t.id,
        name: t.name,
        targetMin: t.targetMin,
        waypoints: buildTunghaiWaypoints(t.laps),
        createdAt: 1730000000000,
        updatedAt: 1730000000000
      });
    }
    setSeedMarker(SEED_VERSION);
  }

  function listRecords() {
    if (isSelftest()) return sortRecords(Object.values(_memStore));
    ensureSeeded();
    return listRecordsRaw();
  }

  function getRecord(id) {
    if (!id) return null;
    if (isSelftest()) {
      if (id === 'custom_selftest' && !_memStore[id]) return JSON.parse(JSON.stringify(SELFTEST_FIXTURE));
      if (id === 'custom_tunghai_4k' && !_memStore[id]) {
        const t = TUNGHAI_TEMPLATES['4k'];
        return {
          id: t.id,
          name: t.name,
          targetMin: t.targetMin,
          waypoints: buildTunghaiWaypoints(t.laps),
          createdAt: 1730000000000,
          updatedAt: 1730000000000
        };
      }
      return _memStore[id] || null;
    }
    if (id === 'custom_tunghai_4k' && getSeedMarker() !== SEED_VERSION) ensureSeeded();
    return getRecordRaw(id);
  }

  function getRace(id) {
    const rec = getRecord(id);
    return rec ? buildRace(rec) : null;
  }

  function saveRecord(rec) {
    if (!rec || !Array.isArray(rec.waypoints) || rec.waypoints.length < 2) return null;
    const len = polylineLength(rec.waypoints);
    if (len < 50) return null;
    const now = Date.now();
    const id = rec.id && /^custom_[a-zA-Z0-9_-]{1,60}$/.test(rec.id)
      ? rec.id
      : ('custom_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6));
    const existing = getRecordRaw(id);
    const clean = {
      id,
      name: String(rec.name || '').trim() || ('自訂路線 ' + (len / 1000).toFixed(1) + 'K'),
      targetMin: Math.max(1, Math.min(1440, Math.round(Number(rec.targetMin) || Math.max(5, len / 1000 * 6.5)))),
      waypoints: rec.waypoints.map(p => {
        const la = Math.round(p[0] * 1e6) / 1e6, lo = Math.round(p[1] * 1e6) / 1e6;
        return (Array.isArray(p) && p.length >= 3 && Number.isFinite(Number(p[2])))
          ? [la, lo, Math.round(Number(p[2]) * 10) / 10]
          : [la, lo];
      }),
      createdAt: (existing && existing.createdAt) || rec.createdAt || now,
      updatedAt: (!existing && rec.updatedAt != null) ? rec.updatedAt : now
    };
    if (isSelftest()) {
      _memStore[id] = clean;
      return clean;
    }
    if (isNative()) {
      const res = g.Android.saveCustomRoute(id, JSON.stringify(clean));
      return res === 'ok' ? clean : null;
    }
    const m = readWebMap();
    m[id] = clean;
    writeWebMap(m);
    return clean;
  }

  function loadTunghaiTemplate(key) {
    const t = TUNGHAI_TEMPLATES[key];
    if (!t) return null;
    const prev = getRecordRaw(t.id);
    const saved = saveRecord({
      id: t.id,
      name: t.name,
      targetMin: t.targetMin,
      waypoints: buildTunghaiWaypoints(t.laps)
    });
    if (!saved) return null;
    setSeedMarker(SEED_VERSION);
    if (!isSelftest()) {
      const geomChanged = !prev || JSON.stringify(prev.waypoints) !== JSON.stringify(saved.waypoints);
      if (isNative() && g.Android) {
        if (g.Android.setPref) {
          g.Android.setPref(saved.id, 'target', String(t.targetMin));
          g.Android.setPref(saved.id, 'target2', '0');
        }
        if (geomChanged && g.Android.setStart) g.Android.setStart(saved.id, 0);
      } else {
        try {
          g.localStorage.setItem('rn_' + saved.id + '.target', String(t.targetMin));
          g.localStorage.removeItem('rn_' + saved.id + '.target2');
          if (geomChanged) {
            for (const k of ['start', 'splits', 'finished', 'pos', 'posT', 'entryS', 'course']) {
              g.localStorage.removeItem('rn_' + saved.id + '.' + k);
            }
          }
        } catch (e) { }
      }
    }
    return saved;
  }

  function deleteRecord(id) {
    if (!id) return;
    if (isSelftest()) { delete _memStore[id]; return; }
    if (isNative()) { g.Android.deleteCustomRoute(id); return; }
    const m = readWebMap();
    delete m[id];
    writeWebMap(m);
    for (const k of RACE_PREF_KEYS) {
      try { g.localStorage.removeItem('rn_' + id + '.' + k); } catch (e) { }
    }
  }

  // ---------- 迷你路線縮圖 SVG ----------
  function miniSvg(waypoints) {
    if (!Array.isArray(waypoints) || waypoints.length < 2) {
      return '<svg viewBox="0 0 56 44" aria-hidden="true"><path d="M8 32L22 16L36 26L48 12" fill="none" stroke="var(--ok)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const [la, lo] of waypoints) {
      if (la < minLat) minLat = la; if (la > maxLat) maxLat = la;
      if (lo < minLon) minLon = lo; if (lo > maxLon) maxLon = lo;
    }
    const cx = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
    const wDeg = Math.max(1e-5, (maxLon - minLon) * cx);
    const hDeg = Math.max(1e-5, maxLat - minLat);
    const W = 56, H = 44, pad = 6;
    const sc = Math.min((W - pad * 2) / wDeg, (H - pad * 2) / hDeg);
    const ox = (W - wDeg * sc) / 2, oy = (H - hDeg * sc) / 2;
    const toXY = ([la, lo]) => [
      Math.round((ox + (lo - minLon) * cx * sc) * 10) / 10,
      Math.round((H - oy - (la - minLat) * sc) * 10) / 10
    ];
    const pts = waypoints.map(toXY);
    const d = 'M' + pts.map(p => p[0] + ',' + p[1]).join('L');
    const s = pts[0], f = pts[pts.length - 1];
    return `<svg viewBox="0 0 56 44" aria-hidden="true">` +
      `<path d="${d}" fill="none" stroke="var(--ok)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="${s[0]}" cy="${s[1]}" r="3" fill="#3ddc97"/>` +
      `<circle cx="${f[0]}" cy="${f[1]}" r="3" fill="#ff6b5e"/>` +
      `</svg>`;
  }

  // ---------- Web Mercator 計算 ----------
  function lon2px(lon, z) { return (lon + 180) / 360 * 256 * Math.pow(2, z); }
  function lat2py(lat, z) {
    const la = Math.max(-85.05112878, Math.min(85.05112878, lat));
    const s = Math.sin(la * Math.PI / 180);
    const y = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
    return y * 256 * Math.pow(2, z);
  }
  function px2lon(px, z) { return px / (256 * Math.pow(2, z)) * 360 - 180; }
  function py2lat(py, z) {
    const n = Math.PI - 2 * Math.PI * py / (256 * Math.pow(2, z));
    return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  }

  function readThemeColors() {
    const cs = g.getComputedStyle(g.document.documentElement);
    const get = (k, fb) => (cs.getPropertyValue('--' + k) || '').trim() || fb;
    return {
      bg: get('bg', '#0b0f11'), card: get('card', '#161c1f'), btn: get('btn', '#20292e'),
      line: get('line', '#28323a'), fg: get('fg', '#f4f6f5'), sub: get('sub', '#9fb0b6'),
      ok: get('ok', '#3ddc97'), bad: get('bad', '#ff6b5e'), warn: get('warn', '#ffc24a'),
      plan: get('plan', '#c9a7ff'), aid: get('aid', '#5ab8ff')
    };
  }

  function fmtPaceMin(minPerKm) {
    if (!Number.isFinite(minPerKm) || minPerKm <= 0) return '—';
    const sec = Math.round(minPerKm * 60);
    return Math.floor(sec / 60) + ':' + p2(sec % 60);
  }

  // ---------- 共用 OSM 圖磚快取引擎（編輯器＋導航地圖共用） ----------
  const tileCache = new Map();
  const MAX_TILES = 200;
  let anyTileLoaded = false;

  function getTile(tz, tx, ty, onLoad) {
    if (isSelftest()) return null;
    const maxT = 1 << tz;
    const wx = ((tx % maxT) + maxT) % maxT;
    if (ty < 0 || ty >= maxT) return null;
    const key = tz + '/' + wx + '/' + ty;
    if (tileCache.has(key)) {
      const entry = tileCache.get(key);
      if (entry.err && g.navigator.onLine && (Date.now() - entry.ts > 10000)) {
        tileCache.delete(key);
      } else {
        if (!entry.ok && !entry.err && onLoad && !entry.cbs.includes(onLoad)) entry.cbs.push(onLoad);
        tileCache.delete(key);
        tileCache.set(key, entry);
        return entry;
      }
    }
    if (!g.navigator.onLine) return null;
    if (tileCache.size >= MAX_TILES) {
      const oldest = tileCache.keys().next().value;
      tileCache.delete(oldest);
    }
    const img = new g.Image();
    const entry = { img, ok: false, err: false, ts: Date.now(), cbs: onLoad ? [onLoad] : [] };
    img.onload = () => {
      entry.ok = true;
      anyTileLoaded = true;
      const list = entry.cbs.slice();
      entry.cbs.length = 0;
      for (const fn of list) { try { fn(); } catch (e) { } }
    };
    img.onerror = () => {
      entry.err = true;
      entry.cbs.length = 0;
    };
    img.src = `https://tile.openstreetmap.org/${tz}/${wx}/${ty}.png`;
    tileCache.set(key, entry);
    return entry;
  }

  function drawTileWithFallback(c, tz, tx, ty, dx, dy, tileScr, onLoad) {
    if (isSelftest()) return false;
    const ent = getTile(tz, tx, ty, onLoad);
    if (ent && ent.ok && ent.img.naturalWidth > 0) {
      c.drawImage(ent.img, dx, dy, tileScr + 0.8, tileScr + 0.8);
      return true;
    }
    if (tz > 4) {
      const pMax = 1 << (tz - 1);
      const pwx = (((tx >> 1) % pMax) + pMax) % pMax;
      const py = ty >> 1;
      const pEnt = tileCache.get((tz - 1) + '/' + pwx + '/' + py);
      if (pEnt && pEnt.ok && pEnt.img.naturalWidth > 0) {
        const sx = (tx & 1) ? 128 : 0;
        const sy = (ty & 1) ? 128 : 0;
        c.drawImage(pEnt.img, sx, sy, 128, 128, dx, dy, tileScr + 0.8, tileScr + 0.8);
        return true;
      }
    }
    return false;
  }

  // ---------- 路線繪製編輯器（#custom / #custom=<id>） ----------
  function renderEditor(editId) {
    const $ = id => g.document.getElementById(id);
    const existing = editId ? getRecord(editId) : null;
    if (!isSelftest()) {
      try {
        const theme = g.localStorage.getItem('rn_theme') || (g.Android && g.Android.getPrefs ? JSON.parse(g.Android.getPrefs('_') || '{}').theme : '');
        if (theme) g.document.documentElement.setAttribute('data-theme', theme);
      } catch (e) { }
    }
    const topbar = $('topbar');
    if (topbar) {
      topbar.hidden = false;
      $('topName').textContent = existing ? '編輯自訂路線' : '繪製自訂路線';
      $('bBack').onclick = () => { if (typeof g.goRace === 'function') g.goRace(null); else { g.location.hash = 'home'; g.location.reload(); } };
    }
    g.document.title = (existing ? '編輯自訂路線' : '繪製自訂路線') + '｜Run Navigator';

    const pg = $('pgCustom');
    if (!pg) return;
    pg.hidden = false;

    let waypoints = existing ? existing.waypoints.map(p => p.slice()) : [];
    let selectedIdx = waypoints.length ? waypoints.length - 1 : -1;
    let panOnly = false;
    let targetTouched = !!existing;
    let initTarget = existing ? existing.targetMin : 30;
    if (existing && !isSelftest()) {
      try {
        if (isNative() && g.Android && g.Android.getPrefs) {
          const np = JSON.parse(g.Android.getPrefs(existing.id) || '{}');
          if (np.target > 0) initTarget = np.target;
        } else {
          const lt = g.localStorage.getItem('rn_' + existing.id + '.target');
          if (lt && Number(lt) > 0) initTarget = Number(lt);
        }
      } catch (e) { }
    }
    const undoStack = [];
    function pushUndo() {
      undoStack.push({ pts: waypoints.map(p => p.slice()), sel: selectedIdx });
      if (undoStack.length > 50) undoStack.shift();
    }
    let centerLat = PRESETS[0].lat, centerLon = PRESETS[0].lon, zoom = PRESETS[0].z;
    if (waypoints.length) {
      let minLa = 90, maxLa = -90, minLo = 180, maxLo = -180;
      for (const [la, lo] of waypoints) {
        if (la < minLa) minLa = la; if (la > maxLa) maxLa = la;
        if (lo < minLo) minLo = lo; if (lo > maxLo) maxLo = lo;
      }
      centerLat = (minLa + maxLa) / 2;
      centerLon = (minLo + maxLo) / 2;
      const span = Math.max(maxLa - minLa, maxLo - minLo);
      zoom = span > 0.12 ? 12 : span > 0.04 ? 14 : span > 0.015 ? 15 : 16;
    }

    const presetOpts = (existing ? '<option value="" selected>快速跳轉地點…</option>' : '') +
      PRESETS.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');

    pg.innerHTML =
      `<div class="rspec">` +
        `<div><div class="t">節點數</div><div class="v" id="cEdNodeCount">0 點</div></div>` +
        `<div><div class="t">總距離</div><div class="v" id="cEdDist">0.00 km</div></div>` +
        `<div><div class="t">預設目標</div><div class="v" id="cEdTarget">—</div></div>` +
      `</div>` +
      `<section class="card ctl">` +
        `<div class="ced-row"><select id="cLocPreset" aria-label="快速跳轉地點">${presetOpts}</select><button type="button" class="small" id="bEdGps">📍 目前位置</button></div>` +
        `<div class="ced-row"><input id="cLatLon" type="text" placeholder="24.1820, 120.6020" aria-label="輸入經緯度"><button type="button" class="small" id="bEdJump">跳轉</button></div>` +
        `<div class="ced-act3" id="cEdTplBar"><button type="button" class="small" data-edtpl="4k">東海 4.2K</button><button type="button" class="small" data-edtpl="8k">東海 8.4K</button><button type="button" class="small" data-edtpl="21k">東海 21K</button></div>` +
        `<div class="cmapwrap" id="cMapWrap">` +
          `<canvas id="cMapCanvas" aria-label="自訂路線繪製地圖"></canvas>` +
          `<div class="cmap-pill" id="cTileStatus">離線格線</div>` +
          `<div class="cmap-scale" id="cScaleBar">200 m</div>` +
          `<div class="cmap-zoom"><button type="button" class="small" id="bEdZoomIn" aria-label="放大">＋</button><button type="button" class="small" id="bEdZoomOut" aria-label="縮小">－</button></div>` +
        `</div>` +
        `<div class="grid2"><button type="button" class="small on" id="bModeDraw">📍 點地圖畫點</button><button type="button" class="small" id="bModePan">✋ 只移地圖</button></div>` +
        `<div class="ced-act3"><button type="button" class="small" id="bEdUndo">↶ 復原</button><button type="button" class="small" id="bEdDelPt">✕ 刪選取點</button><button type="button" class="small" id="bEdClear">🗑 清空</button></div>` +
        `<div class="ced-hint-row"><span class="note">點地圖新增節點；拖曳節點微調</span><button type="button" class="small" id="bEdClose">↺ 閉合起終點</button></div>` +
      `</section>` +
      `<section class="card ctl">` +
        `<div class="kv"><label for="cName">路線名稱</label><input id="cName" type="text" maxlength="30" placeholder="例如：東海馬拉松練習" value="${esc(existing ? existing.name : '')}"></div>` +
        `<div class="kv"><label for="cTargetMin">目標時間（分）</label><div class="ced-tgt-wrap"><input id="cTargetMin" type="number" min="1" max="1440" inputmode="numeric" value="${initTarget}"><span class="note" id="cPaceHint">約 6:30 /km</span></div></div>` +
        `<div class="note" id="cErr" style="color:var(--bad)" hidden></div>` +
        `<button type="button" class="wide go" id="bEdSave">💾 儲存並開啟路線</button>` +
        (existing ? `<button type="button" class="wide small" id="bEdDelete">🗑 刪除這條路線</button>` : '') +
      `</section>`;

    const cv = $('cMapCanvas');
    let drawQueued = false;

    function queueDraw() {
      if (drawQueued) return;
      drawQueued = true;
      g.requestAnimationFrame(() => { drawQueued = false; drawEditor(); });
    }

    function updateStats() {
      const m = polylineLength(waypoints);
      const km = m / 1000;
      $('cEdNodeCount').textContent = waypoints.length + ' 點';
      $('cEdDist').textContent = km.toFixed(2) + ' km';
      if (!targetTouched && km >= 0.1) {
        $('cTargetMin').value = String(Math.max(1, Math.round(km * 6.5)));
      }
      const tgt = Math.max(1, Math.round(Number($('cTargetMin').value) || 0));
      $('cEdTarget').textContent = tgt + ' 分';
      $('cPaceHint').textContent = km >= 0.05 ? '約 ' + fmtPaceMin(tgt / km) + ' /km' : '請至少畫 2 點';
      $('bEdClose').disabled = waypoints.length < 3;
      $('bEdDelPt').disabled = selectedIdx < 0 || selectedIdx >= waypoints.length;
      $('bEdUndo').disabled = undoStack.length === 0;
    }

    function screenToLatLon(sx, sy) {
      const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
      const cx = lon2px(centerLon, zoom), cy = lat2py(centerLat, zoom);
      const px = cx - w / 2 + sx, py = cy - h / 2 + sy;
      return [
        Math.max(-85, Math.min(85, Math.round(py2lat(py, zoom) * 1e6) / 1e6)),
        Math.max(-180, Math.min(180, Math.round(px2lon(px, zoom) * 1e6) / 1e6))
      ];
    }

    function latLonToScreen(lat, lon) {
      const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
      const cx = lon2px(centerLon, zoom), cy = lat2py(centerLat, zoom);
      return [lon2px(lon, zoom) - cx + w / 2, lat2py(lat, zoom) - cy + h / 2];
    }

    function drawEditor() {
      const dpr = Math.min(2, g.devicePixelRatio || 1);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      }
      const c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const TH = readThemeColors();

      // 底圖格線（離線與載圖磚前永遠先畫好，保證立即可看）
      c.fillStyle = TH.btn;
      c.fillRect(0, 0, w, h);
      const mpp = 156543.03392 * Math.cos(centerLat * Math.PI / 180) / Math.pow(2, zoom);
      const targetPx = 70;
      const rawStepM = targetPx * mpp;
      const steps = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
      const stepM = steps.find(s => s >= rawStepM) || 50000;
      const gridPx = stepM / mpp;
      const cxPx = lon2px(centerLon, zoom), cyPx = lat2py(centerLat, zoom);
      const offX = ((-cxPx % gridPx) + gridPx) % gridPx;
      const offY = ((-cyPx % gridPx) + gridPx) % gridPx;
      c.strokeStyle = TH.line; c.lineWidth = 1;
      for (let x = offX; x < w; x += gridPx) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke(); }
      for (let y = offY; y < h; y += gridPx) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke(); }
      c.fillStyle = TH.sub; c.font = '11px system-ui,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'bottom';
      c.fillText(`${centerLat.toFixed(4)}, ${centerLon.toFixed(4)}`, 8, h - 8);

      // 線上 OSM 圖磚（&selftest 或離線未快取時絕不發起請求）
      const online = !isSelftest() && g.navigator.onLine;
      let tileDrawn = false;
      if (!isSelftest()) {
        const tz = Math.max(4, Math.min(19, Math.round(zoom)));
        const scale = Math.pow(2, zoom - tz);
        const tileScr = 256 * scale;
        const cTx = lon2px(centerLon, tz) / 256;
        const cTy = lat2py(centerLat, tz) / 256;
        const x0 = Math.floor(cTx - w / (2 * tileScr));
        const x1 = Math.floor(cTx + w / (2 * tileScr));
        const y0 = Math.floor(cTy - h / (2 * tileScr));
        const y1 = Math.floor(cTy + h / (2 * tileScr));
        for (let ty = y0; ty <= y1; ty++) {
          for (let tx = x0; tx <= x1; tx++) {
            const dx = w / 2 + (tx - cTx) * tileScr;
            const dy = h / 2 + (ty - cTy) * tileScr;
            if (drawTileWithFallback(c, tz, tx, ty, dx, dy, tileScr, queueDraw)) tileDrawn = true;
          }
        }
      }
      $('cTileStatus').textContent = (tileDrawn || (online && anyTileLoaded)) ? 'OSM 街道圖（© OpenStreetMap）' : '離線格線';
      $('cScaleBar').textContent = stepM >= 1000 ? (stepM / 1000) + ' km' : stepM + ' m';
      $('cScaleBar').style.width = Math.max(36, Math.min(120, Math.round(gridPx))) + 'px';

      // 路線與節點
      if (waypoints.length >= 2) {
        const pts = waypoints.map(p => latLonToScreen(p[0], p[1]));
        c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = TH.bg; c.lineWidth = 6.5;
        c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
        c.strokeStyle = TH.ok; c.lineWidth = 3.5;
        c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();

        // 段落長度標籤（縮放夠大時顯示）
        c.font = '700 11px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        for (let i = 1; i < pts.length; i++) {
          const segPx = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          if (segPx >= 48) {
            const dM = haversine(waypoints[i - 1][0], waypoints[i - 1][1], waypoints[i][0], waypoints[i][1]);
            const txt = dM >= 1000 ? (dM / 1000).toFixed(2) + 'k' : Math.round(dM) + 'm';
            const mx = (pts[i - 1][0] + pts[i][0]) / 2, my = (pts[i - 1][1] + pts[i][1]) / 2;
            const tw = c.measureText(txt).width + 8;
            c.fillStyle = TH.card; c.globalAlpha = 0.88; c.fillRect(mx - tw / 2, my - 9, tw, 18); c.globalAlpha = 1;
            c.fillStyle = TH.fg; c.fillText(txt, mx, my);
          }
        }
      }

      waypoints.forEach((wp, i) => {
        const [sx, sy] = latLonToScreen(wp[0], wp[1]);
        const isStart = i === 0, isEnd = i === waypoints.length - 1 && waypoints.length > 1;
        if (i === selectedIdx) {
          c.strokeStyle = TH.warn; c.lineWidth = 3;
          c.beginPath(); c.arc(sx, sy, 14, 0, Math.PI * 2); c.stroke();
        }
        c.fillStyle = isStart ? '#3ddc97' : isEnd ? '#ff6b5e' : TH.card;
        c.strokeStyle = isStart || isEnd ? '#06251a' : TH.ok;
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(sx, sy, isStart || isEnd ? 10 : 8, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = isStart || isEnd ? '#06251a' : TH.fg;
        c.font = '800 10px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(isStart ? 'S' : isEnd ? 'F' : String(i + 1), sx, sy + 0.5);
      });
    }

    function setZoom(nz, anchorX, anchorY) {
      const next = Math.max(4, Math.min(19, nz));
      if (next === zoom) return;
      const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
      if (anchorX != null && anchorY != null) {
        const [la, lo] = screenToLatLon(anchorX, anchorY);
        zoom = next;
        const nPx = lon2px(lo, zoom) - (anchorX - w / 2);
        const nPy = lat2py(la, zoom) - (anchorY - h / 2);
        centerLon = px2lon(nPx, zoom);
        centerLat = Math.max(-85, Math.min(85, py2lat(nPy, zoom)));
      } else {
        zoom = next;
      }
      queueDraw();
    }

    // ---------- 無衝突單手手勢狀態機 ----------
    const pts = new Map();
    let downState = null, pinchStartDist = 0, pinchStartZoom = zoom, pinchLastMid = null;

    function hitNode(sx, sy) {
      let bestIdx = -1, bestD = 24;
      for (let i = waypoints.length - 1; i >= 0; i--) {
        const [nx, ny] = latLonToScreen(waypoints[i][0], waypoints[i][1]);
        const d = Math.hypot(sx - nx, sy - ny);
        if (d <= bestD) { bestD = d; bestIdx = i; }
      }
      return bestIdx;
    }

    cv.addEventListener('pointerdown', e => {
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      pts.set(e.pointerId, { x, y });
      try { cv.setPointerCapture(e.pointerId); } catch (err) { }
      if (pts.size === 1) {
        const hitIdx = hitNode(x, y);
        downState = { id: e.pointerId, sx: x, sy: y, lx: x, ly: y, moved: false, hitIdx };
        if (hitIdx >= 0) { selectedIdx = hitIdx; updateStats(); queueDraw(); }
      } else if (pts.size === 2) {
        downState = null;
        const arr = [...pts.values()];
        pinchStartDist = Math.max(10, Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y));
        pinchStartZoom = zoom;
        pinchLastMid = [(arr[0].x + arr[1].x) / 2, (arr[0].y + arr[1].y) / 2];
      }
    });

    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      pts.set(e.pointerId, { x, y });
      if (pts.size === 2 && pinchLastMid) {
        const arr = [...pts.values()];
        const d = Math.max(10, Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y));
        const mid = [(arr[0].x + arr[1].x) / 2, (arr[0].y + arr[1].y) / 2];
        const dx = mid[0] - pinchLastMid[0], dy = mid[1] - pinchLastMid[1];
        const cx = lon2px(centerLon, zoom) - dx, cy = lat2py(centerLat, zoom) - dy;
        centerLon = px2lon(cx, zoom);
        centerLat = Math.max(-85, Math.min(85, py2lat(cy, zoom)));
        setZoom(pinchStartZoom + Math.log2(d / pinchStartDist), mid[0], mid[1]);
        pinchLastMid = mid;
        return;
      }
      if (pts.size === 1 && downState && downState.id === e.pointerId) {
        if (!downState.moved && Math.hypot(x - downState.sx, y - downState.sy) > 6) downState.moved = true;
        if (downState.moved) {
          if (downState.hitIdx >= 0) {
            if (!downState.pushedUndo) { pushUndo(); downState.pushedUndo = true; }
            const old = waypoints[downState.hitIdx];
            const np = screenToLatLon(x, y);
            waypoints[downState.hitIdx] = (old && old.length >= 3) ? [np[0], np[1], old[2]] : np;
            updateStats();
          } else {
            const dx = x - downState.lx, dy = y - downState.ly;
            const cx = lon2px(centerLon, zoom) - dx, cy = lat2py(centerLat, zoom) - dy;
            centerLon = px2lon(cx, zoom);
            centerLat = Math.max(-85, Math.min(85, py2lat(cy, zoom)));
          }
          queueDraw();
        }
        downState.lx = x; downState.ly = y;
      }
    });

    const onPtrUp = e => {
      if (downState && downState.id === e.pointerId && !downState.moved && e.type === 'pointerup') {
        if (downState.hitIdx >= 0) {
          selectedIdx = downState.hitIdx;
        } else if (!panOnly) {
          pushUndo();
          waypoints.push(screenToLatLon(downState.sx, downState.sy));
          selectedIdx = waypoints.length - 1;
        }
        updateStats(); queueDraw();
      }
      pts.delete(e.pointerId);
      if (pts.size < 2) pinchLastMid = null;
      if (pts.size === 0) downState = null;
    };
    cv.addEventListener('pointerup', onPtrUp);
    cv.addEventListener('pointercancel', onPtrUp);
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      setZoom(zoom + (e.deltaY < 0 ? 0.6 : -0.6), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    // ---------- 控制按鈕 ----------
    $('cLocPreset').onchange = e => {
      const p = PRESETS.find(x => x.id === e.target.value);
      if (!p) return;
      centerLat = p.lat; centerLon = p.lon; zoom = p.z;
      queueDraw();
    };
    $('bEdJump').onclick = () => {
      const m = /^\s*(-?\d+(?:\.\d+)?)\s*[,，\s]\s*(-?\d+(?:\.\d+)?)\s*$/.exec($('cLatLon').value);
      if (!m) { $('cErr').textContent = '經緯度格式錯誤，請輸入如 24.1820, 120.6020'; $('cErr').hidden = false; return; }
      const la = Number(m[1]), lo = Number(m[2]);
      if (la < -85 || la > 85 || lo < -180 || lo > 180) { $('cErr').textContent = '經緯度超出有效範圍'; $('cErr').hidden = false; return; }
      $('cErr').hidden = true;
      centerLat = la; centerLon = lo; zoom = Math.max(zoom, 15);
      queueDraw();
    };
    $('bEdGps').onclick = () => {
      if (!g.navigator.geolocation) { $('cErr').textContent = '此裝置不支援定位跳轉'; $('cErr').hidden = false; return; }
      $('bEdGps').textContent = '定位中…';
      g.navigator.geolocation.getCurrentPosition(pos => {
        $('bEdGps').textContent = '📍 目前位置';
        $('cErr').hidden = true;
        centerLat = pos.coords.latitude; centerLon = pos.coords.longitude; zoom = 16;
        queueDraw();
      }, () => {
        $('bEdGps').textContent = '📍 目前位置';
        $('cErr').textContent = '無法取得目前位置，請確認已開啟定位權限'; $('cErr').hidden = false;
      }, { enableHighAccuracy: true, timeout: 10000 });
    };
    $('bEdZoomIn').onclick = () => setZoom(zoom + 1);
    $('bEdZoomOut').onclick = () => setZoom(zoom - 1);
    $('bModeDraw').onclick = () => { panOnly = false; $('bModeDraw').classList.add('on'); $('bModePan').classList.remove('on'); };
    $('bModePan').onclick = () => { panOnly = true; $('bModePan').classList.add('on'); $('bModeDraw').classList.remove('on'); };
    $('bEdUndo').onclick = () => {
      if (!undoStack.length) return;
      const snap = undoStack.pop();
      waypoints = snap.pts;
      selectedIdx = Math.min(snap.sel, waypoints.length - 1);
      updateStats(); queueDraw();
    };
    $('bEdDelPt').onclick = () => {
      if (selectedIdx < 0 || selectedIdx >= waypoints.length) return;
      pushUndo();
      waypoints.splice(selectedIdx, 1);
      selectedIdx = Math.min(selectedIdx, waypoints.length - 1);
      updateStats(); queueDraw();
    };
    $('bEdClose').onclick = () => {
      if (waypoints.length < 3) return;
      pushUndo();
      const first = waypoints[0], last = waypoints[waypoints.length - 1];
      if (haversine(first[0], first[1], last[0], last[1]) > 5) {
        waypoints.push(first.slice());
      } else {
        waypoints[waypoints.length - 1] = first.slice();
      }
      selectedIdx = waypoints.length - 1;
      updateStats(); queueDraw();
    };
    pg.querySelectorAll('[data-edtpl]').forEach(btn => {
      btn.onclick = () => {
        const t = TUNGHAI_TEMPLATES[btn.dataset.edtpl];
        if (!t) return;
        pushUndo();
        waypoints = buildTunghaiWaypoints(t.laps);
        selectedIdx = 0;
        $('cName').value = t.name;
        $('cTargetMin').value = String(t.targetMin);
        targetTouched = true;
        centerLat = 24.1774; centerLon = 120.6065; zoom = (cv.clientWidth && cv.clientWidth < 360) ? 14.3 : 14.7;
        $('cErr').hidden = true;
        updateStats(); queueDraw();
      };
    });

    const twoTapFn = typeof g.twoTap === 'function' ? g.twoTap : (btn, ask, fn) => {
      const orig = btn.textContent;
      btn.onclick = () => {
        if (btn.textContent === ask) { btn.textContent = orig; fn(); }
        else { btn.textContent = ask; setTimeout(() => { if (btn.textContent === ask) btn.textContent = orig; }, 3000); }
      };
    };
    twoTapFn($('bEdClear'), '再按一次：清空', () => {
      if (waypoints.length) pushUndo();
      waypoints = []; selectedIdx = -1; updateStats(); queueDraw();
    });
    if ($('bEdDelete')) {
      twoTapFn($('bEdDelete'), '再按一次：確定刪除', () => {
        deleteRecord(existing.id);
        if (typeof g.goRace === 'function') g.goRace(null); else { g.location.hash = 'home'; g.location.reload(); }
      });
    }

    $('cTargetMin').oninput = () => { targetTouched = true; updateStats(); };

    $('bEdSave').onclick = () => {
      $('cErr').hidden = true;
      if (waypoints.length < 2) { $('cErr').textContent = '請在地圖上至少點選 2 個節點'; $('cErr').hidden = false; return; }
      const len = polylineLength(waypoints);
      if (len < 50) { $('cErr').textContent = '路線總長需至少 50 公尺（目前 ' + Math.round(len) + ' 公尺）'; $('cErr').hidden = false; return; }
      const tgt = Math.round(Number($('cTargetMin').value) || 0);
      if (!(tgt >= 1 && tgt <= 1440)) { $('cErr').textContent = '請輸入有效的目標時間（1–1440 分鐘）'; $('cErr').hidden = false; return; }
      const saved = saveRecord({
        id: existing ? existing.id : undefined,
        name: $('cName').value.trim(),
        targetMin: tgt,
        waypoints
      });
      if (!saved) { $('cErr').textContent = '儲存失敗，請確認路線資料'; $('cErr').hidden = false; return; }
      if (!isSelftest()) {
        const geomChanged = !!(existing && JSON.stringify(existing.waypoints) !== JSON.stringify(saved.waypoints));
        if (isNative() && g.Android) {
          if (g.Android.setPref) {
            g.Android.setPref(saved.id, 'target', String(tgt));
            try {
              const np = JSON.parse(g.Android.getPrefs(saved.id) || '{}');
              if (np.target2 > 0 && np.target2 <= tgt) g.Android.setPref(saved.id, 'target2', '0');
            } catch (e) { }
          }
          if (geomChanged && g.Android.setStart) g.Android.setStart(saved.id, 0);
        } else {
          try {
            g.localStorage.setItem('rn_' + saved.id + '.target', String(tgt));
            const lt2 = Number(g.localStorage.getItem('rn_' + saved.id + '.target2') || 0);
            if (lt2 > 0 && lt2 <= tgt) g.localStorage.setItem('rn_' + saved.id + '.target2', '0');
            if (geomChanged) {
              for (const k of ['start', 'splits', 'finished', 'pos', 'posT', 'entryS', 'course']) {
                g.localStorage.removeItem('rn_' + saved.id + '.' + k);
              }
            }
          } catch (e) { }
        }
      }
      if (typeof g.goRace === 'function') g.goRace(saved.id);
      else { g.location.hash = 'race=' + encodeURIComponent(saved.id); g.location.reload(); }
    };

    g.addEventListener('resize', () => queueDraw());
    if (typeof g.MutationObserver === 'function') {
      new g.MutationObserver(() => queueDraw()).observe(g.document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    updateStats();
    g.requestAnimationFrame(drawEditor);
  }

  // ---------- 純計算轉彎導航偵測（PX=東+, PY=北+） ----------
  function fmtTurnDist(m) {
    return m >= 1000 ? (m / 1000).toFixed(1) + 'K' : Math.max(15, Math.round(m / 5) * 5) + 'm';
  }

  function nextTurn(PX, PY, TOTAL, sM) {
    if (!PX || !PY || PX.length < 2 || !(TOTAL > 0)) {
      return { kind: 'finish', turnKind: 'finish', icon: '🏁', dirWord: '抵達終點', distM: 0, deg: 0, turnS: 0, text: '即將抵達終點', subText: '最後 0m' };
    }
    const N = PX.length;
    const STEP = TOTAL / (N - 1);
    const sCur = Math.max(0, Math.min(TOTAL, Number(sM) || 0));
    const arm = Math.max(22, Math.min(40, STEP * 1.1));
    const ptAt = s => {
      const sc = Math.max(0, Math.min(TOTAL, s));
      const f = sc / STEP;
      const i = Math.min(N - 2, Math.floor(f));
      const t = f - i;
      return [PX[i] + (PX[i + 1] - PX[i]) * t, PY[i] + (PY[i + 1] - PY[i]) * t];
    };
    const vertexDeg = i => {
      const si = i * STEP;
      if (si < 15 || si > TOTAL - 15) return 0;
      const sIn = Math.max(0, si - arm), sOut = Math.min(TOTAL, si + arm);
      if (si - sIn < 10 || sOut - si < 10) return 0;
      const p0 = ptAt(sIn), pc = [PX[i], PY[i]], p1 = ptAt(sOut);
      const v1x = pc[0] - p0[0], v1y = pc[1] - p0[1];
      const v2x = p1[0] - pc[0], v2y = p1[1] - pc[1];
      if (Math.hypot(v1x, v1y) < 8 || Math.hypot(v2x, v2y) < 8) return 0;
      return Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y) * 180 / Math.PI;
    };
    const startIdx = Math.max(1, Math.ceil((sCur + 4) / STEP));
    for (let i = startIdx; i <= N - 2; i++) {
      const d0 = vertexDeg(i);
      if (Math.abs(d0) < 28) continue;
      let iPeak = i, peakDeg = d0;
      for (let j = i + 1; j <= N - 2 && (j - i) * STEP <= 45; j++) {
        const dj = vertexDeg(j);
        if (Math.abs(dj) >= 22 && dj * d0 > 0) {
          if (Math.abs(dj) > Math.abs(peakDeg)) { iPeak = j; peakDeg = dj; }
        } else {
          break;
        }
      }
      const turnS = iPeak * STEP;
      const distM = Math.max(0, turnS - sCur);
      if (TOTAL - sCur <= 35 && TOTAL - sCur < distM) break;
      const absDeg = Math.abs(peakDeg);
      const turnKind = absDeg >= 135 ? 'uturn' : peakDeg > 0 ? 'left' : 'right';
      const turnIcon = turnKind === 'uturn' ? '↶' : turnKind === 'left' ? '↰' : '↱';
      const dirWord = turnKind === 'uturn' ? '折返' : turnKind === 'left' ? '左轉' : '右轉';
      if (distM <= 15) {
        return { kind: turnKind, turnKind, icon: turnIcon, dirWord, distM, deg: peakDeg, turnS, text: '前方' + dirWord, subText: '約 ' + Math.max(0, Math.round(distM)) + 'm · 準備' + dirWord };
      }
      if (distM <= 300) {
        return { kind: turnKind, turnKind, icon: turnIcon, dirWord, distM, deg: peakDeg, turnS, text: fmtTurnDist(distM) + ' 後' + dirWord, subText: '沿前方高亮路線前進' };
      }
      return { kind: 'straight', turnKind, icon: '⬆', dirWord, distM, deg: peakDeg, turnS, text: '順路直行 ' + fmtTurnDist(distM), subText: '前方 ' + fmtTurnDist(distM) + ' 後' + dirWord };
    }
    const remM = Math.max(0, TOTAL - sCur);
    if (remM <= 15) {
      return { kind: 'finish', turnKind: 'finish', icon: '🏁', dirWord: '抵達終點', distM: remM, deg: 0, turnS: TOTAL, text: '即將抵達終點', subText: '最後 ' + Math.max(0, Math.round(remM)) + 'm' };
    }
    if (remM <= 300) {
      return { kind: 'finish', turnKind: 'finish', icon: '🏁', dirWord: '抵達終點', distM: remM, deg: 0, turnS: TOTAL, text: fmtTurnDist(remM) + ' 後抵達終點', subText: '終點就在前方' };
    }
    return { kind: 'straight', turnKind: 'finish', icon: '⬆', dirWord: '抵達終點', distM: remM, deg: 0, turnS: TOTAL, text: '順路直行 ' + fmtTurnDist(remM), subText: '直達終點' };
  }

  // ---------- 多畫布即時街道導航地圖（#navMapCanvas / #pgMap） ----------
  let navViewMode = 'heading';
  const VIEW_MODE_LABEL = { heading: '🧭 跑向朝上', north: '⬆ 北朝上', overview: '🗺 全圖' };
  const rmMap = new WeakMap();
  const rmCanvases = new Set();

  function routeForwardDeg(PX, PY, TOTAL, sM) {
    const N = PX.length;
    if (N < 2 || !(TOTAL > 0)) return 0;
    const STEP = TOTAL / (N - 1);
    const pt = s => {
      const sc = Math.max(0, Math.min(TOTAL, s));
      const f = sc / STEP;
      const i = Math.min(N - 2, Math.floor(f));
      const t = f - i;
      return [PX[i] + (PX[i + 1] - PX[i]) * t, PY[i] + (PY[i + 1] - PY[i]) * t];
    };
    let s0 = Math.max(0, sM - 5), s1 = Math.min(TOTAL, sM + 25);
    if (s1 - s0 < 5) { s0 = Math.max(0, TOTAL - 25); s1 = TOTAL; }
    const p0 = pt(s0), p1 = pt(s1);
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    if (Math.hypot(dx, dy) < 0.1) return 0;
    return (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
  }

  function queueRaceDraw(st) {
    if (!st || st.drawQueued) return;
    st.drawQueued = true;
    g.requestAnimationFrame(() => {
      st.drawQueued = false;
      if (st.lastOpts) drawRaceMap(st.lastOpts);
    });
  }

  function syncNavButtons(st) {
    if (!st) return;
    if (st.viewModeBtn) st.viewModeBtn.textContent = VIEW_MODE_LABEL[navViewMode] || VIEW_MODE_LABEL.heading;
    if (st.centerBtn) st.centerBtn.hidden = (st.follow && navViewMode !== 'overview');
  }

  function setNavViewMode(m) {
    if (m !== 'heading' && m !== 'north' && m !== 'overview') m = 'heading';
    const prev = navViewMode;
    navViewMode = m;
    for (const cv of rmCanvases) {
      const st = rmMap.get(cv);
      if (!st) continue;
      st.follow = (m !== 'overview');
      st.overviewManual = false;
      if (prev === 'overview' && m !== 'overview') st.zoom = 16.5;
      st.lastInteractAt = 0;
      syncNavButtons(st);
      if (st.lastOpts && cv.clientWidth > 0 && cv.clientHeight > 0) drawRaceMap(st.lastOpts);
    }
    return navViewMode;
  }

  function cycleNavViewMode() {
    const order = ['heading', 'north', 'overview'];
    return setNavViewMode(order[(order.indexOf(navViewMode) + 1) % order.length]);
  }

  function recenterRaceMap(cv) {
    if (navViewMode === 'overview') navViewMode = 'heading';
    const targets = cv ? [cv] : [...rmCanvases];
    for (const c of targets) {
      const st = rmMap.get(c);
      if (!st) continue;
      st.follow = true;
      st.overviewManual = false;
      st.zoom = 16.5;
      st.lastInteractAt = 0;
      syncNavButtons(st);
      if (st.lastOpts && c.clientWidth > 0 && c.clientHeight > 0) drawRaceMap(st.lastOpts);
    }
  }

  function getNavViewMode() {
    return navViewMode;
  }

  function getNavState(cv) {
    const target = cv || [...rmCanvases].find(c => c.clientWidth > 0) || [...rmCanvases][0];
    const st = target ? rmMap.get(target) : null;
    return {
      viewMode: navViewMode,
      follow: st ? st.follow : true,
      zoom: st ? st.zoom : 16.5,
      headingDeg: st ? st.headingDeg : null
    };
  }

  function detachFollowCenter(st, cv) {
    if (!st.follow || st.camLat == null || st.camLon == null) return;
    const h = cv.clientHeight || 300;
    const oldAy = navViewMode === 'heading' ? h * 0.68 : h * 0.52;
    const dAy = h * 0.5 - oldAy;
    if (Math.abs(dAy) > 0.5) {
      const rotRad = (navViewMode === 'heading' && st.headingDeg != null) ? (-st.headingDeg * Math.PI / 180) : 0;
      const sinR = Math.sin(rotRad), cosR = Math.cos(rotRad);
      const dwx = dAy * sinR, dwy = dAy * cosR;
      const camWx = lon2px(st.camLon, st.zoom) + dwx;
      const camWy = lat2py(st.camLat, st.zoom) + dwy;
      st.camLon = px2lon(camWx, st.zoom);
      st.camLat = Math.max(-85, Math.min(85, py2lat(camWy, st.zoom)));
    }
    st.follow = false;
  }

  function initRaceMap(opts) {
    if (!opts || !opts.canvas) return;
    const cv = opts.canvas;
    let st = rmMap.get(cv);
    if (st) {
      if (opts.zoomInBtn) st.zoomInBtn = opts.zoomInBtn;
      if (opts.zoomOutBtn) st.zoomOutBtn = opts.zoomOutBtn;
      if (opts.centerBtn) st.centerBtn = opts.centerBtn;
      if (opts.viewModeBtn) st.viewModeBtn = opts.viewModeBtn;
      if (opts.keepBtn) st.keepBtn = opts.keepBtn;
    } else {
      st = {
        canvas: cv,
        zoom: 16.5,
        follow: navViewMode !== 'overview',
        overviewManual: false,
        camLat: null,
        camLon: null,
        headingDeg: null,
        lastSM: 0,
        lastInteractAt: 0,
        drawQueued: false,
        lastOpts: null,
        zoomInBtn: opts.zoomInBtn || null,
        zoomOutBtn: opts.zoomOutBtn || null,
        centerBtn: opts.centerBtn || null,
        viewModeBtn: opts.viewModeBtn || null,
        keepBtn: opts.keepBtn || null
      };
      rmMap.set(cv, st);
      rmCanvases.add(cv);

      const pts = new Map();
      let pd = 0, pm = null, dragMoved = false;

      const rotTrig = () => {
        const rotRad = (navViewMode === 'heading' && st.headingDeg != null) ? (-st.headingDeg * Math.PI / 180) : 0;
        return { cosR: Math.cos(rotRad), sinR: Math.sin(rotRad) };
      };

      const panScreen = (dsx, dsy) => {
        if (st.camLat == null || st.camLon == null) return;
        const { cosR, sinR } = rotTrig();
        const dwx = -(dsx * cosR + dsy * sinR);
        const dwy = -(-dsx * sinR + dsy * cosR);
        const wx = lon2px(st.camLon, st.zoom) + dwx;
        const wy = lat2py(st.camLat, st.zoom) + dwy;
        st.camLon = px2lon(wx, st.zoom);
        st.camLat = Math.max(-85, Math.min(85, py2lat(wy, st.zoom)));
      };

      const setZoomAt = (nz, anchorX, anchorY) => {
        const next = Math.max(11, Math.min(19, nz));
        if (Math.abs(next - st.zoom) < 1e-4) return;
        const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
        if (anchorX != null && anchorY != null && st.camLat != null && st.camLon != null) {
          const { cosR, sinR } = rotTrig();
          const dsx = anchorX - w / 2, dsy = anchorY - h / 2;
          const dwx = dsx * cosR + dsy * sinR;
          const dwy = -dsx * sinR + dsy * cosR;
          const wxOld = lon2px(st.camLon, st.zoom) + dwx;
          const wyOld = lat2py(st.camLat, st.zoom) + dwy;
          const la = py2lat(wyOld, st.zoom), lo = px2lon(wxOld, st.zoom);
          st.zoom = next;
          st.camLon = px2lon(lon2px(lo, st.zoom) - dwx, st.zoom);
          st.camLat = Math.max(-85, Math.min(85, py2lat(lat2py(la, st.zoom) - dwy, st.zoom)));
        } else {
          st.zoom = next;
        }
      };

      cv.addEventListener('pointerdown', e => {
        const r = cv.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        pts.set(e.pointerId, { x, y, sx: x, sy: y });
        dragMoved = false;
        try { cv.setPointerCapture(e.pointerId); } catch (err) { }
        if (pts.size === 2) {
          const a = [...pts.values()];
          pd = Math.max(10, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y));
          pm = [(a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2];
        }
      });

      cv.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return;
        const r = cv.getBoundingClientRect();
        const nx = e.clientX - r.left, ny = e.clientY - r.top;
        const prev = pts.get(e.pointerId);
        const dx = nx - prev.x, dy = ny - prev.y;
        pts.set(e.pointerId, { x: nx, y: ny, sx: prev.sx, sy: prev.sy });
        if (pts.size === 1) {
          if (!dragMoved && Math.hypot(nx - prev.sx, ny - prev.sy) > 4) dragMoved = true;
          if (!dragMoved) return;
          detachFollowCenter(st, cv);
          if (navViewMode === 'overview') st.overviewManual = true;
          st.lastInteractAt = Date.now();
          panScreen(dx, dy);
          if (st.lastOpts) drawRaceMap(st.lastOpts);
        } else if (pts.size === 2 && pm) {
          const a = [...pts.values()];
          const d = Math.max(10, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y));
          const m = [(a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2];
          detachFollowCenter(st, cv);
          if (navViewMode === 'overview') st.overviewManual = true;
          st.lastInteractAt = Date.now();
          panScreen(m[0] - pm[0], m[1] - pm[1]);
          setZoomAt(st.zoom + Math.log2(d / pd), m[0], m[1]);
          pd = d; pm = m;
          if (st.lastOpts) drawRaceMap(st.lastOpts);
        }
      });

      const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pm = null; };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);

      cv.addEventListener('wheel', e => {
        e.preventDefault();
        const r = cv.getBoundingClientRect();
        detachFollowCenter(st, cv);
        if (navViewMode === 'overview') st.overviewManual = true;
        st.lastInteractAt = Date.now();
        setZoomAt(st.zoom + (e.deltaY < 0 ? 0.6 : -0.6), e.clientX - r.left, e.clientY - r.top);
        if (st.lastOpts) drawRaceMap(st.lastOpts);
      }, { passive: false });
    }

    if (st.zoomInBtn) st.zoomInBtn.onclick = () => {
      st.zoom = Math.max(11, Math.min(19, st.zoom + 0.75));
      if (navViewMode === 'overview') {
        navViewMode = 'north';
        st.follow = false;
        st.overviewManual = false;
      }
      st.lastInteractAt = st.follow ? 0 : Date.now();
      syncNavButtons(st);
      if (st.lastOpts) drawRaceMap(st.lastOpts);
    };
    if (st.zoomOutBtn) st.zoomOutBtn.onclick = () => {
      st.zoom = Math.max(11, Math.min(19, st.zoom - 0.75));
      if (navViewMode === 'overview') {
        navViewMode = 'north';
        st.follow = false;
        st.overviewManual = false;
      }
      st.lastInteractAt = st.follow ? 0 : Date.now();
      syncNavButtons(st);
      if (st.lastOpts) drawRaceMap(st.lastOpts);
    };
    if (st.centerBtn) st.centerBtn.onclick = () => recenterRaceMap(cv);
    if (st.viewModeBtn) st.viewModeBtn.onclick = () => cycleNavViewMode();
    syncNavButtons(st);
  }

  function drawRaceMap(opts) {
    if (!opts || !opts.canvas) return;
    const cv = opts.canvas;
    if (!rmMap.has(cv)) initRaceMap(opts);
    else {
      const st0 = rmMap.get(cv);
      if (opts.zoomInBtn && st0.zoomInBtn !== opts.zoomInBtn) initRaceMap(opts);
      else if (opts.viewModeBtn && st0.viewModeBtn !== opts.viewModeBtn) initRaceMap(opts);
      else if (opts.centerBtn && st0.centerBtn !== opts.centerBtn) initRaceMap(opts);
    }
    const st = rmMap.get(cv);
    st.lastOpts = opts;

    const { statusEl, PX, PY, TOTAL, sM, rawLat, rawLon, acc, bearing, LON0, LAT0, CX, dev, offWarnActive, mode, LM } = opts;
    const N = PX.length;
    if (N < 2) return;
    const LAT = Array.isArray(opts.LAT) && opts.LAT.length === N ? opts.LAT : PY.map(y => LAT0 + y / 110574);
    const LON = Array.isArray(opts.LON) && opts.LON.length === N ? opts.LON : PX.map(x => LON0 + x / (CX * 111320));
    const CT = readThemeColors();

    const dpr = Math.min(2, g.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    const STEP = TOTAL / (N - 1);
    const sClamped = Math.max(0, Math.min(TOTAL, Number(sM) || 0));
    const fIdx = sClamped / STEP;
    const iEnd = Math.min(N - 2, Math.floor(fIdx));
    const tEnd = fIdx - iEnd;
    const curLat = LAT[iEnd] + (LAT[iEnd + 1] - LAT[iEnd]) * tEnd;
    const curLon = LON[iEnd] + (LON[iEnd + 1] - LON[iEnd]) * tEnd;

    // 跑向角平滑（僅跟隨模式更新；拖曳凍結不旋轉）
    const targetHeading = (mode === 'gps' && bearing != null && bearing >= 0)
      ? bearing
      : routeForwardDeg(PX, PY, TOTAL, sClamped);
    if (st.headingDeg == null || mode === 'demo' || mode === 'manual' || Math.abs(sClamped - st.lastSM) > 80) {
      st.headingDeg = targetHeading;
    } else if (st.follow) {
      const diff = ((targetHeading - st.headingDeg + 540) % 360) - 180;
      if (Math.abs(diff) > 0.5) st.headingDeg = (st.headingDeg + diff * 0.35 + 360) % 360;
    }
    st.lastSM = sClamped;

    // 10 秒無操作自動回我位置
    if (!st.follow && navViewMode !== 'overview' && (mode === 'gps' || mode === 'demo') && st.lastInteractAt > 0 && (Date.now() - st.lastInteractAt >= 10000)) {
      st.follow = true;
      st.lastInteractAt = 0;
    }

    // 視角中心與旋轉角計算
    let effZoom, ax, ay, rotRad;
    if (navViewMode === 'overview') {
      let minLa = Infinity, maxLa = -Infinity, minLo = Infinity, maxLo = -Infinity;
      for (let i = 0; i < N; i++) {
        if (LAT[i] < minLa) minLa = LAT[i]; if (LAT[i] > maxLa) maxLa = LAT[i];
        if (LON[i] < minLo) minLo = LON[i]; if (LON[i] > maxLo) maxLo = LON[i];
      }
      const midRLa = (minLa + maxLa) / 2, midRLo = (minLo + maxLo) / 2;
      if (mode === 'gps' && rawLat != null && rawLon != null && haversine(midRLa, midRLo, rawLat, rawLon) <= 3000) {
        if (rawLat < minLa) minLa = rawLat; if (rawLat > maxLa) maxLa = rawLat;
        if (rawLon < minLo) minLo = rawLon; if (rawLon > maxLo) maxLo = rawLon;
      }
      const bx0 = lon2px(minLo, 15), bx1 = lon2px(maxLo, 15);
      const by0 = lat2py(maxLa, 15), by1 = lat2py(minLa, 15);
      const bw = Math.max(20, bx1 - bx0), bh = Math.max(20, by1 - by0);
      const fitZoom = Math.max(10, Math.min(18.5, 15 + Math.log2(Math.min(Math.max(40, w - 68) / bw, Math.max(40, h - 68) / bh))));
      if (!st.overviewManual || st.camLat == null || st.camLon == null) {
        st.zoom = fitZoom;
        st.camLat = py2lat((by0 + by1) / 2, 15);
        st.camLon = px2lon((bx0 + bx1) / 2, 15);
      }
      effZoom = st.zoom;
      ax = w / 2; ay = h / 2; rotRad = 0;
    } else {
      effZoom = Math.max(11, Math.min(19, st.zoom));
      if (st.follow || st.camLat == null || st.camLon == null) {
        const useRaw = mode === 'gps' && rawLat != null && rawLon != null && dev != null && dev > 35;
        st.camLat = useRaw ? rawLat : curLat;
        st.camLon = useRaw ? rawLon : curLon;
      }
      if (st.follow) {
        ax = w / 2;
        ay = navViewMode === 'heading' ? h * 0.68 : h * 0.52;
      } else {
        ax = w / 2;
        ay = h / 2;
      }
      rotRad = navViewMode === 'heading' ? (-st.headingDeg * Math.PI / 180) : 0;
    }

    syncNavButtons(st);

    const camWx = lon2px(st.camLon, effZoom), camWy = lat2py(st.camLat, effZoom);
    const cosR = Math.cos(rotRad), sinR = Math.sin(rotRad);
    const worldToScreen = (wx, wy) => {
      const dx = wx - camWx, dy = wy - camWy;
      return [ax + dx * cosR - dy * sinR, ay + dx * sinR + dy * cosR];
    };
    const latLonToScreen = (la, lo) => worldToScreen(lon2px(lo, effZoom), lat2py(la, effZoom));

    // 1. 離線底色與公尺網格（旋轉感知）
    c.fillStyle = CT.bg;
    c.fillRect(0, 0, w, h);
    const mpp = 156543.03392 * Math.cos(st.camLat * Math.PI / 180) / Math.pow(2, effZoom);
    const rawGridM = 65 * mpp;
    const gSteps = [20, 50, 100, 200, 500, 1000, 2000, 5000];
    const gridM = gSteps.find(s => s >= rawGridM) || 5000;
    const gridPx = gridM / Math.max(1e-6, mpp);
    const rad = Math.max(Math.hypot(ax, ay), Math.hypot(w - ax, ay), Math.hypot(ax, h - ay), Math.hypot(w - ax, h - ay));

    c.save();
    c.translate(ax, ay);
    c.rotate(rotRad);
    const offX = ((-camWx % gridPx) + gridPx) % gridPx;
    const offY = ((-camWy % gridPx) + gridPx) % gridPx;
    const gxStart = Math.floor(-rad / gridPx) * gridPx + offX;
    const gyStart = Math.floor(-rad / gridPx) * gridPx + offY;
    c.strokeStyle = CT.line;
    c.lineWidth = 1;
    for (let gx = gxStart; gx <= rad; gx += gridPx) {
      c.beginPath(); c.moveTo(gx, -rad); c.lineTo(gx, rad); c.stroke();
    }
    for (let gy = gyStart; gy <= rad; gy += gridPx) {
      c.beginPath(); c.moveTo(-rad, gy); c.lineTo(rad, gy); c.stroke();
    }
    c.restore();

    // 2. OSM 街道圖磚（&selftest 不發請求；離線保留記憶體快取；縮放支援父層圖磚補位）
    let tileDrawn = false;
    if (!isSelftest()) {
      const tz = Math.max(4, Math.min(19, Math.round(effZoom)));
      const scale = Math.pow(2, effZoom - tz);
      const tileScr = 256 * scale;
      const cTx = camWx / tileScr, cTy = camWy / tileScr;
      const tileRad = Math.ceil(rad / tileScr) + 1;
      const x0 = Math.floor(cTx - tileRad), x1 = Math.ceil(cTx + tileRad);
      const y0 = Math.floor(cTy - tileRad), y1 = Math.ceil(cTy + tileRad);
      c.save();
      c.translate(ax, ay);
      c.rotate(rotRad);
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          const dx = (tx - cTx) * tileScr, dy = (ty - cTy) * tileScr;
          const cx = dx + tileScr * 0.5, cy = dy + tileScr * 0.5;
          const scx = ax + cx * cosR - cy * sinR, scy = ay + cx * sinR + cy * cosR;
          if (scx < -tileScr * 0.8 || scx > w + tileScr * 0.8 || scy < -tileScr * 0.8 || scy > h + tileScr * 0.8) continue;
          if (drawTileWithFallback(c, tz, tx, ty, dx, dy, tileScr, () => queueRaceDraw(st))) tileDrawn = true;
        }
      }
      c.restore();

      const docEl = g.document.documentElement;
      const isDark = docEl.getAttribute('data-theme') === 'dark' ||
        (docEl.getAttribute('data-theme') !== 'light' && g.matchMedia && g.matchMedia('(prefers-color-scheme: dark)').matches);
      if (tileDrawn && isDark) {
        c.fillStyle = 'rgba(11, 15, 17, 0.22)';
        c.fillRect(0, 0, w, h);
      }
    }

    const scrPts = new Array(N);
    for (let i = 0; i < N; i++) scrPts[i] = latLonToScreen(LAT[i], LON[i]);
    const [snapSx, snapSy] = latLonToScreen(curLat, curLon);

    // 3. 未跑路線底線（深色描邊 + 計畫紫）
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(6, 14, 20, 0.85)'; c.lineWidth = 9;
    c.beginPath();
    for (let i = 0; i < N; i++) { if (i === 0) c.moveTo(scrPts[i][0], scrPts[i][1]); else c.lineTo(scrPts[i][0], scrPts[i][1]); }
    c.stroke();
    c.strokeStyle = CT.plan; c.lineWidth = 5; c.globalAlpha = 0.78;
    c.beginPath();
    for (let i = 0; i < N; i++) { if (i === 0) c.moveTo(scrPts[i][0], scrPts[i][1]); else c.lineTo(scrPts[i][0], scrPts[i][1]); }
    c.stroke();
    c.globalAlpha = 1;

    // 4. 已完成路段（0..sClamped）
    if (sClamped > 0) {
      const drawDone = () => {
        c.beginPath();
        c.moveTo(scrPts[0][0], scrPts[0][1]);
        for (let i = 1; i <= iEnd; i++) c.lineTo(scrPts[i][0], scrPts[i][1]);
        c.lineTo(snapSx, snapSy);
        c.stroke();
      };
      c.strokeStyle = 'rgba(6, 14, 20, 0.82)'; c.lineWidth = 9;
      drawDone();
      c.strokeStyle = CT.ok; c.lineWidth = 5; c.globalAlpha = 0.58;
      drawDone();
      c.globalAlpha = 1;
    }

    // 5. 前方 300m 高亮引導段與轉彎點位標記
    const sHiEnd = Math.min(TOTAL, sClamped + 300);
    if (sHiEnd > sClamped + 1) {
      const hiPts = [[snapSx, snapSy]];
      for (let i = iEnd + 1; i < N; i++) {
        const si = i * STEP;
        if (si > sClamped && si < sHiEnd) hiPts.push(scrPts[i]);
      }
      const fHi = sHiEnd / STEP, iHi = Math.min(N - 2, Math.floor(fHi)), tHi = fHi - iHi;
      const hiLat = LAT[iHi] + (LAT[iHi + 1] - LAT[iHi]) * tHi;
      const hiLon = LON[iHi] + (LON[iHi + 1] - LON[iHi]) * tHi;
      hiPts.push(latLonToScreen(hiLat, hiLon));

      const drawHi = () => {
        c.beginPath();
        for (let i = 0; i < hiPts.length; i++) { if (i === 0) c.moveTo(hiPts[i][0], hiPts[i][1]); else c.lineTo(hiPts[i][0], hiPts[i][1]); }
        c.stroke();
      };
      c.strokeStyle = 'rgba(0, 229, 255, 0.30)'; c.lineWidth = 15; drawHi();
      c.strokeStyle = '#04131c'; c.lineWidth = 12; drawHi();
      c.strokeStyle = '#00e5ff'; c.lineWidth = 7; drawHi();

      // 沿前方高亮段繪製方向箭頭（每 ~42px）
      let accPx = 22;
      for (let i = 1; i < hiPts.length; i++) {
        const x0 = hiPts[i - 1][0], y0 = hiPts[i - 1][1], x1 = hiPts[i][0], y1 = hiPts[i][1];
        const seg = Math.hypot(x1 - x0, y1 - y0);
        if (seg < 1) continue;
        const ang = Math.atan2(y1 - y0, x1 - x0);
        let d = 0;
        while (d + (42 - accPx) <= seg) {
          d += (42 - accPx);
          accPx = 0;
          const r = d / seg;
          const mx = x0 + (x1 - x0) * r, my = y0 + (y1 - y0) * r;
          c.save(); c.translate(mx, my); c.rotate(ang);
          c.fillStyle = '#ffffff'; c.strokeStyle = '#04131c'; c.lineWidth = 1.6;
          c.beginPath(); c.moveTo(5.5, 0); c.lineTo(-4, -3.8); c.lineTo(-2.2, 0); c.lineTo(-4, 3.8); c.closePath();
          c.fill(); c.stroke();
          c.restore();
        }
        accPx += (seg - d);
      }
    }

    const turn = nextTurn(PX, PY, TOTAL, sClamped);
    if (turn && turn.turnKind !== 'finish' && turn.distM <= 300) {
      const tf = turn.turnS / STEP, ti = Math.min(N - 2, Math.floor(tf)), tt = tf - ti;
      const tLat = LAT[ti] + (LAT[ti + 1] - LAT[ti]) * tt;
      const tLon = LON[ti] + (LON[ti + 1] - LON[ti]) * tt;
      const [tsx, tsy] = latLonToScreen(tLat, tLon);
      c.fillStyle = '#04131c';
      c.strokeStyle = turn.distM <= 120 ? CT.warn : '#00e5ff';
      c.lineWidth = 3;
      c.beginPath(); c.arc(tsx, tsy, 11, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#ffffff';
      c.font = '900 12px system-ui,sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(turn.icon, tsx, tsy + 0.5);
    }

    // 6. 直立里程碑標籤（1K, 2K...）與起終點徽章
    if (Array.isArray(LM)) {
      c.font = '700 11px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const l of LM) {
        if (l.km <= 0 || l.km * 1000 >= TOTAL - 50) continue;
        const lf = (l.km * 1000) / STEP, li = Math.min(N - 2, Math.floor(lf)), lt = lf - li;
        const lLat = LAT[li] + (LAT[li + 1] - LAT[li]) * lt;
        const lLon = LON[li] + (LON[li + 1] - LON[li]) * lt;
        const [sx, sy] = latLonToScreen(lLat, lLon);
        c.fillStyle = CT.card; c.strokeStyle = CT.sub; c.lineWidth = 1.5;
        c.beginPath(); c.arc(sx, sy, 4, 0, Math.PI * 2); c.fill(); c.stroke();
        const tw = c.measureText(l.name).width + 8;
        c.fillStyle = CT.card; c.globalAlpha = 0.90;
        c.fillRect(sx - tw / 2, sy - 22, tw, 15);
        c.globalAlpha = 1;
        c.strokeStyle = CT.line; c.lineWidth = 1;
        c.strokeRect(sx - tw / 2, sy - 22, tw, 15);
        c.fillStyle = CT.fg;
        c.fillText(l.name, sx, sy - 14.5);
      }
    }

    const drawBadge = (sx, sy, bg, txt) => {
      c.fillStyle = bg; c.strokeStyle = CT.bg; c.lineWidth = 2;
      c.beginPath(); c.arc(sx, sy, 9, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#06251a'; c.font = '800 10px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(txt, sx, sy + 0.5);
    };
    const sPt = scrPts[0], fPt = scrPts[N - 1];
    const sfClose = Math.hypot(fPt[0] - sPt[0], fPt[1] - sPt[1]) < 14;
    drawBadge(sPt[0] + (sfClose ? -8 : 0), sPt[1] + (sfClose ? -5 : 0), '#3ddc97', 'S');
    drawBadge(fPt[0] + (sfClose ? 8 : 0), fPt[1] + (sfClose ? 5 : 0), '#ff6b5e', 'F');

    // 7. GPS 精度圈、偏離虛線、航向錐與方向圓點
    const screenHeadingAng = ((st.headingDeg || 0) * Math.PI / 180) + rotRad - Math.PI / 2;
    if (mode === 'gps' && rawLat != null && rawLon != null) {
      const [gsx, gsy] = latLonToScreen(rawLat, rawLon);
      const pxPerM = Math.pow(2, effZoom) / (156543.03392 * Math.cos(rawLat * Math.PI / 180));
      if (acc > 0) {
        const rAcc = Math.max(8, Math.min(w * 0.45, acc * pxPerM));
        c.fillStyle = 'rgba(56, 189, 248, 0.16)';
        c.strokeStyle = 'rgba(56, 189, 248, 0.50)';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(gsx, gsy, rAcc, 0, Math.PI * 2); c.fill(); c.stroke();
      }
      const isBadDev = offWarnActive || (dev != null && dev > 50);
      if (dev != null && dev > 15) {
        c.strokeStyle = isBadDev ? CT.bad : CT.warn;
        c.lineWidth = 2.8; c.setLineDash([6, 4]);
        c.beginPath(); c.moveTo(gsx, gsy); c.lineTo(snapSx, snapSy); c.stroke();
        c.setLineDash([]);
        c.strokeStyle = isBadDev ? CT.bad : CT.warn; c.lineWidth = 2;
        c.beginPath(); c.arc(snapSx, snapSy, 5, 0, Math.PI * 2); c.stroke();
      }
      const coneGrad = c.createRadialGradient(gsx, gsy, 4, gsx, gsy, 38);
      coneGrad.addColorStop(0, isBadDev ? 'rgba(255, 107, 94, 0.48)' : 'rgba(56, 189, 248, 0.48)');
      coneGrad.addColorStop(1, isBadDev ? 'rgba(255, 107, 94, 0)' : 'rgba(56, 189, 248, 0)');
      c.fillStyle = coneGrad;
      c.beginPath();
      c.moveTo(gsx, gsy);
      c.arc(gsx, gsy, 38, screenHeadingAng - 0.42, screenHeadingAng + 0.42);
      c.closePath();
      c.fill();

      c.fillStyle = isBadDev ? CT.bad : '#0ea5e9';
      c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      c.beginPath(); c.arc(gsx, gsy, 9, 0, Math.PI * 2); c.fill(); c.stroke();

      c.save(); c.translate(gsx, gsy); c.rotate(screenHeadingAng);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(6.5, 0); c.lineTo(-2, -3.5); c.lineTo(-0.5, 0); c.lineTo(-2, 3.5); c.closePath(); c.fill();
      c.restore();
    } else {
      const coneGrad = c.createRadialGradient(snapSx, snapSy, 4, snapSx, snapSy, 34);
      coneGrad.addColorStop(0, 'rgba(61, 220, 151, 0.40)');
      coneGrad.addColorStop(1, 'rgba(61, 220, 151, 0)');
      c.fillStyle = coneGrad;
      c.beginPath();
      c.moveTo(snapSx, snapSy);
      c.arc(snapSx, snapSy, 34, screenHeadingAng - 0.38, screenHeadingAng + 0.38);
      c.closePath();
      c.fill();

      c.fillStyle = CT.fg; c.strokeStyle = CT.card; c.lineWidth = 3;
      c.beginPath(); c.arc(snapSx, snapSy, 8.5, 0, Math.PI * 2); c.fill(); c.stroke();

      c.save(); c.translate(snapSx, snapSy); c.rotate(screenHeadingAng);
      c.fillStyle = CT.bg;
      c.beginPath(); c.moveTo(5.8, 0); c.lineTo(-1.8, -3.2); c.lineTo(-0.4, 0); c.lineTo(-1.8, 3.2); c.closePath(); c.fill();
      c.restore();
    }

    // 8. 直立比例尺與指北針徽章
    const scaleM = gSteps.find(s => s / Math.max(1e-6, mpp) >= 36 && s / Math.max(1e-6, mpp) <= 100) || gSteps.find(s => s / Math.max(1e-6, mpp) >= 36) || 5000;
    const barW = Math.max(32, Math.min(110, Math.round(scaleM / Math.max(1e-6, mpp))));
    const scaleTxt = (scaleM >= 1000 ? (scaleM / 1000) + ' km' : scaleM + ' m') + ' · ' + (tileDrawn ? 'OSM' : '離線');
    c.font = '700 10.5px system-ui,sans-serif';
    const boxW = Math.max(barW + 14, c.measureText(scaleTxt).width + 14);
    c.fillStyle = CT.card; c.globalAlpha = 0.88;
    c.fillRect(8, h - 30, boxW, 22);
    c.globalAlpha = 1;
    c.strokeStyle = CT.line; c.lineWidth = 1;
    c.strokeRect(8, h - 30, boxW, 22);
    c.strokeStyle = CT.fg; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(15, h - 16); c.lineTo(15, h - 13); c.lineTo(15 + barW, h - 13); c.lineTo(15 + barW, h - 16);
    c.stroke();
    c.fillStyle = CT.fg; c.textAlign = 'left'; c.textBaseline = 'bottom';
    c.fillText(scaleTxt, 15, h - 15);

    // 指北針（隨 rotRad 轉動，N 保持正立）
    const cxN = 24, cyN = h - 48;
    c.fillStyle = CT.card; c.globalAlpha = 0.90;
    c.beginPath(); c.arc(cxN, cyN, 14, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = CT.line; c.lineWidth = 1.2;
    c.beginPath(); c.arc(cxN, cyN, 14, 0, Math.PI * 2); c.stroke();
    c.save(); c.translate(cxN, cyN); c.rotate(rotRad);
    c.fillStyle = CT.bad;
    c.beginPath(); c.moveTo(0, -12); c.lineTo(-3.5, -5.5); c.lineTo(3.5, -5.5); c.closePath(); c.fill();
    c.fillStyle = CT.sub;
    c.beginPath(); c.moveTo(0, 12); c.lineTo(-2.5, 6); c.lineTo(2.5, 6); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = CT.fg; c.font = '800 9px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('N', cxN, cyN + 0.5);

    // 狀態條（#pgMap #cmapStatus）
    if (statusEl) {
      const curK = (sClamped / 1000).toFixed(1), remK = Math.max(0, (TOTAL - sClamped) / 1000).toFixed(1);
      let part = '';
      if (mode === 'gps') {
        if (offWarnActive || (dev != null && dev > 50)) {
          part = `<span class="neg"><b>⚠ 偏離路線 ${Math.round(dev || 0)} 公尺</b></span>`;
          statusEl.classList.add('bad');
        } else if (dev != null) {
          part = `<span class="pos">● 在路線上（誤差 ${Math.round(dev)} m）</span>`;
          statusEl.classList.remove('bad');
        } else {
          part = '等待 GPS 定位…';
          statusEl.classList.remove('bad');
        }
      } else {
        statusEl.classList.remove('bad');
        part = mode === 'demo' ? '示範模式' : mode === 'manual' ? '手動模式' : '待命中';
      }
      statusEl.innerHTML = `目前 ${curK}K｜剩餘 ${remK}K<br>${part}`;
    }
  }

  g.CUSTOM = {
    PRESETS,
    TUNGHAI_TEMPLATES,
    buildTunghaiWaypoints,
    loadTunghaiTemplate,
    ensureSeeded,
    haversine,
    polylineLength,
    resamplePolyline,
    buildRace,
    listRecords,
    getRecord,
    getRace,
    saveRecord,
    deleteRecord,
    miniSvg,
    renderEditor,
    nextTurn,
    getNavViewMode,
    setNavViewMode,
    cycleNavViewMode,
    recenterRaceMap,
    getNavState,
    initRaceMap,
    drawRaceMap
  };
})(typeof window !== 'undefined' ? window : globalThis);
