(function (g) {
  'use strict';

  const PRESETS = [
    { id: 'thu', name: '東海大學（故事盃路線）', lat: 24.1774, lon: 120.6065, z: 15 },
    { id: 'tcc', name: '臺中市政府', lat: 24.1618, lon: 120.6469, z: 15 },
    { id: 'tpe', name: '臺北車站', lat: 25.0478, lon: 121.5170, z: 15 },
    { id: 'daan', name: '大安森林公園', lat: 25.0297, lon: 121.5356, z: 16 },
    { id: 'sml', name: '日月潭向山', lat: 23.8515, lon: 120.9022, z: 14 }
  ];

  // 2027 東海大學故事盃 1 圈 4.19K 實測道路中心線（112 點 OSM 實測路網＋Copernicus DEM 實跑校準海拔 124–188 m）
  const TUNGHAI_4200_1LAP = [
    [24.179889, 120.609685, 134.0], [24.179968, 120.609175, 136.1], [24.180029, 120.608778, 138.3], [24.180089, 120.608380, 140.8],
    [24.180150, 120.607983, 143.3], [24.180184, 120.607535, 145.3], [24.179999, 120.607073, 145.9], [24.179862, 120.606897, 145.9],
    [24.179751, 120.606902, 145.9], [24.179631, 120.606939, 145.8], [24.179156, 120.607012, 145.5], [24.178682, 120.607086, 145.1],
    [24.178207, 120.607160, 144.8], [24.177920, 120.607304, 144.3], [24.177570, 120.607428, 143.4], [24.177221, 120.607553, 142.6],
    [24.177146, 120.607550, 142.5], [24.176799, 120.607416, 142.3], [24.176453, 120.607282, 142.0], [24.176106, 120.607148, 141.1],
    [24.175861, 120.607077, 140.4], [24.175743, 120.607068, 140.0], [24.175704, 120.607036, 139.9], [24.175247, 120.606871, 138.9],
    [24.175147, 120.606874, 138.8], [24.174750, 120.606704, 139.6], [24.174845, 120.606398, 141.1], [24.175013, 120.606030, 143.7],
    [24.175165, 120.605578, 146.3], [24.175317, 120.605127, 147.9], [24.175376, 120.605034, 148.3], [24.175638, 120.604824, 149.9],
    [24.176056, 120.604323, 154.9], [24.176266, 120.604032, 156.7], [24.176476, 120.603741, 158.5], [24.176629, 120.603415, 161.3],
    [24.176734, 120.602922, 165.1], [24.176741, 120.602712, 166.1], [24.176711, 120.602679, 166.3], [24.176718, 120.602608, 166.5],
    [24.176876, 120.601958, 168.8], [24.177127, 120.601619, 170.1], [24.177203, 120.601356, 170.9], [24.177264, 120.600943, 173.2],
    [24.177326, 120.600531, 177.2], [24.177383, 120.600369, 179.3], [24.177470, 120.599962, 183.8], [24.177510, 120.599660, 185.9],
    [24.177560, 120.599580, 186.4], [24.177666, 120.599548, 186.8], [24.177711, 120.599614, 187.1], [24.177995, 120.599768, 187.5],
    [24.178279, 120.599921, 187.4], [24.178694, 120.600061, 186.6], [24.179109, 120.600201, 185.5], [24.179525, 120.600340, 184.2],
    [24.179498, 120.600387, 184.0], [24.179212, 120.600913, 181.1], [24.179171, 120.601053, 180.3], [24.179012, 120.601290, 178.5],
    [24.178800, 120.601750, 174.9], [24.178557, 120.602200, 172.3], [24.178436, 120.602618, 171.0], [24.178316, 120.603036, 169.6],
    [24.178195, 120.603454, 167.7], [24.178096, 120.603884, 165.5], [24.177997, 120.604314, 162.9], [24.177898, 120.604744, 159.9],
    [24.177799, 120.605174, 157.0], [24.178123, 120.605241, 155.5], [24.178446, 120.605308, 154.6], [24.178783, 120.605435, 154.1],
    [24.179120, 120.605562, 153.7], [24.179458, 120.605689, 152.9], [24.179395, 120.606154, 151.0], [24.179573, 120.606528, 148.9],
    [24.179751, 120.606902, 147.3], [24.179862, 120.606897, 147.0], [24.179999, 120.607073, 146.5], [24.180184, 120.607535, 145.4],
    [24.180150, 120.607983, 143.5], [24.180085, 120.608408, 140.8], [24.180019, 120.608834, 137.8], [24.179954, 120.609259, 134.8],
    [24.179889, 120.609685, 131.7], [24.179852, 120.610048, 129.2], [24.179816, 120.610411, 127.6], [24.179780, 120.610774, 126.9],
    [24.179772, 120.611065, 126.4], [24.179780, 120.611298, 126.2], [24.179905, 120.611840, 125.5], [24.180163, 120.612296, 125.0],
    [24.180349, 120.612506, 124.9], [24.180507, 120.612673, 124.8], [24.180927, 120.612957, 124.8], [24.180520, 120.612894, 124.6],
    [24.180113, 120.612832, 124.3], [24.179706, 120.612769, 124.0], [24.179299, 120.612706, 124.3], [24.178892, 120.612643, 125.3],
    [24.178662, 120.612461, 126.0], [24.178522, 120.612258, 126.3], [24.178464, 120.612124, 126.4], [24.178430, 120.611897, 126.4],
    [24.178485, 120.611417, 125.9], [24.178541, 120.610937, 125.7], [24.178596, 120.610457, 126.7], [24.178652, 120.609977, 127.8],
    [24.178707, 120.609497, 129.2], [24.179101, 120.609559, 130.7], [24.179495, 120.609622, 132.4], [24.179889, 120.609685, 134.0]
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
  const SEED_VERSION = 'tunghai_v3';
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

  function extractTzOffset(gun) {
    const m = String(gun || '').match(/([+-]\d{2}:\d{2}|Z)$/);
    if (!m) return '';
    return m[1] === 'Z' ? '+00:00' : m[1];
  }

  function sampleRouteWaypoints(route, maxPts) {
    const lat = (route && route.lat) || [];
    const lon = (route && route.lon) || [];
    const n = Math.min(lat.length, lon.length);
    if (n < 2) return [];
    const cap = Math.max(2, maxPts || 60);
    if (n <= cap) {
      const out = [];
      for (let i = 0; i < n; i++) out.push([lat[i], lon[i]]);
      return out;
    }
    const out = [];
    for (let i = 0; i < cap; i++) {
      const idx = i === cap - 1 ? n - 1 : Math.round((i / (cap - 1)) * (n - 1));
      out.push([lat[idx], lon[idx]]);
    }
    return out;
  }

  function buildPracticeRace(base) {
    if (!base || !base.route || !Array.isArray(base.route.lat) || base.route.lat.length < 2) return null;
    const baseTime = base.time || {};
    const baseText = base.text || {};
    const tzOff = extractTzOffset(baseTime.gun) || localTzStr();
    const limitMin = Math.max(1440, (Number(baseTime.limit_min) || 360) * 3);
    const shortName = base.short || base.name || base.id;
    const origTips = Array.isArray(baseText.tips) ? baseText.tips : [];
    const pracTips = [
      '按「開始定位」立即從 0:00 計時，無關門時間限制，也不影響正式比賽紀錄或個人最佳（PB）。',
      '支援中途切入賽道，App 會從切入點自動對齊距離（不補發前面 1K）。',
      '偏離賽道超過 50 公尺會語音＋震動提醒，回到 30 公尺內解除。',
      '實地練習仍保留官方轉彎導航與水站／站點語音提醒。',
      ...origTips
    ];
    return {
      id: 'prac_' + base.id,
      name: shortName + '（賽道練習）',
      short: shortName + ' 練習',
      distance_m: base.distance_m,
      start_name: base.start_name || '起點',
      finish_name: base.finish_name || '終點',
      time: {
        tz: baseTime.tz || 'local',
        tz_label: baseTime.tz_label || '當地時間',
        tz_short: baseTime.tz_short || '當地',
        gun: '2020-01-01T06:00:00' + tzOff,
        limit_min: limitMin
      },
      params: {
        target: JSON.parse(JSON.stringify(base.params && base.params.target ? base.params.target : { default: 60, options: [{ v: 60 }] })),
        delay: {
          default: 0,
          options: [{ v: 0, label: '0 分（立即起跑）' }],
          note: '賽道實地練習模式按「開始定位」立即 0:00 起跑，不設關門限制。'
        }
      },
      landmarks: (base.landmarks || []).map(l => ({
        n: l.n,
        name: l.name,
        km: l.km,
        note: l.note,
        cut: false
      })),
      sections: Array.isArray(base.sections) ? base.sections.slice() : [],
      cutoffs: [],
      aid: base.aid ? JSON.parse(JSON.stringify(base.aid)) : { labels: { w: '水' }, say: { w: '水' }, legend: [], stations: [] },
      pois: Array.isArray(base.pois) ? JSON.parse(JSON.stringify(base.pois)) : [],
      gels: Array.isArray(base.gels) ? JSON.parse(JSON.stringify(base.gels)) : [],
      plan: base.plan ? JSON.parse(JSON.stringify(base.plan)) : { model: 'grade', adjust: [], fatigue: null, tight_hint: '' },
      finish: base.finish ? JSON.parse(JSON.stringify(base.finish)) : { radius_m: 80, min_frac: 0.96 },
      text: {
        plan_note: baseText.plan_note || '',
        prep_warn: baseText.prep_warn || '',
        aid_note: baseText.aid_note || '',
        gel_pre: baseText.gel_pre || null,
        gel_note: baseText.gel_note || '',
        map_note: baseText.map_note || '',
        phases: baseText.phases || [],
        tips_title: shortName + ' 實地練習提醒',
        tips: pracTips
      },
      route: {
        lat: base.route.lat,
        lon: base.route.lon,
        elev: base.route.elev,
        total_m: base.route.total_m,
        source: base.route.source || '',
        out_and_back: !!base.route.out_and_back
      },
      waypoints: sampleRouteWaypoints(base.route, 60),
      custom: true,
      practiceOf: base.id,
      offWarnM: 50
    };
  }

  function getNextStation(R, sM, opts) {
    if (!R) return { nextPoi: null, nextAid: null, nextRestroom: null, total: 0 };
    const totalKm = (Number(R.distance_m) || (R.route && Number(R.route.total_m)) || 0) / 1000;
    const curM = Math.max(0, Number(sM) || 0);
    const aidStations = (R.aid && Array.isArray(R.aid.stations)) ? R.aid.stations : [];
    const pois = Array.isArray(R.pois) ? R.pois : [];
    const lms = Array.isArray(R.landmarks) ? R.landmarks : [];
    const isPractice = !!R.practiceOf;
    const cands = [];

    for (const p of pois) {
      if (!p || typeof p.km !== 'number') continue;
      const lap = Number(p.lap) || 0;
      const maxK = lap > 0 ? Math.floor((totalKm + 0.01 - p.km) / lap) : 0;
      for (let k = 0; k <= maxK; k++) {
        const occKm = Math.round((p.km + k * lap) * 1000) / 1000;
        if (occKm > totalKm + 0.01) break;
        const aidMatch = aidStations.find(a => Math.abs(a.km - occKm) <= 0.08);
        const icons = String(p.icons || '');
        const isWc = p.kind === 'wc_water' || p.kind === 'wc' || icons.includes('🚻');
        const tip = (isPractice ? (p.practiceTip || p.raceTip) : (p.raceTip || p.practiceTip)) || (aidMatch && aidMatch.food) || '';
        cands.push({
          id: p.id || '',
          km: occKm,
          elev: p.elev,
          lapIdx: lap > 0 ? k + 1 : 0,
          kind: p.kind || 'landmark',
          icons,
          short: p.short || p.name,
          name: (aidMatch && aidMatch.name) ? aidMatch.name : p.name,
          badges: Array.isArray(p.badges) ? p.badges : [],
          est: aidMatch ? !!aidMatch.est : !!p.est,
          isPoi: true,
          isAid: !!aidMatch || p.kind === 'aid' || p.kind === 'aid_chapel' || p.kind === 'aid_warn',
          aidN: aidMatch ? aidMatch.n : null,
          aidS: aidMatch ? aidMatch.s : '',
          isWc,
          cut: false,
          tip
        });
      }
    }

    for (const a of aidStations) {
      if (!a || typeof a.km !== 'number') continue;
      if (cands.some(c => c.isPoi && Math.abs(c.km - a.km) <= 0.08)) continue;
      cands.push({
        id: 'aid_' + a.n,
        km: a.km,
        kind: 'aid',
        icons: '💧',
        short: a.name,
        name: a.name,
        badges: a.est ? ['推估水站'] : ['官方水站'],
        est: !!a.est,
        isPoi: false,
        isAid: true,
        aidN: a.n,
        aidS: a.s || 'w',
        isWc: false,
        cut: false,
        tip: a.food || ''
      });
    }

    const hasPoiOrAid = cands.length > 0;
    if (!hasPoiOrAid) {
      for (const l of lms) {
        if (!l || typeof l.km !== 'number' || l.km <= 0) continue;
        cands.push({
          id: 'lm_' + l.n,
          km: l.km,
          kind: l.cut ? 'cut' : 'landmark',
          icons: l.cut ? '⏱' : '📍',
          short: l.name,
          name: l.name,
          badges: [],
          est: false,
          isPoi: false,
          isAid: false,
          isWc: false,
          cut: !!l.cut,
          tip: l.note || ''
        });
      }
    }

    cands.sort((a, b) => a.km - b.km);
    const lw = !!(opts && opts.loopWrap && opts.entryS > 200);
    const wr = !!(opts && opts.wrapped);
    const eM = lw ? Number(opts.entryS) : 0;
    const totM = totalKm * 1000;
    const wrap = (item, extraM) => item ? Object.assign({}, item, { distM: Math.round((extraM || 0) + item.km * 1000 - curM) }) : null;
    const pick = pred => {
      const f = cands.find(c => pred(c) && c.km * 1000 > curM - 30 && (!lw || !wr || c.km * 1000 <= eM + 30));
      if (f) return wrap(f, 0);
      if (lw && !wr && totM > 0) {
        const w = cands.find(c => pred(c) && c.km * 1000 <= eM + 30);
        if (w) return Object.assign({}, w, { distM: Math.round((totM - curM) + w.km * 1000) });
      }
      return null;
    };
    const nextAid = pick(c => c.isAid);
    const nextPoi = pick(c => c.isPoi || c.isAid || c.cut || (!hasPoiOrAid && c.km > 0));
    const nextRestroom = pick(c => c.isWc);
    return { nextPoi, nextAid, nextRestroom, total: cands.length };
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

  function getActiveRaceId() {
    try { return isNative() && g.Android.activeRace ? (g.Android.activeRace() || '') : ''; } catch (e) { return ''; }
  }

  function hasUserRunData(id) {
    if (!id) return false;
    try {
      if (isNative() && g.Android && g.Android.getPrefs) {
        const p = JSON.parse(g.Android.getPrefs(id) || '{}');
        const sp = p.splits ? (typeof p.splits === 'string' ? JSON.parse(p.splits) : p.splits) : {};
        const fin = p.finished ? (typeof p.finished === 'string' ? JSON.parse(p.finished) : p.finished) : null;
        return Object.keys(sp || {}).length > 0 || !!(fin && !fin.demo);
      }
      const spRaw = g.localStorage.getItem('rn_' + id + '.splits');
      if (spRaw) {
        const sp = JSON.parse(spRaw);
        if (sp && Object.keys(sp).length > 0) return true;
      }
      const finRaw = g.localStorage.getItem('rn_' + id + '.finished');
      if (finRaw) {
        const fin = JSON.parse(finRaw);
        if (fin && !fin.demo) return true;
      }
    } catch (e) { }
    return false;
  }

  function ensureSeeded() {
    if (isSelftest()) return;
    const prevSeed = getSeedMarker();
    if (prevSeed === SEED_VERSION) return;
    if (prevSeed) {
      // 由 tunghai_v1 / tunghai_v2 升級：僅安全清理未被使用者改名、改點、無實跑紀錄且未定位中的舊系統預載東海範本
      const cur = listRecordsRaw();
      const sysCounts = {
        custom_tunghai_4k: [57, 112],
        custom_tunghai_8k: [113, 223],
        custom_tunghai_21k: [281, 556]
      };
      const actId = getActiveRaceId();
      for (const key of Object.keys(TUNGHAI_TEMPLATES)) {
        const t = TUNGHAI_TEMPLATES[key];
        const rec = cur.find(r => r && r.id === t.id);
        if (!rec) continue;
        const wpLen = Array.isArray(rec.waypoints) ? rec.waypoints.length : 0;
        const untouched = rec.name === t.name &&
          sysCounts[t.id].includes(wpLen) &&
          actId !== rec.id &&
          !hasUserRunData(rec.id);
        if (untouched) deleteRecord(rec.id);
      }
    }
    setSeedMarker(SEED_VERSION);
  }

  function listRecords() {
    if (isSelftest()) return sortRecords(Object.values(_memStore));
    ensureSeeded();
    return listRecordsRaw();
  }

  function getTunghaiTemplateRecord(id) {
    const entry = Object.values(TUNGHAI_TEMPLATES).find(t => t.id === id);
    if (!entry) return null;
    return {
      id: entry.id,
      name: entry.name,
      targetMin: entry.targetMin,
      waypoints: buildTunghaiWaypoints(entry.laps),
      createdAt: 1730000000000,
      updatedAt: 1730000000000
    };
  }

  function getRecord(id) {
    if (!id) return null;
    if (isSelftest()) {
      if (id === 'custom_selftest' && !_memStore[id]) return JSON.parse(JSON.stringify(SELFTEST_FIXTURE));
      if (_memStore[id]) return _memStore[id];
      return getTunghaiTemplateRecord(id);
    }
    if (getSeedMarker() !== SEED_VERSION) ensureSeeded();
    const raw = getRecordRaw(id);
    if (raw) return raw;
    return getTunghaiTemplateRecord(id);
  }

  function getRace(id) {
    if (typeof id === 'string' && id.startsWith('prac_')) {
      const baseId = id.slice(5);
      const races = Array.isArray(g.RACES) ? g.RACES : [];
      const base = races.find(r => r && r.id === baseId);
      return base ? buildPracticeRace(base) : null;
    }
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
    let mapRotDeg = 0; // 地圖手動旋轉角（度，順時針為正；0=北朝上）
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
        `<button type="button" class="small wide" id="bEdClose">↺ 閉合起終點（環形路線）</button>` +
        `<details class="note-fold" id="cEdHelpFold"><summary>ℹ 畫點・拖曳與雙指旋轉手勢備註</summary><div class="note-fold-body">點地圖新增路線點、點選節點後可拖曳微調；雙指可縮放或旋轉地圖，點右下指北針回正北。</div></details>` +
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

    function edRotTrig() {
      const r = mapRotDeg * Math.PI / 180;
      return { rotRad: r, cosR: Math.cos(r), sinR: Math.sin(r) };
    }

    function screenToLatLon(sx, sy) {
      const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
      const cx = lon2px(centerLon, zoom), cy = lat2py(centerLat, zoom);
      const { cosR, sinR } = edRotTrig();
      const dsx = sx - w / 2, dsy = sy - h / 2;
      const dwx = dsx * cosR + dsy * sinR;
      const dwy = -dsx * sinR + dsy * cosR;
      const px = cx + dwx, py = cy + dwy;
      return [
        Math.max(-85, Math.min(85, Math.round(py2lat(py, zoom) * 1e6) / 1e6)),
        Math.max(-180, Math.min(180, Math.round(px2lon(px, zoom) * 1e6) / 1e6))
      ];
    }

    function latLonToScreen(lat, lon) {
      const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
      const cx = lon2px(centerLon, zoom), cy = lat2py(centerLat, zoom);
      const { cosR, sinR } = edRotTrig();
      const dx = lon2px(lon, zoom) - cx, dy = lat2py(lat, zoom) - cy;
      return [w / 2 + dx * cosR - dy * sinR, h / 2 + dx * sinR + dy * cosR];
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
      const { rotRad, cosR, sinR } = edRotTrig();
      const ax = w / 2, ay = h / 2;
      const rad = Math.hypot(ax, ay);

      // 底圖格線（旋轉感知，離線與載圖磚前永遠先畫好）
      c.fillStyle = TH.btn;
      c.fillRect(0, 0, w, h);
      const mpp = 156543.03392 * Math.cos(centerLat * Math.PI / 180) / Math.pow(2, zoom);
      const targetPx = 70;
      const rawStepM = targetPx * mpp;
      const steps = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
      const stepM = steps.find(s => s >= rawStepM) || 50000;
      const gridPx = stepM / mpp;
      const cxPx = lon2px(centerLon, zoom), cyPx = lat2py(centerLat, zoom);
      c.save();
      c.translate(ax, ay);
      c.rotate(rotRad);
      const offX = ((-cxPx % gridPx) + gridPx) % gridPx;
      const offY = ((-cyPx % gridPx) + gridPx) % gridPx;
      const gx0 = Math.floor(-rad / gridPx) * gridPx + offX;
      const gy0 = Math.floor(-rad / gridPx) * gridPx + offY;
      c.strokeStyle = TH.line; c.lineWidth = 1;
      for (let x = gx0; x <= rad; x += gridPx) { c.beginPath(); c.moveTo(x, -rad); c.lineTo(x, rad); c.stroke(); }
      for (let y = gy0; y <= rad; y += gridPx) { c.beginPath(); c.moveTo(-rad, y); c.lineTo(rad, y); c.stroke(); }
      c.restore();
      c.fillStyle = TH.sub; c.font = '11px system-ui,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'bottom';
      c.fillText(`${centerLat.toFixed(4)}, ${centerLon.toFixed(4)}`, 8, h - 8);

      // 線上 OSM 圖磚（支援旋轉；&selftest 或離線未快取時絕不發起請求）
      const online = !isSelftest() && g.navigator.onLine;
      let tileDrawn = false;
      if (!isSelftest()) {
        const tz = Math.max(4, Math.min(19, Math.round(zoom)));
        const scale = Math.pow(2, zoom - tz);
        const tileScr = 256 * scale;
        const cTx = cxPx / tileScr, cTy = cyPx / tileScr;
        const tileRad = Math.ceil(rad / tileScr) + 1;
        const x0 = Math.floor(cTx - tileRad), x1 = Math.ceil(cTx + tileRad);
        const y0 = Math.floor(cTy - tileRad), y1 = Math.ceil(cTy + tileRad);
        c.save();
        c.translate(ax, ay);
        c.rotate(rotRad);
        for (let ty = y0; ty <= y1; ty++) {
          for (let tx = x0; tx <= x1; tx++) {
            const dx = (tx - cTx) * tileScr, dy = (ty - cTy) * tileScr;
            if (drawTileWithFallback(c, tz, tx, ty, dx, dy, tileScr, queueDraw)) tileDrawn = true;
          }
        }
        c.restore();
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

      // 可點擊指北針（旋轉時提示、點擊一鍵回正北）
      const cxN = w - 28, cyN = h - 28;
      c.fillStyle = TH.card; c.globalAlpha = 0.92;
      c.beginPath(); c.arc(cxN, cyN, 17, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = Math.abs(((mapRotDeg + 180) % 360) - 180) > 2 ? TH.aid : TH.line; c.lineWidth = 1.5;
      c.beginPath(); c.arc(cxN, cyN, 17, 0, Math.PI * 2); c.stroke();
      c.save(); c.translate(cxN, cyN); c.rotate(rotRad);
      c.fillStyle = TH.bad;
      c.beginPath(); c.moveTo(0, -13); c.lineTo(-4, -5); c.lineTo(4, -5); c.closePath(); c.fill();
      c.fillStyle = TH.sub;
      c.beginPath(); c.moveTo(0, 13); c.lineTo(-3, 5); c.lineTo(3, 5); c.closePath(); c.fill();
      c.restore();
      c.fillStyle = TH.fg; c.font = '800 9px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('N', cxN, cyN + 0.5);
    }

    function setZoom(nz, anchorX, anchorY) {
      const next = Math.max(4, Math.min(19, nz));
      if (next === zoom) return;
      const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
      if (anchorX != null && anchorY != null) {
        const [la, lo] = screenToLatLon(anchorX, anchorY);
        zoom = next;
        const { cosR, sinR } = edRotTrig();
        const dsx = anchorX - w / 2, dsy = anchorY - h / 2;
        const dwx = dsx * cosR + dsy * sinR;
        const dwy = -dsx * sinR + dsy * cosR;
        centerLon = px2lon(lon2px(lo, zoom) - dwx, zoom);
        centerLat = Math.max(-85, Math.min(85, py2lat(lat2py(la, zoom) - dwy, zoom)));
      } else {
        zoom = next;
      }
      queueDraw();
    }

    // ---------- 無衝突單手／雙指手勢狀態機（支援雙指縮放＋雙指旋轉） ----------
    const pts = new Map();
    let downState = null, pinchStartDist = 0, pinchStartZoom = zoom, pinchLastMid = null;
    let pinchStartAng = 0, pinchStartRot = 0, pinchRotActive = false;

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
        pinchStartAng = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x);
        pinchStartRot = mapRotDeg;
        pinchRotActive = false;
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
        const ang = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x);
        let dAng = (ang - pinchStartAng) * 180 / Math.PI;
        if (dAng > 180) dAng -= 360;
        if (dAng < -180) dAng += 360;
        if (!pinchRotActive && Math.abs(dAng) >= 6) pinchRotActive = true;
        if (pinchRotActive) mapRotDeg = ((pinchStartRot + dAng) % 360 + 360) % 360;
        const { cosR, sinR } = edRotTrig();
        const dsx = mid[0] - pinchLastMid[0], dsy = mid[1] - pinchLastMid[1];
        const dwx = -(dsx * cosR + dsy * sinR);
        const dwy = -(-dsx * sinR + dsy * cosR);
        centerLon = px2lon(lon2px(centerLon, zoom) + dwx, zoom);
        centerLat = Math.max(-85, Math.min(85, py2lat(lat2py(centerLat, zoom) + dwy, zoom)));
        setZoom(pinchStartZoom + Math.log2(d / pinchStartDist), mid[0], mid[1]);
        pinchLastMid = mid;
        queueDraw();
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
            const { cosR, sinR } = edRotTrig();
            const dsx = x - downState.lx, dsy = y - downState.ly;
            const dwx = -(dsx * cosR + dsy * sinR);
            const dwy = -(-dsx * sinR + dsy * cosR);
            centerLon = px2lon(lon2px(centerLon, zoom) + dwx, zoom);
            centerLat = Math.max(-85, Math.min(85, py2lat(lat2py(centerLat, zoom) + dwy, zoom)));
          }
          queueDraw();
        }
        downState.lx = x; downState.ly = y;
      }
    });

    const onPtrUp = e => {
      if (downState && downState.id === e.pointerId && !downState.moved && e.type === 'pointerup') {
        const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
        if (Math.hypot(downState.sx - (w - 28), downState.sy - (h - 28)) <= 22) {
          mapRotDeg = 0;
          queueDraw();
        } else if (downState.hitIdx >= 0) {
          selectedIdx = downState.hitIdx;
          updateStats(); queueDraw();
        } else if (!panOnly) {
          pushUndo();
          waypoints.push(screenToLatLon(downState.sx, downState.sy));
          selectedIdx = waypoints.length - 1;
          updateStats(); queueDraw();
        }
      }
      pts.delete(e.pointerId);
      if (pts.size < 2) { pinchLastMid = null; pinchRotActive = false; }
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

  // ---------- 純計算轉彎導航偵測（PX=東+, PY=北+；≥48° 真實轉彎 vs 30–48° 微彎區分＋環形接縫支援） ----------
  function fmtTurnDist(m) {
    return m >= 1000 ? (m / 1000).toFixed(1) + 'K' : Math.max(10, Math.round(m / 5) * 5) + 'm';
  }

  function turnSvg(kind) {
    if (kind === 'left' || kind === 'sharp_left') {
      return '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 23V12a2 2 0 0 0-2-2H7"/><path d="M11 6l-4 4 4 4"/></svg>';
    }
    if (kind === 'right' || kind === 'sharp_right') {
      return '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 23V12a2 2 0 0 1 2-2h9"/><path d="M17 6l4 4-4 4"/></svg>';
    }
    if (kind === 'uturn') {
      return '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 23V11a5 5 0 0 0-10 0v7"/><path d="M5 14l4 4 4-4"/></svg>';
    }
    if (kind === 'finish') {
      return '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 23V5"/><path d="M7 6h13l-2.5 4.5L20 15H7"/></svg>';
    }
    if (kind === 'off') {
      return '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4L3 23h22L14 4z"/><path d="M14 11v5"/><circle cx="14" cy="19.5" r="1" fill="currentColor" stroke="none"/></svg>';
    }
    if (kind === 'gps') {
      return '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="5"/><path d="M14 3v4M14 21v4M3 14h4M21 14h4"/></svg>';
    }
    return '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 23V6"/><path d="M8.5 11.5L14 6l5.5 5.5"/></svg>';
  }

  function makeTurnObj(peakDeg, turnS, endS, distM) {
    const absDeg = Math.abs(peakDeg);
    const turnKind = absDeg >= 135 ? 'uturn' : peakDeg > 0 ? 'left' : 'right';
    const turnIcon = turnKind === 'uturn' ? '↶' : turnKind === 'left' ? '↰' : '↱';
    const dirWord = turnKind === 'uturn' ? '迴轉' : (absDeg >= 105 ? (peakDeg > 0 ? '大左轉' : '大右轉') : (peakDeg > 0 ? '左轉' : '右轉'));
    const shortWord = turnKind === 'uturn' ? '折返' : turnKind === 'left' ? '左轉' : '右轉';
    return { turnKind, icon: turnIcon, dirWord, shortWord, distM, deg: peakDeg, turnS, endS };
  }

  function makeTurnGeom(PX, PY, TOTAL) {
    const N = PX.length;
    const STEP = TOTAL / (N - 1);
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
      if (Math.hypot(v1x, v1y) < 2 || Math.hypot(v2x, v2y) < 2) return 0;
      return Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y) * 180 / Math.PI;
    };
    const findRange = (sFrom, sTo, minDeg, maxDeg, distOffset) => {
      const startIdx = Math.max(1, Math.ceil((sFrom + 4) / STEP));
      const endIdx = Math.min(N - 2, Math.floor((sTo - 15) / STEP));
      for (let i = startIdx; i <= endIdx; i++) {
        const d0 = vertexDeg(i);
        if (Math.abs(d0) < 28) continue;
        let iPeak = i, peakDeg = d0, iEnd = i;
        for (let j = i + 1; j <= N - 2 && (j - i) * STEP <= 55; j++) {
          const dj = vertexDeg(j);
          if (Math.abs(dj) >= 22 && dj * d0 > 0) {
            iEnd = j;
            if (Math.abs(dj) > Math.abs(peakDeg)) { iPeak = j; peakDeg = dj; }
          } else break;
        }
        const absPeak = Math.abs(peakDeg);
        if (absPeak < minDeg || (maxDeg != null && absPeak >= maxDeg)) { i = iEnd; continue; }
        const turnS = iPeak * STEP;
        if (turnS > sTo - 15) { i = iEnd; continue; }
        const endS = iEnd * STEP;
        const distM = (distOffset || 0) + Math.max(0, turnS - sFrom);
        return makeTurnObj(peakDeg, turnS, endS, distM);
      }
      return null;
    };
    const seamTurn = (sFrom) => {
      if (TOTAL - sFrom < 4) return null;
      const p0 = ptAt(TOTAL - arm), pc = ptAt(0), p1 = ptAt(arm);
      const v1x = pc[0] - p0[0], v1y = pc[1] - p0[1];
      const v2x = p1[0] - pc[0], v2y = p1[1] - pc[1];
      if (Math.hypot(v1x, v1y) < 2 || Math.hypot(v2x, v2y) < 2) return null;
      const seamDeg = Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y) * 180 / Math.PI;
      if (Math.abs(seamDeg) < 48) return null;
      return makeTurnObj(seamDeg, 0, arm * 0.5, TOTAL - sFrom);
    };
    return { STEP, arm, findRange, seamTurn };
  }

  function nextTurn(PX, PY, TOTAL, sM, opts) {
    if (!PX || !PY || PX.length < 2 || !(TOTAL > 0)) {
      return { kind: 'finish', turnKind: 'finish', icon: '🏁', dirWord: '抵達終點', distM: 0, deg: 0, turnS: 0, text: '即將抵達終點', subText: '最後 0m', thenTurn: null, gentleCurve: null };
    }
    const lw = !!(opts && opts.loopWrap && opts.entryS > 200);
    const wr = !!(opts && opts.wrapped);
    const eS = lw ? Number(opts.entryS) : 0;
    const sCur = Math.max(0, Math.min(TOTAL, Number(sM) || 0));
    const G = makeTurnGeom(PX, PY, TOTAL);

    const findTurnFrom = (fromS, isWrapped) => {
      if (!lw) {
        const t = G.findRange(fromS, TOTAL, 48, null, 0);
        if (t && TOTAL - fromS <= 35 && TOTAL - fromS < t.distM) return null;
        return t;
      }
      if (!isWrapped) {
        const t = G.findRange(fromS, TOTAL, 48, null, 0);
        if (t) return t;
        const st = G.seamTurn(fromS);
        if (st) return st;
        return G.findRange(0, eS, 48, null, TOTAL - fromS);
      }
      const t = G.findRange(fromS, eS, 48, null, 0);
      if (t && eS - fromS <= 35 && eS - fromS < t.distM) return null;
      return t;
    };

    const gRaw = (!lw || wr)
      ? G.findRange(sCur, lw ? eS : TOTAL, 30, 48, 0)
      : (G.findRange(sCur, TOTAL, 30, 48, 0) || G.findRange(0, eS, 30, 48, TOTAL - sCur));
    const gentleCurve = (gRaw && gRaw.distM <= 65)
      ? { dir: gRaw.deg > 0 ? '微左彎' : '微右彎', distM: Math.round(gRaw.distM), deg: gRaw.deg }
      : null;

    const t0 = findTurnFrom(sCur, wr);
    if (t0) {
      const nextStart = Math.max(t0.endS + 20, t0.turnS + 32);
      const t1Wrapped = wr || (lw && t0.turnS < sCur - 10);
      const t1 = (!lw || !t1Wrapped || nextStart < eS - 15) ? findTurnFrom(nextStart, t1Wrapped) : null;
      const gap = t1 ? ((t1.turnS >= t0.turnS ? t1.turnS : t1.turnS + TOTAL) - t0.turnS) : 9999;
      const validThen = t1 && gap <= 160 && (gap >= 45 || t1.turnKind !== t0.turnKind);
      const thenTurn = validThen
        ? { turnKind: t1.turnKind, icon: t1.icon, dirWord: t1.shortWord, distM: Math.round(gap) }
        : null;
      const thenTxt = thenTurn ? ('接著 ' + fmtTurnDist(thenTurn.distM) + ' 後' + thenTurn.dirWord) : '';
      if (t0.distM <= 16) {
        return {
          kind: t0.turnKind, turnKind: t0.turnKind, icon: t0.icon, dirWord: t0.shortWord, voiceWord: t0.dirWord,
          distM: t0.distM, deg: t0.deg, turnS: t0.turnS, endS: t0.endS,
          text: (t0.distM <= 5 ? '立即' : '10m 後') + t0.shortWord,
          subText: thenTxt || ('準備' + t0.shortWord),
          thenTurn, gentleCurve
        };
      }
      if (t0.distM <= 300) {
        return {
          kind: t0.turnKind, turnKind: t0.turnKind, icon: t0.icon, dirWord: t0.shortWord, voiceWord: t0.dirWord,
          distM: t0.distM, deg: t0.deg, turnS: t0.turnS, endS: t0.endS,
          text: fmtTurnDist(t0.distM) + ' 後' + t0.shortWord,
          subText: thenTxt || (t0.distM <= 58 ? '10m 前再次提醒轉彎' : '50m 預告・10m 轉彎'),
          thenTurn, gentleCurve
        };
      }
      const straightSub = gentleCurve
        ? ('順路' + gentleCurve.dir + '（非轉彎）· ' + fmtTurnDist(t0.distM) + ' 後' + t0.shortWord)
        : ('前方 ' + fmtTurnDist(t0.distM) + ' 後' + t0.shortWord);
      return {
        kind: 'straight', turnKind: t0.turnKind, icon: '⬆', dirWord: t0.shortWord, voiceWord: t0.dirWord,
        distM: t0.distM, deg: t0.deg, turnS: t0.turnS, endS: t0.endS,
        text: '順路直行 ' + fmtTurnDist(t0.distM),
        subText: straightSub,
        thenTurn, gentleCurve
      };
    }

    const remM = lw ? (wr ? Math.max(0, eS - sCur) : Math.max(0, (TOTAL - sCur) + eS)) : Math.max(0, TOTAL - sCur);
    const finS = lw ? eS : TOTAL;
    if (remM <= 15) {
      return { kind: 'finish', turnKind: 'finish', icon: '🏁', dirWord: '抵達終點', distM: remM, deg: 0, turnS: finS, text: '即將抵達終點', subText: '最後 ' + Math.max(0, Math.round(remM)) + 'm', thenTurn: null, gentleCurve };
    }
    if (remM <= 300) {
      return { kind: 'finish', turnKind: 'finish', icon: '🏁', dirWord: '抵達終點', distM: remM, deg: 0, turnS: finS, text: fmtTurnDist(remM) + ' 後抵達終點', subText: '終點就在前方', thenTurn: null, gentleCurve };
    }
    return {
      kind: 'straight', turnKind: 'finish', icon: '⬆', dirWord: '抵達終點', distM: remM, deg: 0, turnS: finS,
      text: '順路直行 ' + fmtTurnDist(remM),
      subText: gentleCurve ? ('順路' + gentleCurve.dir + '（非轉彎）· 直達終點') : '直達終點',
      thenTurn: null, gentleCurve
    };
  }

  // ---------- 多畫布即時街道導航地圖（所有賽事與自訂路線共用，Google Maps 風格手勢＋羅盤） ----------
  let navViewMode = 'heading';
  let liveCompassDeg = null;
  let liveCompassTs = 0;
  const VIEW_MODE_LABEL = { heading: '🧭 跑向朝上', north: '⬆ 北朝上', overview: '🗺 全圖' };
  const rmMap = new WeakMap();
  const rmCanvases = new Set();
  let lastDrawnCanvas = null;

  function setCompassHeading(deg) {
    if (deg == null || !Number.isFinite(Number(deg))) return;
    const norm = ((Number(deg) % 360) + 360) % 360;
    if (liveCompassDeg == null) liveCompassDeg = norm;
    else {
      const diff = ((norm - liveCompassDeg + 540) % 360) - 180;
      liveCompassDeg = (liveCompassDeg + diff * 0.35 + 360) % 360;
    }
    liveCompassTs = Date.now();
    for (const cv of rmCanvases) {
      const st = rmMap.get(cv);
      if (st && st.lastOpts && cv.clientWidth > 0 && cv.clientHeight > 0 && st.follow && !st.manualRotActive) {
        queueRaceDraw(st);
      }
    }
  }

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

  function effectiveRotDeg(st) {
    if (st && st.manualRotActive) return st.manualRotDeg || 0;
    if (navViewMode === 'heading' && st && st.headingDeg != null) return (-st.headingDeg + 360) % 360;
    return 0;
  }

  function syncNavButtons(st) {
    if (!st) return;
    if (st.viewModeBtn) st.viewModeBtn.textContent = VIEW_MODE_LABEL[navViewMode] || VIEW_MODE_LABEL.heading;
    if (st.centerBtn) st.centerBtn.hidden = (st.follow && !st.manualRotActive && navViewMode !== 'overview');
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
      st.manualRotActive = false;
      st.manualRotDeg = 0;
      st.userZoomed = false;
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
      st.manualRotActive = false;
      st.manualRotDeg = 0;
      st.userZoomed = false;
      st.zoom = 16.5;
      st.lastInteractAt = 0;
      syncNavButtons(st);
      if (st.lastOpts && c.clientWidth > 0 && c.clientHeight > 0) drawRaceMap(st.lastOpts);
    }
  }

  function resetNorth(cv) {
    const targets = cv ? [cv] : [...rmCanvases];
    for (const c of targets) {
      const st = rmMap.get(c);
      if (!st) continue;
      const curRot = effectiveRotDeg(st);
      const offNorth = Math.abs(((curRot + 180) % 360) - 180) > 2;
      if (offNorth) {
        st.manualRotActive = false;
        st.manualRotDeg = 0;
        if (navViewMode === 'heading') navViewMode = 'north';
        st.lastInteractAt = st.follow ? 0 : Date.now();
      } else {
        // 已朝正北時點指北針 → 回到「跑向朝上」並跟隨（Google Maps 雙態切換）
        navViewMode = 'heading';
        st.manualRotActive = false;
        st.manualRotDeg = 0;
        st.follow = true;
        st.lastInteractAt = 0;
      }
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
      headingDeg: st ? st.headingDeg : null,
      rotDeg: st ? effectiveRotDeg(st) : 0,
      manualRotActive: st ? !!st.manualRotActive : false,
      compassDeg: liveCompassDeg
    };
  }

  function getLastMapLabels(cv) {
    const el = typeof cv === 'string'
      ? (g.document ? g.document.getElementById(cv) : null)
      : (cv || lastDrawnCanvas || [...rmCanvases].find(c => c.clientWidth > 0) || [...rmCanvases][0]);
    const st = el ? rmMap.get(el) : null;
    return st && Array.isArray(st.lastLabelBoxes) ? st.lastLabelBoxes.slice() : [];
  }

  function getLastMapDebug(cv) {
    const el = typeof cv === 'string'
      ? (g.document ? g.document.getElementById(cv) : null)
      : (cv || lastDrawnCanvas || [...rmCanvases].find(c => c.clientWidth > 0) || [...rmCanvases][0]);
    const st = el ? rmMap.get(el) : null;
    if (!st || !st.lastMapDebug) return { pills: [], pins: [] };
    return {
      pills: st.lastMapDebug.pills.slice(),
      pins: st.lastMapDebug.pins.slice()
    };
  }

  function getLastArrowAngle(cv) {
    const el = typeof cv === 'string'
      ? (g.document ? g.document.getElementById(cv) : null)
      : (cv || lastDrawnCanvas || [...rmCanvases].find(c => c.clientWidth > 0) || [...rmCanvases][0]);
    const st = el ? rmMap.get(el) : null;
    return st && typeof st.lastArrowAng === 'number' ? st.lastArrowAng : null;
  }

  function detachFollowCenter(st, cv) {
    if (!st.follow || st.camLat == null || st.camLon == null) return;
    const h = cv.clientHeight || 300;
    const oldAy = navViewMode === 'heading' ? h * 0.66 : h * 0.52;
    const dAy = h * 0.5 - oldAy;
    if (Math.abs(dAy) > 0.5) {
      const rotRad = effectiveRotDeg(st) * Math.PI / 180;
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
        userZoomed: false,
        manualRotActive: false,
        manualRotDeg: 0,
        camLat: null,
        camLon: null,
        headingDeg: null,
        lastSM: 0,
        lastInteractAt: 0,
        drawQueued: false,
        lastOpts: null,
        compassHit: null,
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
      let pStartAng = 0, pStartRot = 0, pRotEngaged = false;
      let lastTapT = 0, lastTapX = 0, lastTapY = 0;

      const rotTrig = () => {
        const rotRad = effectiveRotDeg(st) * Math.PI / 180;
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
        const next = Math.max(10, Math.min(19, nz));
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
          pStartAng = Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x);
          pStartRot = effectiveRotDeg(st);
          pRotEngaged = false;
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
          const ang = Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x);
          let dAng = (ang - pStartAng) * 180 / Math.PI;
          if (dAng > 180) dAng -= 360;
          if (dAng < -180) dAng += 360;
          detachFollowCenter(st, cv);
          if (navViewMode === 'overview') st.overviewManual = true;
          st.userZoomed = true;
          st.lastInteractAt = Date.now();
          if (!pRotEngaged && Math.abs(dAng) >= 6) pRotEngaged = true;
          if (pRotEngaged) {
            st.manualRotActive = true;
            st.manualRotDeg = ((pStartRot + dAng) % 360 + 360) % 360;
          }
          panScreen(m[0] - pm[0], m[1] - pm[1]);
          setZoomAt(st.zoom + Math.log2(d / pd), m[0], m[1]);
          pd = d; pm = m;
          if (st.lastOpts) drawRaceMap(st.lastOpts);
        }
      });

      const up = e => {
        if (e.type === 'pointerup' && pts.size === 1 && !dragMoved) {
          const pt = pts.get(e.pointerId);
          if (pt) {
            // 1. 點擊畫布上的指北針 → 回正北或切回跑向朝上（Google Maps 邏輯）
            if (st.compassHit && Math.hypot(pt.sx - st.compassHit.x, pt.sy - st.compassHit.y) <= st.compassHit.r + 8) {
              resetNorth(cv);
              pts.delete(e.pointerId);
              return;
            }
            // 2. 雙擊放大（Google Maps 單手手勢）
            const now = Date.now();
            if (now - lastTapT < 300 && Math.hypot(pt.sx - lastTapX, pt.sy - lastTapY) < 30) {
              lastTapT = 0;
              detachFollowCenter(st, cv);
              st.userZoomed = true;
              st.lastInteractAt = now;
              setZoomAt(st.zoom + 1.0, pt.sx, pt.sy);
              if (st.lastOpts) drawRaceMap(st.lastOpts);
            } else {
              lastTapT = now; lastTapX = pt.sx; lastTapY = pt.sy;
            }
          }
        }
        pts.delete(e.pointerId);
        if (pts.size < 2) { pm = null; pRotEngaged = false; }
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);

      cv.addEventListener('wheel', e => {
        e.preventDefault();
        const r = cv.getBoundingClientRect();
        detachFollowCenter(st, cv);
        if (navViewMode === 'overview') st.overviewManual = true;
        st.userZoomed = true;
        st.lastInteractAt = Date.now();
        setZoomAt(st.zoom + (e.deltaY < 0 ? 0.6 : -0.6), e.clientX - r.left, e.clientY - r.top);
        if (st.lastOpts) drawRaceMap(st.lastOpts);
      }, { passive: false });
    }

    if (st.zoomInBtn) st.zoomInBtn.onclick = () => {
      st.zoom = Math.max(10, Math.min(19, st.zoom + 0.75));
      st.userZoomed = true;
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
      st.zoom = Math.max(10, Math.min(19, st.zoom - 0.75));
      st.userZoomed = true;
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
    lastDrawnCanvas = cv;

    const { statusEl, PX, PY, TOTAL, sM, rawLat, rawLon, acc, bearing, bearingAge, speed, LON0, LAT0, CX, dev, offWarnActive, mode, LM, AID, entryS, loopWrap, wrapped } = opts;
    const isLw = !!(loopWrap && entryS > 200);
    const isWr = !!wrapped;
    const eS = isLw ? Math.max(0, Math.min(TOTAL, Number(entryS) || 0)) : 0;
    const POIS = Array.isArray(opts.POIS) ? opts.POIS : [];
    const N = PX.length;
    if (N < 2) return;
    const LAT = Array.isArray(opts.LAT) && opts.LAT.length === N ? opts.LAT : PY.map(y => LAT0 + y / 110574);
    const LON = Array.isArray(opts.LON) && opts.LON.length === N ? opts.LON : PX.map(x => LON0 + x / (CX * 111320));
    const CT = readThemeColors();
    const docEl = g.document.documentElement;
    const isDark = docEl.getAttribute('data-theme') === 'dark' ||
      (docEl.getAttribute('data-theme') !== 'light' && g.matchMedia && g.matchMedia('(prefers-color-scheme: dark)').matches);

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

    // 指向角：即時手機羅盤朝向優先（Google Maps 邏輯，站定/慢跑也能準確朝前）→ 新鮮高速 GPS 航向 → 路線切線
    const compassFresh = liveCompassDeg != null && (Date.now() - liveCompassTs < 8000);
    const gpsBearingFresh = mode === 'gps' && bearing != null && bearing >= 0 &&
      (bearingAge == null || bearingAge < 0 || bearingAge <= 5) &&
      (speed == null || speed < 0 || speed >= 1.8);
    const useCompass = compassFresh && (!gpsBearingFresh || mode === 'idle');
    const targetHeading = gpsBearingFresh
      ? bearing
      : useCompass
        ? liveCompassDeg
        : routeForwardDeg(PX, PY, TOTAL, sClamped);

    if (st.headingDeg == null || useCompass || mode === 'demo' || mode === 'manual' || Math.abs(sClamped - st.lastSM) > 80) {
      st.headingDeg = targetHeading;
    } else if (st.follow && !st.manualRotActive) {
      const diff = ((targetHeading - st.headingDeg + 540) % 360) - 180;
      if (Math.abs(diff) > 0.5) st.headingDeg = (st.headingDeg + diff * 0.35 + 360) % 360;
    }
    st.lastSM = sClamped;

    // 10 秒無操作自動回我位置（僅在跑動中且非全圖）
    if ((!st.follow || st.manualRotActive) && navViewMode !== 'overview' && (mode === 'gps' || mode === 'demo') && st.lastInteractAt > 0 && (Date.now() - st.lastInteractAt >= 10000)) {
      st.follow = true;
      st.manualRotActive = false;
      st.manualRotDeg = 0;
      st.lastInteractAt = 0;
    }

    const turn = nextTurn(PX, PY, TOTAL, sClamped, { loopWrap: isLw, entryS: eS, wrapped: isWr });

    // Google Maps 轉彎動態自動縮放：靠近轉彎（≤80m）微放大看清路口，直路放寬視野
    if (st.follow && !st.userZoomed && navViewMode === 'heading' && !st.manualRotActive) {
      const targetZ = (turn && turn.turnKind !== 'finish' && turn.distM <= 80) ? 17.1 : 16.5;
      st.zoom += (targetZ - st.zoom) * 0.25;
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
      const padL = 36, padR = Math.min(82, Math.max(62, Math.round(w * 0.22))), padT = 44, padB = 56;
      const fitZoom = Math.max(10, Math.min(18.5, 15 + Math.log2(Math.min(Math.max(40, w - padL - padR) / bw, Math.max(40, h - padT - padB) / bh))));
      if (!st.overviewManual || st.camLat == null || st.camLon == null) {
        st.zoom = fitZoom;
        const zScale = Math.pow(2, fitZoom - 15);
        const shiftWx = ((padL - padR) / 2) / zScale;
        const shiftWy = ((padT - padB) / 2) / zScale;
        st.camLat = Math.max(-85, Math.min(85, py2lat((by0 + by1) / 2 - shiftWy, 15)));
        st.camLon = px2lon((bx0 + bx1) / 2 - shiftWx, 15);
      }
      effZoom = st.zoom;
      ax = w / 2; ay = h / 2;
      rotRad = st.manualRotActive ? (st.manualRotDeg * Math.PI / 180) : 0;
    } else {
      effZoom = Math.max(10, Math.min(19, st.zoom));
      if (st.follow || st.camLat == null || st.camLon == null) {
        const useRaw = mode === 'gps' && rawLat != null && rawLon != null && dev != null && dev > 35;
        st.camLat = useRaw ? rawLat : curLat;
        st.camLon = useRaw ? rawLon : curLon;
      }
      if (st.follow && !st.manualRotActive) {
        ax = w / 2;
        ay = navViewMode === 'heading' ? h * 0.66 : h * 0.52;
      } else {
        ax = w / 2;
        ay = h / 2;
      }
      rotRad = effectiveRotDeg(st) * Math.PI / 180;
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

    // 2. OSM 街道圖磚（深色主題自動壓暗降低刺眼、提高賽道對比度）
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

      if (tileDrawn && isDark) {
        c.fillStyle = 'rgba(11, 15, 17, 0.30)';
        c.fillRect(0, 0, w, h);
      }
    }

    const scrPts = new Array(N);
    for (let i = 0; i < N; i++) scrPts[i] = latLonToScreen(LAT[i], LON[i]);
    const [snapSx, snapSy] = latLonToScreen(curLat, curLon);

    // 3. 未跑路線底線（Google Maps 高對比深色描邊 + 柔紫主線）
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(6, 14, 20, 0.82)'; c.lineWidth = 9;
    c.beginPath();
    for (let i = 0; i < N; i++) { if (i === 0) c.moveTo(scrPts[i][0], scrPts[i][1]); else c.lineTo(scrPts[i][0], scrPts[i][1]); }
    c.stroke();
    c.strokeStyle = CT.plan; c.lineWidth = 5; c.globalAlpha = 0.72;
    c.beginPath();
    for (let i = 0; i < N; i++) { if (i === 0) c.moveTo(scrPts[i][0], scrPts[i][1]); else c.lineTo(scrPts[i][0], scrPts[i][1]); }
    c.stroke();
    c.globalAlpha = 1;

    // 4. 已完成路段（環形中途切入則從 entryS 起畫，並支援跨起終點接縫）
    const ptScrAt = s => {
      const sc = Math.max(0, Math.min(TOTAL, s));
      const f = sc / STEP, ii = Math.min(N - 2, Math.floor(f)), tt = f - ii;
      return latLonToScreen(LAT[ii] + (LAT[ii + 1] - LAT[ii]) * tt, LON[ii] + (LON[ii + 1] - LON[ii]) * tt);
    };
    const traceSeg = (s0, s1) => {
      if (s1 <= s0 + 0.5) return;
      const p0 = ptScrAt(s0), p1 = ptScrAt(s1);
      c.beginPath();
      c.moveTo(p0[0], p0[1]);
      for (let i = Math.floor(s0 / STEP) + 1; i < N; i++) {
        const si = i * STEP;
        if (si > s0 && si < s1) c.lineTo(scrPts[i][0], scrPts[i][1]);
      }
      c.lineTo(p1[0], p1[1]);
      c.stroke();
    };
    const runShown = isLw ? (isWr ? (TOTAL - eS + sClamped) : Math.max(0, sClamped - eS)) : sClamped;
    if (runShown > 0) {
      const drawDone = () => {
        if (isLw) {
          if (isWr) { traceSeg(eS, TOTAL); traceSeg(0, sClamped); }
          else traceSeg(eS, sClamped);
        } else {
          traceSeg(0, sClamped);
        }
      };
      c.strokeStyle = 'rgba(6, 14, 20, 0.75)'; c.lineWidth = 8.5;
      drawDone();
      c.strokeStyle = CT.ok; c.lineWidth = 4.5; c.globalAlpha = 0.52;
      drawDone();
      c.globalAlpha = 1;
    }

    // 5. 前方 300m 高亮引導段（Google Maps 亮青導航線＋行進箭頭；環形未回起點時無縫跨過起終點接縫）
    const hiPts = [];
    const pushSegPts = (s0, s1) => {
      if (s1 <= s0 + 0.5) return;
      if (!hiPts.length) hiPts.push(ptScrAt(s0));
      for (let i = Math.floor(s0 / STEP) + 1; i < N; i++) {
        const si = i * STEP;
        if (si > s0 && si < s1) hiPts.push(scrPts[i]);
      }
      hiPts.push(ptScrAt(s1));
    };
    if (isLw) {
      if (!isWr) {
        if (sClamped + 300 <= TOTAL) pushSegPts(sClamped, sClamped + 300);
        else {
          pushSegPts(sClamped, TOTAL);
          pushSegPts(0, Math.min(eS, sClamped + 300 - TOTAL));
        }
      } else {
        pushSegPts(sClamped, Math.min(eS, sClamped + 300));
      }
    } else {
      const sHiEnd = Math.min(TOTAL, sClamped + 300);
      if (sHiEnd > sClamped + 1) pushSegPts(sClamped, sHiEnd);
    }
    if (hiPts.length >= 2) {
      const drawHi = () => {
        c.beginPath();
        for (let i = 0; i < hiPts.length; i++) { if (i === 0) c.moveTo(hiPts[i][0], hiPts[i][1]); else c.lineTo(hiPts[i][0], hiPts[i][1]); }
        c.stroke();
      };
      c.strokeStyle = 'rgba(0, 229, 255, 0.28)'; c.lineWidth = 15; drawHi();
      c.strokeStyle = '#04131c'; c.lineWidth = 11.5; drawHi();
      c.strokeStyle = '#00e5ff'; c.lineWidth = 6.5; drawHi();

      let accPx = 24;
      for (let i = 1; i < hiPts.length; i++) {
        const x0 = hiPts[i - 1][0], y0 = hiPts[i - 1][1], x1 = hiPts[i][0], y1 = hiPts[i][1];
        const seg = Math.hypot(x1 - x0, y1 - y0);
        if (seg < 1) continue;
        const ang = Math.atan2(y1 - y0, x1 - x0);
        let d = 0;
        while (d + (44 - accPx) <= seg) {
          d += (44 - accPx);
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

    let turnScr = null;
    if (turn && turn.turnKind !== 'finish' && turn.distM <= 300) {
      const tf = turn.turnS / STEP, ti = Math.min(N - 2, Math.floor(tf)), tt = tf - ti;
      const tLat = LAT[ti] + (LAT[ti + 1] - LAT[ti]) * tt;
      const tLon = LON[ti] + (LON[ti + 1] - LON[ti]) * tt;
      turnScr = latLonToScreen(tLat, tLon);
    }

    // 6. 補給站、重要站點、地標與起終點徽章（分級語意標記 ＋ 2D 碰撞避讓）
    const placedBoxes = [
      { x0: 6, y0: h - 74, x1: 148, y1: h - 6 }
    ];
    const cvRect = cv.getBoundingClientRect ? cv.getBoundingClientRect() : null;
    let hudReserved = false;
    if (cvRect && cvRect.width > 0 && cv.parentElement) {
      const btns = cv.parentElement.querySelectorAll('button');
      for (const b of btns) {
        if (!b || b.hidden) continue;
        const r = b.getBoundingClientRect();
        if (!r || r.width <= 0 || r.height <= 0) continue;
        placedBoxes.push({
          x0: Math.max(0, r.left - cvRect.left - 4),
          y0: Math.max(0, r.top - cvRect.top - 4),
          x1: Math.min(w, r.right - cvRect.left + 4),
          y1: Math.min(h, r.bottom - cvRect.top + 4)
        });
        hudReserved = true;
      }
    }
    if (!hudReserved) {
      const centerVis = st.centerBtn ? !st.centerBtn.hidden : (!st.follow || st.manualRotActive || navViewMode === 'overview');
      const isPgMap = cv.id === 'customRaceMap';
      placedBoxes.push(
        { x0: 6, y0: 6, x1: 132, y1: 48 },
        { x0: w - 108, y0: 6, x1: w - 4, y1: (isPgMap && centerVis) ? 244 : 195 }
      );
      if (!st.follow && !isPgMap) placedBoxes.push({ x0: w - 132, y0: h - 50, x1: w - 4, y1: h - 4 });
    }

    const puckPt = (mode === 'gps' && rawLat != null && rawLon != null)
      ? latLonToScreen(rawLat, rawLon)
      : [snapSx, snapSy];
    placedBoxes.push({ x0: puckPt[0] - 24, y0: puckPt[1] - 24, x1: puckPt[0] + 24, y1: puckPt[1] + 24 });
    const pinBoxes = [];
    if (turnScr) {
      placedBoxes.push({ x0: turnScr[0] - 16, y0: turnScr[1] - 16, x1: turnScr[0] + 16, y1: turnScr[1] + 16 });
      pinBoxes.push({ label: '轉彎' + turn.icon, x0: turnScr[0] - 13, y0: turnScr[1] - 13, x1: turnScr[0] + 13, y1: turnScr[1] + 13 });
    }

    st.lastLabelBoxes = [];
    st.lastMapDebug = { pills: st.lastLabelBoxes, pins: pinBoxes };

    const fillRoundRect = (x, y, bw, bh, rad) => {
      const r = Math.min(rad, bw / 2, bh / 2);
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + bw - r, y);
      c.quadraticCurveTo(x + bw, y, x + bw, y + r);
      c.lineTo(x + bw, y + bh - r);
      c.quadraticCurveTo(x + bw, y + bh, x + bw - r, y + bh);
      c.lineTo(x + r, y + bh);
      c.quadraticCurveTo(x, y + bh, x, y + bh - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    };

    const placeLabelBox = (ax, ay, bw, bh, margin = 4) => {
      const clampX = x => Math.max(6, Math.min(w - 6 - bw, x));
      const clampY = y => Math.max(6, Math.min(h - 6 - bh, y));
      const cands = [
        // 第一圈：至少一軸距離中心 >= 14px，避開自身 ±9px 圖釘 + 4px 邊距
        [ax + 14, ay - bh / 2],
        [ax - 14 - bw, ay - bh / 2],
        [ax - bw / 2, ay - 14 - bh],
        [ax - bw / 2, ay + 14],
        [ax + 12, ay - 14 - bh],
        [ax - 12 - bw, ay - 14 - bh],
        [ax + 12, ay + 14],
        [ax - 12 - bw, ay + 14],
        [ax + 14, ay - bh - 6],
        [ax - 14 - bw, ay - bh - 6],
        [ax + 14, ay + 6],
        [ax - 14 - bw, ay + 6],
        [clampX(ax - bw / 2), ay - 14 - bh],
        [clampX(ax - bw / 2), ay + 14]
      ];
      for (const d of [24, 34, 46]) {
        const dDiag = Math.round(d * 0.8);
        cands.push(
          [ax + d, ay - bh / 2],
          [ax - d - bw, ay - bh / 2],
          [ax - bw / 2, ay - d - bh],
          [ax - bw / 2, ay + d],
          [ax + dDiag, ay - d - bh],
          [ax - dDiag - bw, ay - d - bh],
          [ax + dDiag, ay + d],
          [ax - dDiag - bw, ay + d],
          [clampX(ax - bw / 2), ay - d - bh],
          [clampX(ax - bw / 2), ay + d],
          [ax + d, clampY(ay - bh / 2)],
          [ax - d - bw, clampY(ay - bh / 2)]
        );
      }
      for (const [x0, y0] of cands) {
        const x1 = x0 + bw, y1 = y0 + bh;
        if (x0 < 4 || x1 > w - 4 || y0 < 4 || y1 > h - 4) continue;
        let hit = false;
        for (const q of placedBoxes) {
          if (!(x1 + margin <= q.x0 || x0 - margin >= q.x1 || y1 + margin <= q.y0 || y0 - margin >= q.y1)) {
            hit = true;
            break;
          }
        }
        if (!hit) {
          const box = { x0, y0, x1, y1 };
          placedBoxes.push(box);
          return box;
        }
      }
      return null;
    };

    const drawPill = (ax, ay, text, fg, bg, border, alpha = 0.94) => {
      c.font = '700 10.5px system-ui,sans-serif';
      const tw = c.measureText(text).width;
      const bw = Math.ceil(tw + 12), bh = 18;
      const box = placeLabelBox(ax, ay, bw, bh, 4);
      if (!box) return null;
      st.lastLabelBoxes.push({ text, x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 });
      const nx = Math.max(box.x0, Math.min(ax, box.x1));
      const ny = Math.max(box.y0, Math.min(ay, box.y1));
      const dist = Math.hypot(nx - ax, ny - ay);
      c.save();
      if (dist > 16) {
        const ux = (nx - ax) / dist, uy = (ny - ay) / dist;
        c.globalAlpha = 0.72;
        c.strokeStyle = border;
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(ax + ux * 8.5, ay + uy * 8.5);
        c.lineTo(nx, ny);
        c.stroke();
      }
      c.globalAlpha = alpha;
      c.fillStyle = bg;
      fillRoundRect(box.x0, box.y0, bw, bh, 6);
      c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = border;
      c.lineWidth = 1.2;
      fillRoundRect(box.x0, box.y0, bw, bh, 6);
      c.stroke();
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2 + 0.5);
      c.restore();
      return box;
    };

    // 6a. 起終點 S / F 徽章（最優先）
    const drawBadge = (sx, sy, bg, txt) => {
      c.fillStyle = bg; c.strokeStyle = CT.bg; c.lineWidth = 2;
      c.beginPath(); c.arc(sx, sy, 10, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#06251a'; c.font = '800 10px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(txt, sx, sy + 0.5);
      placedBoxes.push({ x0: sx - 11, y0: sy - 11, x1: sx + 11, y1: sy + 11 });
      pinBoxes.push({ label: txt, x0: sx - 10, y0: sy - 10, x1: sx + 10, y1: sy + 10 });
    };
    const sPt = scrPts[0], fPt = scrPts[N - 1];
    const sfClose = Math.hypot(fPt[0] - sPt[0], fPt[1] - sPt[1]) < 14;
    drawBadge(sPt[0] + (sfClose ? -9 : 0), sPt[1] + (sfClose ? -5 : 0), '#3ddc97', 'S');
    drawBadge(fPt[0] + (sfClose ? 9 : 0), fPt[1] + (sfClose ? 5 : 0), '#ff6b5e', 'F');

    // Pass 1（6b/6c/6d）：先畫出所有 POI/AID/LM 圖釘與圓點，並全部註冊進 placedBoxes 與 pinBoxes
    const poiTheme = (kind) => {
      if (kind === 'hq' || kind === 'med') return { pin: '#ffc24a', fg: '#1b1400', bg: '#ffc24a', bd: '#1b1400', ico: kind === 'med' ? '➕' : '🏁' };
      if (kind === 'aid_chapel' || kind === 'aid') return { pin: '#0284c7', fg: isDark ? '#e0f2fe' : '#0c4a6e', bg: isDark ? '#0c2d48' : '#e0f2fe', bd: '#38bdf8', ico: '💧' };
      if (kind === 'aid_warn') return { pin: '#b45309', fg: isDark ? '#fef3c7' : '#78350f', bg: isDark ? '#451a03' : '#fef3c7', bd: '#f59e0b', ico: '💧' };
      if (kind === 'wc_water' || kind === 'wc') return { pin: '#0d9488', fg: isDark ? '#ccfbf1' : '#0f5132', bg: isDark ? '#0b332e' : '#ccfbf1', bd: '#2dd4bf', ico: '🚻' };
      if (kind === 'summit' || kind === 'climb') return { pin: '#c2410c', fg: isDark ? '#ffedd5' : '#7c2d12', bg: isDark ? '#3b190b' : '#ffedd5', bd: '#fb923c', ico: '⛰' };
      return { pin: '#475569', fg: CT.fg, bg: CT.card, bd: CT.sub, ico: '↱' };
    };

    const pendingPills = [];
    const drawnPois = [];
    for (const p of POIS) {
      if (!p || typeof p.km !== 'number') continue;
      if (p.kind === 'turn' && (effZoom < 15.6 || navViewMode === 'overview')) continue;
      let px, py;
      if (typeof p.lat === 'number' && typeof p.lon === 'number') {
        [px, py] = latLonToScreen(p.lat, p.lon);
      } else {
        const pf = Math.min(TOTAL, Math.max(0, p.km * 1000)) / STEP;
        const pi = Math.min(N - 2, Math.floor(pf)), pt = pf - pi;
        [px, py] = latLonToScreen(LAT[pi] + (LAT[pi + 1] - LAT[pi]) * pt, LON[pi] + (LON[pi + 1] - LON[pi]) * pt);
      }
      if (px < -24 || px > w + 24 || py < -24 || py > h + 24) continue;
      if (drawnPois.some(d => (typeof p.lat === 'number' && typeof d.lat === 'number' && Math.hypot(p.lat - d.lat, p.lon - d.lon) < 0.00018) || Math.hypot(px - d.x, py - d.y) < 18)) continue;
      drawnPois.push({ x: px, y: py, lat: p.lat, lon: p.lon });

      const th = poiTheme(p.kind);
      // 0.00K 主場若與 S/F 重疊，往右微偏 16px 畫出主場圖釘以免完全被 S/F 蓋住
      let pinX = px, pinY = py;
      if (Math.hypot(px - sPt[0], py - sPt[1]) < 16) {
        pinX += 16;
        pinY -= 12;
      }
      c.fillStyle = th.pin; c.strokeStyle = '#ffffff'; c.lineWidth = 2;
      c.beginPath(); c.arc(pinX, pinY, 8, 0, Math.PI * 2); c.fill(); c.stroke();
      c.font = '700 9px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = p.kind === 'hq' ? '#1b1400' : '#ffffff';
      c.fillText(th.ico, pinX, pinY + 0.5);
      placedBoxes.push({ x0: pinX - 9, y0: pinY - 9, x1: pinX + 9, y1: pinY + 9 });
      pinBoxes.push({ label: p.short || p.name || p.id || 'POI', x0: pinX - 9, y0: pinY - 9, x1: pinX + 9, y1: pinY + 9 });

      const overviewMajor = ['hq', 'med', 'aid_chapel', 'aid', 'aid_warn', 'wc_water', 'wc', 'summit'].includes(p.kind);
      if (effZoom >= 14.2 || (navViewMode === 'overview' && overviewMajor)) {
        const shortTxt = (p.icons ? (p.icons.slice(0, 2) + ' ') : '') + (p.short || p.name || '');
        pendingPills.push({ ax: pinX, ay: pinY, text: shortTxt, fg: th.fg, bg: th.bg, border: th.bd, alpha: 0.95 });
      }
    }
    if (isLw) {
      const ePt = ptScrAt(eS);
      let ex = ePt[0], ey = ePt[1];
      if (drawnPois.some(d => Math.hypot(ex - d.x, ey - d.y) < 16)) {
        ex += 14;
        ey += 10;
      }
      drawBadge(ex, ey, '#ffc24a', '起');
    }

    // 6c. 官方／練習水站 AID（22 個無 POIS 賽事主力；若與已畫 POIS 重合則不重複畫）
    const drawnAid = [];
    if (Array.isArray(AID) && AID.length) {
      for (const a of AID) {
        if (a.km < 0 || a.km * 1000 > TOTAL) continue;
        const af = (a.km * 1000) / STEP, ai = Math.min(N - 2, Math.floor(af)), at = af - ai;
        const [asx, asy] = latLonToScreen(LAT[ai] + (LAT[ai + 1] - LAT[ai]) * at, LON[ai] + (LON[ai + 1] - LON[ai]) * at);
        if (asx < -20 || asx > w + 20 || asy < -20 || asy > h + 20) continue;
        if (drawnPois.some(d => Math.hypot(asx - d.x, asy - d.y) < 18)) continue;
        if (drawnAid.some(([px, py]) => Math.hypot(asx - px, asy - py) < 20)) continue;
        drawnAid.push([asx, asy]);
        c.fillStyle = '#0ea5e9'; c.strokeStyle = '#ffffff'; c.lineWidth = 2;
        c.beginPath(); c.arc(asx, asy, 6.5, 0, Math.PI * 2); c.fill(); c.stroke();
        placedBoxes.push({ x0: asx - 7.5, y0: asy - 7.5, x1: asx + 7.5, y1: asy + 7.5 });
        pinBoxes.push({ label: a.name || ('水站' + a.n), x0: asx - 7.5, y0: asy - 7.5, x1: asx + 7.5, y1: asy + 7.5 });
        if (effZoom >= 14.0) {
          const nm = String(a.name || '').replace(/（.*?）/g, '').slice(0, 8);
          const lbl = `💧 ${a.n} ${nm || ('水站' + a.n)}`;
          pendingPills.push({ ax: asx, ay: asy, text: lbl, fg: isDark ? '#e0f2fe' : '#0c4a6e', bg: isDark ? '#0c2d48' : '#e0f2fe', border: '#38bdf8', alpha: 0.92 });
        }
      }
    }

    // 6d. 地標 LM（已由 POIS/AID 覆蓋者僅畫 4px 小點，關門點與其餘地標走碰撞避讓）
    if (Array.isArray(LM)) {
      const drawnLm = [];
      for (const l of LM) {
        if (l.km <= 0 || l.km * 1000 >= TOTAL - 50) continue;
        const lf = (l.km * 1000) / STEP, li = Math.min(N - 2, Math.floor(lf)), lt = lf - li;
        const [sx, sy] = latLonToScreen(LAT[li] + (LAT[li + 1] - LAT[li]) * lt, LON[li] + (LON[li + 1] - LON[li]) * lt);
        if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;
        if (drawnLm.some(([px, py]) => Math.hypot(sx - px, sy - py) < 34)) continue;
        drawnLm.push([sx, sy]);
        c.fillStyle = l.cut ? CT.bad : CT.card; c.strokeStyle = l.cut ? '#ffffff' : CT.sub; c.lineWidth = 1.5;
        c.beginPath(); c.arc(sx, sy, 4, 0, Math.PI * 2); c.fill(); c.stroke();
        placedBoxes.push({ x0: sx - 5, y0: sy - 5, x1: sx + 5, y1: sy + 5 });
        pinBoxes.push({ label: l.name || (l.km + 'K'), x0: sx - 5, y0: sy - 5, x1: sx + 5, y1: sy + 5 });
        if (POIS.length > 0 && !l.cut) continue;
        const covered = drawnPois.some(d => Math.hypot(sx - d.x, sy - d.y) < 20) || drawnAid.some(([px, py]) => Math.hypot(sx - px, sy - py) < 20);
        if (covered && !l.cut) continue;
        if (effZoom >= 13.8 || l.cut) {
          const labelTxt = String(l.name || '').length > 9 ? (l.km + 'K') : l.name;
          if (l.cut) {
            pendingPills.push({ ax: sx, ay: sy, text: labelTxt, fg: '#ffffff', bg: '#b91c1c', border: '#fca5a5', alpha: 0.96 });
          } else {
            pendingPills.push({ ax: sx, ay: sy, text: labelTxt, fg: CT.fg, bg: CT.card, border: CT.line, alpha: 0.88 });
          }
        }
      }
    }

    // 6e. 主動轉彎箭頭徽章（繪於所有 POI/AID/LM 圓點之上，永不被圓點遮蔽）
    if (turnScr) {
      const [tsx, tsy] = turnScr;
      c.fillStyle = turn.distM <= 45 ? CT.warn : '#04131c';
      c.strokeStyle = turn.distM <= 45 ? '#04131c' : '#00e5ff';
      c.lineWidth = 3;
      c.beginPath(); c.arc(tsx, tsy, 12, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = turn.distM <= 45 ? '#04131c' : '#ffffff';
      c.font = '900 13px system-ui,sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(turn.icon, tsx, tsy + 0.5);
    }

    // Pass 2（6f）：在所有圖釘、圓點與轉彎徽章註冊完成後，再統一放置並繪製所有文字膠囊
    for (const q of pendingPills) {
      drawPill(q.ax, q.ay, q.text, q.fg, q.bg, q.border, q.alpha);
    }

    // 7. GPS 精度圈、偏離虛線、即時指向光錐與 Google Maps 風格「朝手機前方」導航箭頭
    const followHeadingUp = navViewMode === 'heading' && st.follow && !st.manualRotActive;
    const arrowHeadingDeg = compassFresh ? liveCompassDeg : (st.headingDeg || 0);
    const arrowScreenAng = followHeadingUp
      ? (-Math.PI / 2)
      : ((arrowHeadingDeg * Math.PI / 180) + rotRad - Math.PI / 2);
    const coneScreenAng = followHeadingUp
      ? (compassFresh ? ((liveCompassDeg * Math.PI / 180) + rotRad - Math.PI / 2) : -Math.PI / 2)
      : arrowScreenAng;
    st.lastArrowAng = arrowScreenAng;

    const drawNavPointer = (px, py, isOff) => {
      const col = isOff ? CT.bad : '#1a73e8';
      const coneCol = isOff ? 'rgba(255, 107, 94, 0.48)' : 'rgba(56, 189, 248, 0.48)';
      const coneGrad = c.createRadialGradient(px, py, 5, px, py, 44);
      coneGrad.addColorStop(0, coneCol);
      coneGrad.addColorStop(1, isOff ? 'rgba(255, 107, 94, 0)' : 'rgba(56, 189, 248, 0)');
      c.fillStyle = coneGrad;
      c.beginPath();
      c.moveTo(px, py);
      c.arc(px, py, 44, coneScreenAng - 0.44, coneScreenAng + 0.44);
      c.closePath();
      c.fill();

      c.save();
      c.fillStyle = 'rgba(0, 0, 0, 0.30)';
      c.beginPath(); c.arc(px, py + 1.5, 12.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(px, py, 12, 0, Math.PI * 2); c.fill();
      c.translate(px, py);
      c.rotate(arrowScreenAng);
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(8, 0);
      c.lineTo(-5, -5.6);
      c.lineTo(-2.1, 0);
      c.lineTo(-5, 5.6);
      c.closePath();
      c.fill();
      c.restore();
    };

    if (mode === 'gps' && rawLat != null && rawLon != null) {
      const [gsx, gsy] = latLonToScreen(rawLat, rawLon);
      const pxPerM = Math.pow(2, effZoom) / (156543.03392 * Math.cos(rawLat * Math.PI / 180));
      if (acc > 0) {
        const rAcc = Math.max(8, Math.min(w * 0.45, acc * pxPerM));
        c.fillStyle = 'rgba(56, 189, 248, 0.14)';
        c.strokeStyle = 'rgba(56, 189, 248, 0.45)';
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
      drawNavPointer(gsx, gsy, isBadDev);
    } else {
      drawNavPointer(snapSx, snapSy, false);
    }

    // 8. 極簡比例尺（左下）與可點擊指北針（左下上方，點擊回正北／切換跑向朝上）
    const scaleM = gSteps.find(s => s / Math.max(1e-6, mpp) >= 34 && s / Math.max(1e-6, mpp) <= 95) || gSteps.find(s => s / Math.max(1e-6, mpp) >= 34) || 5000;
    const barW = Math.max(30, Math.min(100, Math.round(scaleM / Math.max(1e-6, mpp))));
    const scaleTxt = (scaleM >= 1000 ? (scaleM / 1000) + ' km' : scaleM + ' m') + (tileDrawn ? '' : ' · 離線');
    c.font = '700 10px system-ui,sans-serif';
    const boxW = Math.max(barW + 12, c.measureText(scaleTxt).width + 12);
    c.fillStyle = CT.card; c.globalAlpha = 0.80;
    c.fillRect(8, h - 26, boxW, 18);
    c.globalAlpha = 1;
    c.strokeStyle = CT.fg; c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(13, h - 14); c.lineTo(13, h - 11); c.lineTo(13 + barW, h - 11); c.lineTo(13 + barW, h - 14);
    c.stroke();
    c.fillStyle = CT.fg; c.textAlign = 'left'; c.textBaseline = 'bottom';
    c.fillText(scaleTxt, 13, h - 13);

    // 可點擊指北針（旋轉時高亮相框，點擊一鍵回正北／跑向朝上）
    const cxN = 26, cyN = h - 50, rN = 16;
    st.compassHit = { x: cxN, y: cyN, r: rN };
    const isRotOffNorth = Math.abs(((effectiveRotDeg(st) + 180) % 360) - 180) > 2;
    c.fillStyle = CT.card; c.globalAlpha = 0.92;
    c.beginPath(); c.arc(cxN, cyN, rN, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = st.manualRotActive ? CT.warn : (isRotOffNorth ? CT.aid : CT.line); c.lineWidth = 1.6;
    c.beginPath(); c.arc(cxN, cyN, rN, 0, Math.PI * 2); c.stroke();
    c.save(); c.translate(cxN, cyN); c.rotate(rotRad);
    c.fillStyle = CT.bad;
    c.beginPath(); c.moveTo(0, -12.5); c.lineTo(-3.8, -5); c.lineTo(3.8, -5); c.closePath(); c.fill();
    c.fillStyle = CT.sub;
    c.beginPath(); c.moveTo(0, 12.5); c.lineTo(-2.8, 5); c.lineTo(2.8, 5); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = CT.fg; c.font = '800 9px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('N', cxN, cyN + 0.5);

    // 狀態條（#pgMap #cmapStatus）
    if (statusEl) {
      const dispS = isLw ? runShown : sClamped;
      const curK = (dispS / 1000).toFixed(2), remK = Math.max(0, (TOTAL - dispS) / 1000).toFixed(2);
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
        part = mode === 'demo' ? '示範模式' : mode === 'manual' ? '手動模式' : (compassFresh ? '羅盤已啟用・雙指可旋轉' : '雙指可縮放旋轉');
      }
      statusEl.innerHTML = `目前 ${curK}K｜剩餘 ${remK}K · ${part}`;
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
    buildPracticeRace,
    getNextStation,
    listRecords,
    getRecord,
    getRace,
    saveRecord,
    deleteRecord,
    miniSvg,
    renderEditor,
    nextTurn,
    turnSvg,
    setCompassHeading,
    getNavViewMode,
    setNavViewMode,
    cycleNavViewMode,
    recenterRaceMap,
    resetNorth,
    getNavState,
    getLastMapLabels,
    getLastMapDebug,
    getLastArrowAngle,
    initRaceMap,
    drawRaceMap
  };
})(typeof window !== 'undefined' ? window : globalThis);
