#!/usr/bin/env node
/*
 * 發版保護（畫面端）：用無頭瀏覽器打開 App 的畫面，把每個賽事包用示範模式從起點跑到終點。
 *
 *   races.js 裡每一場 ──▶ index.html#race=<id>&selftest
 *                           │  示範模式照計畫跑完全程（時間快轉）
 *                           ▼
 *        檢查：每 1K 語音、進區段語音、每個地標分段、每個水站提醒、終點自動完賽、畫面沒有 NaN
 *        再用比最窄手機還窄一點的寬度（300 px）跑一次，邊跑邊量：任何一格字超出框 → 失敗
 *                           │
 *                           ▼
 *        把畫面算出的 course JSON 存到 build/selftest/，給 Java 端（TrackerCheck）再跑一次對位
 *
 * 任何一場出錯 → 結束碼 1 → GitHub Actions 不發佈 APK。
 * 用法：node tools/selftest.js   （需要 playwright 與 chromium）
 */
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const page0 = 'file://' + path.join(root, 'app/src/main/assets/index.html');
  const out = path.join(root, 'build/selftest'); fs.mkdirSync(out, { recursive: true });
  const races = (() => { const w = {}; new Function('window', fs.readFileSync(path.join(root, 'app/src/main/assets/races.js'), 'utf8'))(w); return w.RACES; })();
  const opts = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};
  const browser = await chromium.launch(opts);
  let fails = 0;
  const open = async (hash, width = 390) => {
    const ctx = await browser.newContext({ viewport: { width, height: 844 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate/.test(m.text())) errs.push(m.text()); });   // 網頁版的圖示、manifest 只在 Pages 上才有
    await p.goto(page0 + '#' + hash);
    return { p, ctx, errs };
  };
  // 量「字超出框」：不換行的字比框寬、或整頁出現左右捲動
  const overflow = p => p.evaluate(() => {
    const o = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) {
      // 找出是誰撐寬了頁面：右邊超出螢幕、而且自己的子元素都沒超出的那一層
      const wide = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1);
      const leaf = wide.filter(e => !wide.some(k => k !== e && e.contains(k)));
      o.push('整頁出現左右捲動：' + leaf.slice(0, 4).map(e => `#${e.id || e.className || e.tagName}「${e.textContent.trim().slice(0, 16)}」右緣 ${Math.round(e.getBoundingClientRect().right)} > 螢幕 ${innerWidth}`).join('；'));
    }
    for (const e of document.querySelectorAll('body *')) {
      if (!e.offsetParent || e.tagName === 'CANVAS' || e.clientWidth === 0) continue;
      const cs = getComputedStyle(e);
      if (cs.overflowX !== 'visible') continue;
      if (e.children.length && cs.whiteSpace !== 'nowrap') continue;
      if (e.scrollWidth > e.clientWidth + 1) o.push(`#${e.id || e.className}「${e.textContent.trim().slice(0, 16)}」寬 ${e.scrollWidth} > 框 ${e.clientWidth}`);
    }
    return o;
  });
  // 首頁：日常訓練置頂、每場賽事都要出現在清單（含坡度縮圖與三格規格），且 300 px 不超框
  {
    const { p, ctx, errs } = await open('home&selftest', 300);
    await p.waitForTimeout(250);
    (await overflow(p)).forEach(x => errs.push(x));
    const txt = await p.textContent('#raceList');
    const missingItems = await p.evaluate(() => {
      const miss = [];
      for (const g of getHomeGroups()) {
        const card = document.querySelector(`[data-gid="${g.gid}"]`);
        if (!card || !card.textContent.includes(g.title)) miss.push('群組主卡 ' + g.title);
      }
      for (const r of window.RACES) {
        if (!document.querySelector(`[data-go="${r.id}"], [data-pick][data-rid="${r.id}"]`)) miss.push(r.name);
      }
      return miss;
    });
    for (const m of missingItems) errs.push('首頁清單沒有 ' + m);
    if (!(await p.isVisible('#bGoMetro'))) errs.push('首頁沒有跑步節拍器入口');
    if (!(await p.isVisible('#bHomeMetroPlay'))) errs.push('首頁沒有直接打拍按鈕');
    const sameRow = await p.evaluate(() => {
      const a = document.getElementById('bHomeMetroPlay').getBoundingClientRect();
      const b = document.querySelector('#homeMetroChips button:last-child').getBoundingClientRect();
      return Math.abs(a.top - b.top) < 12;
    });
    if (!sameRow) errs.push('直接打拍與 170–190 捷徑應在同一行');
    const iconCount = await p.locator('#raceList .ricon svg').count();
    if (iconCount !== 11) errs.push('首頁賽事卡片應統一為 11 場（實際 ' + iconCount + '）');
    if ((await p.locator('#homeMetroIcon svg').count()) !== 1) errs.push('首頁節拍器沒有特色圖示');
    // 測試日月潭卡片組別切換（29K → 42.2K → 6K），確認海拔、爬升與路線即時更新
    await p.click('[data-more="sunmoonlake"]');
    await p.waitForTimeout(100);
    if ((await p.getAttribute('[data-more="sunmoonlake"]', 'aria-expanded')) !== 'true') errs.push('首頁 more 展開失敗');
    (await overflow(p)).forEach(x => errs.push(x));
    const sml29Elev = await p.textContent('[data-gid="sunmoonlake"] .rplab');
    await p.click('[data-pick="sunmoonlake"][data-rid="sunmoonlake-42k-2026"]');
    await p.waitForTimeout(100);
    const sml42Card = await p.textContent('[data-gid="sunmoonlake"]');
    const sml42Elev = await p.textContent('[data-gid="sunmoonlake"] .rplab');
    if (!sml42Card.includes('42.2K 全馬') || sml42Elev === sml29Elev) errs.push('日月潭切 42.2K 全馬未更新海拔與路線資訊');
    await p.click('[data-pick="sunmoonlake"][data-rid="sunmoonlake-6k-2026"]');
    await p.waitForTimeout(100);
    const sml6Elev = await p.textContent('[data-gid="sunmoonlake"] .rplab');
    if (!(await p.textContent('[data-gid="sunmoonlake"]')).includes('6K 健走') || sml6Elev === sml42Elev) errs.push('日月潭切 6K 健走未更新海拔與路線資訊');
    await p.click('[data-more="sunmoonlake"]');
    await p.waitForTimeout(100);
    if ((await p.getAttribute('[data-more="sunmoonlake"]', 'aria-expanded')) !== 'false') errs.push('首頁 more 收合失敗');
    (await overflow(p)).forEach(x => errs.push(x));
    const metroOnTop = await p.evaluate(() => {
      const m = document.getElementById('bGoMetro'), l = document.getElementById('raceList');
      return m && l && m.getBoundingClientRect().top < l.getBoundingClientRect().top;
    });
    if (!metroOnTop) errs.push('日常訓練應置於賽事清單上方');
    const groupCheckErrs = await p.evaluate(() => {
      const out = [];
      const gs = getHomeGroups();
      if (gs.length !== 11) out.push('getHomeGroups 數量應為 11，實際 ' + gs.length);
      for (const r of window.RACES) {
        const pf = raceProfile(r);
        if (!pf.grp || !pf.sel) out.push(r.id + ' 缺少對應賽事群組');
      }
      return out;
    });
    errs.push(...groupCheckErrs);
    if (!txt.includes('6:35')) errs.push('首頁日月潭應顯示 6:35 鳴槍');
    await ctx.close();
    // 報名組別持久性＋陽明山統一卡片＋準備頁切換連動計畫與地圖
    {
      const rCtx = await open('home', 390);
      await rCtx.p.waitForTimeout(200);
      await rCtx.p.click('[data-more="kyoto"]');
      await rCtx.p.click('[data-pick="kyoto"][data-rid="kyoto-pair1-2027"]');
      await rCtx.p.reload();
      await rCtx.p.waitForTimeout(200);
      const homeCardTxt = await rCtx.p.textContent('[data-gid="kyoto"]');
      if (!homeCardTxt.includes('接力1棒 27.6K')) errs.push('首頁重載後報名組別跳回預設');
      await rCtx.p.click('[data-go="kyoto-pair1-2027"]');
      await rCtx.p.waitForLoadState('load');
      await rCtx.p.waitForTimeout(200);
      if ((await rCtx.p.inputValue('#regCat')) !== 'kyoto-pair1-2027') errs.push('進入準備頁時報名組別未帶入 kyoto-pair1-2027');
      await rCtx.p.selectOption('#regCat', 'kyoto-pair2-2027');
      await rCtx.p.waitForLoadState('load');
      await rCtx.p.waitForTimeout(200);
      if ((await rCtx.p.inputValue('#regCat')) !== 'kyoto-pair2-2027') errs.push('準備頁切換接力2棒失敗');
      await rCtx.p.click('#tMap');
      if (!(await rCtx.p.getAttribute('#mapimg', 'src')).includes('kyoto-pair2-2027/map.png')) errs.push('接力2棒地圖未切換至專用 map.png');
      // 陽明山只有一張統一卡片，切 21K → 42K → 5K 海拔、路線與點擊進入都正確
      await rCtx.p.evaluate(() => goRace(null));
      await rCtx.p.waitForLoadState('load');
      await rCtx.p.waitForTimeout(200);
      const ymsCards = await rCtx.p.locator('[data-gid="yangmingshan"]').count();
      if (ymsCards !== 1) errs.push('陽明山在首頁應只放一張卡片（實際 ' + ymsCards + '）');
      await rCtx.p.click('[data-more="yangmingshan"]');
      const ym21Elev = await rCtx.p.textContent('[data-gid="yangmingshan"] .rplab');
      await rCtx.p.click('[data-pick="yangmingshan"][data-rid="yangmingshan-5k-2026"]');
      await rCtx.p.waitForTimeout(100);
      const ym5Elev = await rCtx.p.textContent('[data-gid="yangmingshan"] .rplab');
      if (ym5Elev === ym21Elev || !(await rCtx.p.textContent('[data-gid="yangmingshan"]')).includes('6:30')) errs.push('陽明山切 5K 後未更新真實海拔或 6:30 鳴槍');
      await rCtx.p.click('[data-pick="yangmingshan"][data-rid="yangmingshan-42k-2026"]');
      await rCtx.p.waitForTimeout(100);
      if ((await rCtx.p.getAttribute('[data-gid="yangmingshan"]', 'data-go')) !== 'yangmingshan-42k-2026') errs.push('陽明山切 42K 後點擊目標未更新為 42K');
      await rCtx.p.click('[data-rf="42k"]');
      const vis42 = await rCtx.p.evaluate(() => [...document.querySelectorAll('#raceList > .rcard')].filter(c => !c.hidden).map(c => c.dataset.rid));
      if (vis42.length !== 10 || !vis42.includes('yangmingshan-42k-2026')) errs.push('全馬 42K 篩選應將陽明山切到 42K 且顯示 10 場');
      await rCtx.p.click('[data-rf="short"]');
      const visShort = await rCtx.p.evaluate(() => [...document.querySelectorAll('#raceList > .rcard')].filter(c => !c.hidden).map(c => c.dataset.rid));
      if (visShort.includes('tokyo-marathon') || visShort.includes('london-marathon') || visShort.length !== 9) errs.push('半馬・短距離篩選應排除純全馬場次（東京／倫敦），實際 ' + visShort.length);
      // 東海故事盃首頁多組別切換（21K → 8.4K → 4.2K）＋ 台灣篩選 3 場 ＋ 準備頁切換連動 map.png
      await rCtx.p.click('[data-rf="tw"]');
      const visTw = await rCtx.p.evaluate(() => [...document.querySelectorAll('#raceList > .rcard')].filter(c => !c.hidden).map(c => c.dataset.gid));
      if (visTw.length !== 3 || !visTw.includes('tunghai')) errs.push('台灣篩選應顯示 3 場（含東海故事盃），實際 ' + JSON.stringify(visTw));
      await rCtx.p.click('[data-rf="all"]');
      await rCtx.p.click('[data-more="tunghai"]');
      await rCtx.p.waitForTimeout(80);
      const th21Txt = await rCtx.p.textContent('[data-gid="tunghai"]');
      if (!th21Txt.includes('21K 半馬') || !th21Txt.includes('7:00')) errs.push('東海卡片預設應顯示 21K 半馬與 7:00');
      await rCtx.p.click('[data-pick="tunghai"][data-rid="tunghai-8k-2027"]');
      await rCtx.p.waitForTimeout(80);
      if (!(await rCtx.p.textContent('[data-gid="tunghai"]')).includes('8.4K 挑戰')) errs.push('東海切 8.4K 未更新卡片');
      await rCtx.p.click('[data-pick="tunghai"][data-rid="tunghai-4k-2027"]');
      await rCtx.p.waitForTimeout(80);
      const th4Txt = await rCtx.p.textContent('[data-gid="tunghai"]');
      if (!th4Txt.includes('4.2K 造型') || !th4Txt.includes('7:10')) errs.push('東海切 4.2K 未更新 7:10 鳴槍');
      await rCtx.p.click('[data-gid="tunghai"] .rname');
      await rCtx.p.waitForLoadState('load');
      await rCtx.p.waitForTimeout(200);
      if ((await rCtx.p.inputValue('#regCat')) !== 'tunghai-4k-2027') errs.push('進入東海準備頁應為 tunghai-4k-2027');
      await rCtx.p.click('#tMap');
      await rCtx.p.waitForTimeout(150);
      const th4MapOk = await rCtx.p.evaluate(() => { const im = document.getElementById('mapimg'); return !!(im && im.src.includes('tunghai-4k-2027/map.png') && im.complete && im.naturalWidth > 0); });
      if (!th4MapOk) errs.push('tunghai-4k-2027 地圖 map.png 未載入');
      await rCtx.p.click('#tPrep');
      await rCtx.p.selectOption('#regCat', 'tunghai-21k-2027');
      await rCtx.p.waitForLoadState('load');
      await rCtx.p.waitForTimeout(200);
      await rCtx.p.click('#tMap');
      await rCtx.p.waitForTimeout(150);
      const th21MapOk = await rCtx.p.evaluate(() => { const im = document.getElementById('mapimg'); return !!(im && im.src.includes('tunghai-21k-2027/map.png') && im.complete && im.naturalWidth > 0); });
      if (!th21MapOk) errs.push('準備頁切東海 21K 未載入 tunghai-21k-2027/map.png');
      await rCtx.p.evaluate(() => goRace(null));
      await rCtx.p.waitForLoadState('load');
      await rCtx.p.waitForTimeout(200);
      await rCtx.p.click('[data-gid="yangmingshan"] .rname');
      await rCtx.p.waitForLoadState('load');
      await rCtx.p.waitForTimeout(200);
      if ((await rCtx.p.inputValue('#regCat')) !== 'yangmingshan-42k-2026') errs.push('進入陽明山全馬後 regCat 應為 yangmingshan-42k-2026');
      await rCtx.p.selectOption('#regCat', 'yangmingshan-5k-2026');
      await rCtx.p.waitForLoadState('load');
      await rCtx.p.waitForTimeout(200);
      await rCtx.p.click('#tMap');
      if (!rCtx.p.url().includes('yangmingshan-5k-2026') || !(await rCtx.p.getAttribute('#mapimg', 'src')).includes('yangmingshan-5k-2026/map.png')) errs.push('準備頁從陽明山全馬切 5K 應換地圖與賽道');
      await rCtx.ctx.close();
    }
    const h = await open('home&selftest', 390);
    await h.p.waitForTimeout(250);
    await h.p.screenshot({ path: path.join(out, 'home.png'), fullPage: true });
    await h.ctx.close();
    if (errs.length) { fails++; console.log('❌ 首頁：' + errs.join('；')); } else console.log('✅ 首頁：日常訓練置頂＋' + races.length + ' 場高鑑別度賽事卡片檢查通過');
  }
  // 練習模式：跑步節拍器（功能＋300 px 窄螢幕）
  {
    const { p, ctx, errs } = await open('metro&selftest', 300);
    await p.waitForTimeout(200);
    (await overflow(p)).forEach(x => errs.push(x));
    await p.click('[data-mstep="5"]');
    if ((await p.textContent('#mBpmBig')) !== '185') errs.push('節拍器 +5 後應為 185 BPM');
    await p.click('#bMetroGo');
    await p.waitForTimeout(450);
    const steps = parseInt(await p.textContent('#mSteps'), 10);
    if (!(steps >= 1)) errs.push('節拍器啟動後步數沒有增加');
    (await overflow(p)).forEach(x => errs.push(x));
    await p.click('#bMetroGo');
    await p.click('#bMetroReset');
    if ((await p.textContent('#mSteps')) !== '0 步') errs.push('節拍器歸零後應為 0 步');
    if (errs.length) { fails++; console.log('❌ 跑步節拍器：' + errs.join('；')); } else console.log('✅ 跑步節拍器：功能與 300 px 窄螢幕檢查通過');
    await p.screenshot({ path: path.join(out, 'metro.png'), fullPage: true });
    await ctx.close();
  }
  // 正式發佈版本與更新紀錄頁（#changelog：首頁版本徽章、300px 窄螢幕無溢位、完整歷史版本）
  {
    const errs = [];
    for (const w of [300, 390]) {
      const { p, ctx, errs: pe } = await open('changelog&selftest', w);
      await p.waitForTimeout(180);
      (await overflow(p)).forEach(x => errs.push(`changelog(${w}px): ${x}`));
      const verTxt = await p.textContent('#clCurVer');
      const pgTxt = await p.textContent('#pgChangelog');
      const expVer = await p.evaluate(() => 'v' + (window.APP_RELEASE && window.APP_RELEASE.version || ''));
      if (verTxt !== expVer) errs.push(`changelog(${w}px) 版本號不符：${verTxt} != ${expVer}`);
      if (!pgTxt.includes('v0.21') || !pgTxt.includes('東海故事盃')) errs.push(`changelog(${w}px) 未呈現歷史版本更新內容`);
      if (w === 390) await p.screenshot({ path: path.join(out, 'changelog.png'), fullPage: true });
      errs.push(...pe);
      await ctx.close();
    }
    const hv = await open('home&selftest', 300);
    await hv.p.waitForTimeout(180);
    const pillTxt = await hv.p.textContent('#bHomeVer');
    if (!/^v\d+\.\d+/.test(pillTxt || '')) errs.push('首頁版本徽章 #bHomeVer 異常：' + pillTxt);
    (await overflow(hv.p)).forEach(x => errs.push(`home-ver(300px): ${x}`));
    errs.push(...hv.errs);
    await hv.ctx.close();
    if (errs.length) { fails++; console.log('❌ 版本與更新紀錄頁：' + errs.join('；')); }
    else console.log('✅ 版本與更新紀錄頁：首頁版本徽章、#changelog 內容與 300 px 窄螢幕檢查通過');
  }
  for (const r of races) {
    // 窄螢幕：示範跑全程，每 0.2 秒量一次，最後每個分頁再量一次
    {
      const { p, ctx } = await open('race=' + r.id + '&selftest', 300); const seen = new Set();
      for (let k = 0; k < 600; k++) {
        (await overflow(p)).forEach(x => seen.add(x));
        if (await p.evaluate(() => !!window.__selftest)) break;
        await p.waitForTimeout(200);
      }
      for (const t of ['tRace', 'tPrep', 'tPlan', 'tMap']) { if (await p.isVisible('#' + t)) { await p.click('#' + t); await p.waitForTimeout(200); (await overflow(p)).forEach(x => seen.add(x)); } }
      if (seen.size) { fails++; console.log(`❌ ${r.id} 窄螢幕 300 px 字超出框：\n   - ` + [...seen].slice(0, 12).join('\n   - ')); }
      else console.log(`✅ ${r.id}：300 px 窄螢幕沒有字超出框`);
      await ctx.close();
    }
    const { p, ctx, errs } = await open('race=' + r.id + '&selftest');
    try { await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 }); } catch (e) { errs.push('示範跑不完（逾時）'); }
    const res = await p.evaluate(() => window.__selftest || null);
    if (res) {
      errs.push(...res.errs);
      if ('plan2' in res.course || 'target2' in res.course) {
        errs.push('未設定保底時 course payload 不應含 plan2 / target2');
      }
      if (r.id === 'tunghai-4k-2027') {
        const uni = await p.evaluate(() => {
          const ck = document.getElementById('customNavCockpit');
          const dc = document.getElementById('navDataCard');
          const mw = document.getElementById('navMapWrap');
          const dr = document.getElementById('raceDetailsDrawer');
          return {
            ckVis: !!(ck && !ck.hidden),
            drOpen: !!(dr && dr.open),
            orderOk: !!(dc && mw && (dc.compareDocumentPosition(mw) & Node.DOCUMENT_POSITION_FOLLOWING))
          };
        });
        if (!uni.ckVis || !uni.orderOk || uni.drOpen) {
          errs.push('官方賽事 tunghai-4k-2027 應啟用統一極簡介面（指標在上方、地圖在下、詳細抽屜預設收合）：' + JSON.stringify(uni));
        }
      }
      fs.writeFileSync(path.join(out, 'course-' + r.id + '.json'), JSON.stringify(res.course));
    }
    await p.screenshot({ path: path.join(out, 'finish-' + r.id + '.png'), fullPage: true });
    if (errs.length) { fails++; console.log(`❌ ${r.id}：\n   - ` + errs.join('\n   - ')); }
    else console.log(`✅ ${r.id}：完賽 ${Math.floor(res.finT / 3600)}:${String(Math.floor(res.finT % 3600 / 60)).padStart(2, '0')}:${String(res.finT % 60).padStart(2, '0')}（計畫 ${res.planTotal.toFixed(1)} 分），語音 ${res.said} 句，例如「${res.sample[0]}」`);
    await ctx.close();
    // 賽事準備頁截圖（給人看）
    const v = await open('race=' + r.id);
    await v.p.waitForTimeout(300);
    if (v.errs.length) { fails++; console.log(`❌ ${r.id} 準備頁：` + v.errs.join('；')); }
    await v.p.screenshot({ path: path.join(out, 'prep-' + r.id + '.png'), fullPage: true });
    await v.ctx.close();
  }
  // ① 備賽週期計畫：純計算＋性質檢查＋畫面（300 px 與 390 px）
  {
    const prepErrs = [];
    require(path.join(root, 'app/src/main/assets/prep.js'));
    const ex = globalThis.PREP.cycle({ n: 14, d: 42.195, target: 330, wk0: 25, long0: 16, s: '2026-11-16' });
    const expW = [25, 27, 29, 24, 32, 35, 38, 30, 41, 44, 48, 36, 26, 17];
    const expL = [16, 17, 18, 13, 19, 20, 21, 15, 22, 23, 24, 16, 11, '比賽'];
    if (ex.Lmax !== 24 || ex.wkPeak !== 48) prepErrs.push(`範例 Lmax=${ex.Lmax} wkPeak=${ex.wkPeak}`);
    ex.weeks.forEach((w, i) => {
      if (w.wk !== expW[i] || w.long !== expL[i]) prepErrs.push(`第${i + 1}週 ${w.wk}/${w.long} != ${expW[i]}/${expL[i]}`);
    });
    const moExp = { '2026-11': 56, '2026-12': 138, '2027-01': 179, '2027-02': 79 };
    for (const [k, v] of Object.entries(moExp)) if (ex.months[k] !== v) prepErrs.push(`${k} 月目標 ${ex.months[k]} != ${v}`);
    for (const N of [1, 2, 3, 6, 8, 12, 14, 20, 24]) {
      for (const D of [42.195, 21.0975, 28.8]) {
        const c = globalThis.PREP.cycle({ n: N, d: D, target: D >= 40 ? 330 : D >= 25 ? 255 : 195, wk0: 25, long0: 12 });
        const pSum = c.phases.base + c.phases.build + c.phases.peak + c.phases.taper;
        if (pSum !== N) prepErrs.push(`N=${N} D=${D} 階段總和 ${pSum}`);
        let prevNonRec = null;
        c.weeks.forEach((w, idx) => {
          if (Number.isNaN(w.wk) || (typeof w.long === 'number' && Number.isNaN(w.long))) prepErrs.push(`N=${N} D=${D} 第${idx + 1}週 NaN`);
          if (typeof w.long === 'number' && w.long > c.Lmax) prepErrs.push(`N=${N} D=${D} 長跑 ${w.long} > Lmax ${c.Lmax}`);
          if (idx < N - c.phases.taper && !w.rec) {
            if (prevNonRec != null && w.wk > prevNonRec * 1.10 + 1) prepErrs.push(`N=${N} D=${D} 週量跳太多 ${prevNonRec}->${w.wk}`);
            prevNonRec = w.wk;
          }
        });
        if (c.weeks[N - 1].long !== '比賽') prepErrs.push(`N=${N} D=${D} 最後一週長跑應為比賽`);
      }
    }
    // 畫面驗收：2026-11-16（300 與 390 + 展開 14 週表）、2027-01-27、2027-02-18、2027-02-22、2027-02-10
    for (const w of [300, 390]) {
      const { p, ctx, errs } = await open('race=kyoto-2027&selftest&today=2026-11-16&cycle=25,16', w);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      await p.click('#tPrep'); await p.waitForTimeout(150);
      const t = await p.textContent('#prepCycleTop');
      for (const s of ['倒數第 14 週', '基礎期', '25 km', '16 km']) if (!t.includes(s)) prepErrs.push(`11/16(${w}) 缺「${s}」`);
      (await overflow(p)).forEach(x => prepErrs.push(`11/16(${w}) ${x}`));
      await p.click('#bCycTbl'); await p.waitForTimeout(100);
      (await overflow(p)).forEach(x => prepErrs.push(`11/16展開(${w}) ${x}`));
      if (w === 390 && !(await p.textContent('#prepCycleTop')).includes('11/16')) prepErrs.push('課表展開缺少 11/16');
      errs.forEach(x => prepErrs.push(x));
      await ctx.close();
    }
    {
      const { p, ctx } = await open('race=kyoto-2027&selftest&today=2027-01-27&cycle=25,16,2026-11-16,14', 390);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      await p.click('#tPrep'); await p.waitForTimeout(100);
      const t = await p.textContent('#prepCycleTop');
      for (const s of ['倒數第 4 週', '巔峰期', '48 km', '24 km']) if (!t.includes(s)) prepErrs.push(`01/27 缺「${s}」`);
      await ctx.close();
    }
    {
      const { p, ctx } = await open('race=kyoto-2027&selftest&today=2027-02-18&cycle=25,16,2026-11-16,14', 300);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      await p.click('#tPrep'); await p.waitForTimeout(100);
      const lowTxt = await p.textContent('#prepCycleLow');
      if ((await p.textContent('#prepCycleTop')).trim() !== '') prepErrs.push('02/18 備賽卡應移到下方');
      if (!lowTxt.includes('減量期') || !lowTxt.includes('倒數第 1 週') || !lowTxt.includes('17 km')) prepErrs.push('02/18 收合列文字不符：' + lowTxt);
      (await overflow(p)).forEach(x => prepErrs.push(`02/18(300) ${x}`));
      await ctx.close();
    }
    {
      const { p, ctx } = await open('race=kyoto-2027&selftest&today=2027-02-22&cycle=25,16,2026-11-16,14', 390);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      await p.click('#tPrep'); await p.waitForTimeout(100);
      if ((await p.textContent('#prepCycleTop')).trim() !== '' || (await p.textContent('#prepCycleLow')).trim() !== '') prepErrs.push('賽後不應顯示備賽卡');
      await ctx.close();
    }
    {
      const { p, ctx } = await open('race=kyoto-2027&selftest&today=2027-02-10', 300);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      await p.click('#tPrep'); await p.waitForTimeout(100);
      if (!(await p.textContent('#prepCycleTop')).includes('離比賽太近')) prepErrs.push('2 週前未顯示「離比賽太近」');
      (await overflow(p)).forEach(x => prepErrs.push(`02/10(300) ${x}`));
      await ctx.close();
    }
    if (prepErrs.length) { fails++; console.log('❌ ① 備賽週期計畫：\n   - ' + prepErrs.join('\n   - ')); }
    else console.log('✅ ① 備賽週期計畫：純計算、性質檢查與 300 px 畫面驗收全過');
  }
  // ③ PB 與目標建議：純計算、difficulty、收割＋畫面（300 px 與 390 px）
  {
    const pbErrs = [];
    const r1 = globalThis.PREP.riegel(210, 28.8, 42.195, 1.06), r2 = globalThis.PREP.riegel(210, 28.8, 42.195, 1.12);
    if (Math.abs(r1 - 314.8) > 0.2 || Math.abs(r2 - 322.1) > 0.2) pbErrs.push(`riegel 算出 ${r1.toFixed(2)} / ${r2.toFixed(2)}`);
    const expDiff = {
      'tokyo-marathon': 1.002, 'nyc-marathon-2027': 1.011, 'kyoto-2027': 1.013,
      'sunmoonlake-29k-2026': 1.042, 'yangmingshan-42k-2026': 1.073, 'yangmingshan-21k-2026': 1.081,
      'tunghai-21k-2027': 1.043, 'tunghai-8k-2027': 1.042, 'tunghai-4k-2027': 1.042
    };
    for (const r of races) {
      const d = globalThis.PREP.difficulty(r);
      if (expDiff[r.id] != null && Math.abs(d - expDiff[r.id]) > 0.002) pbErrs.push(`${r.id} difficulty=${d.toFixed(4)} != ${expDiff[r.id]}`);
    }
    const s1 = globalThis.PREP.suggest({ pbs: [{ k: 'a', d: 28800, t: 12600, date: '2026-11-01', f: 1.042 }], d2: 42.195, f2: 1.013, limit: 360, delay: 15, today: '2026-11-15' });
    if (!s1.ok || s1.ideal !== 315 || s1.floor !== 325 || s1.capped !== false) pbErrs.push('範例1不符：' + JSON.stringify(s1));
    const s2 = globalThis.PREP.suggest({ pbs: [{ k: 'a', d: 28800, t: 13500, date: '2026-11-01', f: 1.042 }], d2: 42.195, f2: 1.013, limit: 360, delay: 15, today: '2026-11-15' });
    if (!s2.ok || s2.ideal !== 340 || s2.floor !== 350 || s2.maxSafe !== 335 || s2.capped !== true) pbErrs.push('範例2不符：' + JSON.stringify(s2));
    const sShortD2 = globalThis.PREP.suggest({ pbs: [{ k: 'a', d: 42195, t: 19800, date: '2026-11-01', f: 1.013 }], d2: 21.0975, f2: 1.081, limit: 240, delay: 5, today: '2026-11-15' });
    if (!sShortD2.ok || !sShortD2.sameOrShorter || Number.isNaN(sShortD2.ideal)) pbErrs.push('D2<=D1 邊界錯誤');
    const sOld = globalThis.PREP.suggest({ pbs: [{ k: 'a', d: 21097.5, t: 8400, date: '2024-01', f: 1.0 }], d2: 42.195, f2: 1.013, limit: 360, delay: 15, today: '2026-11-15' });
    if (!sOld.ok || !sOld.old || Number.isNaN(sOld.ideal)) pbErrs.push('舊 PB 邊界錯誤');
    const sTooShort = globalThis.PREP.suggest({ pbs: [{ k: 'a', d: 3000, t: 900, date: '2026-11-01', f: 1.0 }], d2: 42.195, f2: 1.013, limit: 360, delay: 15, today: '2026-11-15' });
    if (sTooShort.ok || !sTooShort.tooShort) pbErrs.push('D1<5 邊界錯誤');
    const sGap = globalThis.PREP.suggest({ pbs: [{ k: 'a', d: 5000, t: 1800, date: '2026-11-01', f: 1.0 }], d2: 42.195, f2: 1.013, limit: 360, delay: 15, today: '2026-11-15' });
    if (!sGap.ok || !sGap.wideGap || Number.isNaN(sGap.ideal)) pbErrs.push('D2/D1>4.5 邊界錯誤');
    const smlR = races.find(r => r.id === 'sunmoonlake-29k-2026'), kyoR = races.find(r => r.id === 'kyoto-2027');
    const hv = globalThis.PREP.harvestPbs([], [smlR, kyoR], r => r.id === smlR.id ? { t: 12600, c: Date.parse('2026-11-01T10:05:00+08:00') } : { t: 19800, c: Date.parse('2027-02-21T14:30:00+09:00'), demo: true });
    if (hv.pbs.length !== 1 || hv.pbs[0].rid !== 'sunmoonlake-29k-2026' || hv.pbs[0].t !== 12600) pbErrs.push('收割邏輯錯誤：' + JSON.stringify(hv));
    const hvDel = globalThis.PREP.harvestPbs([{ k: hv.pbs[0].k, del: 1 }], [smlR], () => ({ t: 12600, c: Date.parse('2026-11-01T10:05:00+08:00') }));
    if (hvDel.pbs.length !== 1 || !hvDel.pbs[0].del) pbErrs.push('刪除標記後不應重複收割');

    for (const w of [300, 390]) {
      const { p, ctx, errs } = await open('race=kyoto-2027&selftest&today=2026-11-15&pb=28800,12600,1.042', w);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      await p.click('#tPrep'); await p.waitForTimeout(100);
      const sug = await p.textContent('#pbSuggest');
      if (!sug.includes('5:15–5:25')) pbErrs.push(`${w}px 未顯示 5:15–5:25：${sug}`);
      (await overflow(p)).forEach(x => pbErrs.push(`PB建議(${w}) ${x}`));
      await p.click('#bPbWhy'); await p.waitForTimeout(80);
      (await overflow(p)).forEach(x => pbErrs.push(`PB算式展開(${w}) ${x}`));
      if (!(await p.textContent('#pbSuggest')).includes('坡度修正')) pbErrs.push(`${w}px 算式展開缺少坡度修正`);
      await p.click('#bPbApply'); await p.waitForTimeout(80);
      const tv = await p.inputValue('#target');
      if (tv !== '315') pbErrs.push(`${w}px 套用後 #target=${tv} != 315`);
      if (!(await p.textContent('#pgPlan')).includes('5:15')) pbErrs.push(`${w}px 計畫頁未更新為 5:15`);
      if (/NaN|undefined/.test(await p.textContent('#pgPrep'))) pbErrs.push(`${w}px 準備頁出現 NaN`);
      (await overflow(p)).forEach(x => pbErrs.push(`PB套用後(${w}) ${x}`));
      if (w === 300) {
        await p.click('#tRace'); await p.waitForTimeout(50);
        await p.click('#bMore'); await p.waitForTimeout(80);
        await p.click('#bPbAddOpen'); await p.waitForTimeout(80);
        (await overflow(p)).forEach(x => pbErrs.push(`PB手動新增(${w}) ${x}`));
      }
      errs.forEach(x => pbErrs.push(x));
      await ctx.close();
    }
    {
      const { p, ctx } = await open('race=kyoto-2027&selftest&today=2026-11-15&pb=28800,13500,1.042', 300);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      await p.click('#tPrep'); await p.waitForTimeout(100);
      const sug = await p.textContent('#pbSuggest');
      if (!sug.includes('套用 5:35') || !sug.includes('5:40–5:50')) pbErrs.push('撞關門黃色提醒不符：' + sug);
      (await overflow(p)).forEach(x => pbErrs.push(`PB撞關門(300) ${x}`));
      await ctx.close();
    }
    if (pbErrs.length) { fails++; console.log('❌ ③ PB 與目標建議：\n   - ' + pbErrs.join('\n   - ')); }
    else console.log('✅ ③ PB 與目標建議：純計算、difficulty、收割與 300 px 畫面驗收全過');
  }
  // ② 目標時間區間：純計算（plan2 / zone）、保底選項與 300 px 畫面驗收
  {
    const zErrs = [];
    for (const rid of ['kyoto-2027', 'tokyo-marathon']) {
      for (const w of [300, 390]) {
        const { p, ctx, errs } = await open(`race=${rid}&selftest&t2=335`, w);
        await p.waitForFunction(() => window.__selftest, null, { timeout: 25000 });
        const res = await p.evaluate(() => window.__selftest);
        zErrs.push(...errs, ...res.errs);
        if (res.course.target2 !== 335) zErrs.push(`${rid}@${w}: target2 應為 335，實為 ${res.course.target2}`);
        const p1 = res.course.plan, p2 = res.course.plan2;
        if (!Array.isArray(p2) || p2.length !== p1.length) {
          zErrs.push(`${rid}@${w}: plan2 長度不符`);
        } else {
          for (let i = 0; i < p1.length; i++) {
            if (!Number.isFinite(p2[i]) || p2[i] < p1[i] - 1e-9) {
              zErrs.push(`${rid}@${w}: plan2[${i}] (${p2[i]}) < plan[${i}] (${p1[i]})`);
              break;
            }
            if (i > 0 && p2[i] < p2[i - 1] - 1e-9) {
              zErrs.push(`${rid}@${w}: plan2[${i}] 不單調`);
              break;
            }
          }
        }
        if (!res.zones || res.zones.length !== 3 || !res.zones.every(z => z.ahead === 'ahead' && z.in === 'in' && z.behind === 'behind')) {
          zErrs.push(`${rid}@${w}: zones 判定錯誤 ${JSON.stringify(res.zones)}`);
        }
        const finTxt = await p.textContent('#pgFinish');
        if (!finTxt || finTxt.includes('NaN') || finTxt.includes('undefined')) {
          zErrs.push(`${rid}@${w}: #pgFinish 含 NaN/undefined`);
        }
        if (w === 300) {
          (await overflow(p)).forEach(x => zErrs.push(`${rid} finish: ` + x));
          for (const tab of ['#tPrep', '#tPlan', '#tMap']) {
            await p.click(tab);
            await p.waitForTimeout(120);
            (await overflow(p)).forEach(x => zErrs.push(`${rid} ${tab}: ` + x));
          }
        }
        await ctx.close();
      }
    }
    // 準備頁 #target2 選項與時限鎖定檢查
    {
      const { p, ctx, errs } = await open('race=kyoto-2027', 300);
      await p.waitForTimeout(250);
      await p.click('#tPrep');
      await p.waitForTimeout(100);
      zErrs.push(...errs);
      const opts15 = await p.$$eval('#target2 option', els => els.map(e => e.value));
      if (JSON.stringify(opts15) !== JSON.stringify(['0', '335'])) {
        zErrs.push('京都 delay=15, target=330 的 #target2 選項應為 [0,335]，實為 ' + JSON.stringify(opts15));
      }
      await p.selectOption('#target2', '335');
      await p.waitForTimeout(120);
      (await overflow(p)).forEach(x => zErrs.push('京都 target2=335 準備頁: ' + x));
      await p.selectOption('#delay', '20');
      await p.waitForTimeout(120);
      if ((await p.inputValue('#target2')) !== '0') zErrs.push('京都 delay 改 20 後應清空保底');
      if (!(await p.textContent('#target2Note')).includes('這場的時限放不下保底')) {
        zErrs.push('京都無保底空間時應顯示提示');
      }
      (await overflow(p)).forEach(x => zErrs.push('京都無保底準備頁: ' + x));
      await ctx.close();
    }
    {
      const { p, ctx, errs } = await open('race=tokyo-marathon', 300);
      await p.waitForTimeout(250);
      await p.click('#tPrep');
      await p.waitForTimeout(100);
      zErrs.push(...errs);
      const opts = await p.$$eval('#target2 option', els => els.map(e => e.value));
      const exp = ['0', '335', '340', '345', '350', '355', '360', '365', '370'];
      if (JSON.stringify(opts) !== JSON.stringify(exp)) {
        zErrs.push('東京 delay=20, target=330 的 #target2 選項不符：' + JSON.stringify(opts));
      }
      await ctx.close();
    }
    // 首頁顯示區間（5:30–5:35）與 300 px 防爆版檢查
    {
      const { p, ctx, errs } = await open('home', 300);
      await p.waitForTimeout(200);
      await p.evaluate(() => {
        localStorage.setItem('rn_kyoto-2027.target', '330');
        localStorage.setItem('rn_kyoto-2027.target2', '335');
      });
      await p.reload();
      await p.waitForTimeout(200);
      await p.click('[data-more="kyoto"]');
      await p.waitForTimeout(100);
      zErrs.push(...errs);
      const homeCard = await p.textContent('[data-go="kyoto-2027"]');
      if (!homeCard.includes('5:30–5:35')) zErrs.push('首頁應顯示區間 5:30–5:35，實為：' + homeCard);
      (await overflow(p)).forEach(x => zErrs.push('首頁目標區間: ' + x));
      await ctx.close();
    }
    if (zErrs.length) { fails++; console.log('❌ ② 目標時間區間：\n   - ' + zErrs.join('\n   - ')); }
    else console.log('✅ ② 目標時間區間：plan2/zone 計算、保底選項與 300 px 畫面驗收全過');
  }
  // 自訂練習路線（一）：編輯器手勢、300px/亮暗主題、多路線持久化、SVG 縮圖、等距重採樣
  {
    const cErrs = [];
    // 1. #custom&selftest 在 300px 與 390px（深色＋亮色）無水平溢位、離線格線、零外部請求
    for (const w of [300, 390]) {
      for (const th of ['dark', 'light']) {
        const ctx = await browser.newContext({ viewport: { width: w, height: 844 } });
        const p = await ctx.newPage(); const errs = []; const extReqs = [];
        p.on('pageerror', e => errs.push(String(e)));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate/.test(m.text())) errs.push(m.text()); });
        p.on('request', req => { if (/^https?:/i.test(req.url())) extReqs.push(req.url()); });
        await p.goto(page0 + '#custom&selftest');
        await p.waitForTimeout(150);
        await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), th);
        await p.waitForTimeout(80);
        if (extReqs.length) cErrs.push(`#custom&selftest(${w}/${th}) 不應發起外部請求: ${extReqs[0]}`);
        if (!(await p.textContent('#cTileStatus')).includes('離線格線')) cErrs.push(`#custom&selftest(${w}/${th}) 未顯示離線格線`);
        const topOk = await p.evaluate(() => {
          const tb = document.getElementById('topbar'), pg = document.getElementById('pgCustom');
          if (!tb || !pg || tb.hidden || pg.hidden) return false;
          return tb.getBoundingClientRect().bottom <= pg.getBoundingClientRect().top + 2;
        });
        if (!topOk) cErrs.push(`#custom(${w}/${th}) #topbar 應位於 #pgCustom 上方`);
        (await overflow(p)).forEach(x => cErrs.push(`#custom(${w}/${th}) ${x}`));
        errs.forEach(x => cErrs.push(`#custom(${w}/${th}) ${x}`));
        await ctx.close();
      }
    }
    // 2. 編輯器互動、儲存多路線、首頁顯示、編輯與刪除（獨立 Context，封鎖外部圖磚以確保完全離線測試）
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route('https://**/*', route => route.abort());
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate|ERR_FAILED/.test(m.text())) errs.push(m.text()); });
      await p.goto(page0 + '#custom');
      await p.waitForTimeout(200);
      await p.selectOption('#cLocPreset', 'tpe');
      await p.selectOption('#cLocPreset', 'thu');
      await p.fill('#cLatLon', '24.1820, 120.6020');
      await p.click('#bEdJump');
      await p.click('#bEdZoomOut');
      await p.click('#bEdZoomOut');
      await p.waitForTimeout(80);
      const box = await p.locator('#cMapCanvas').boundingBox();
      const clickMap = async (rx, ry) => {
        await p.mouse.click(box.x + rx, box.y + ry);
        await p.waitForTimeout(30);
      };
      await clickMap(60, 60);
      await clickMap(270, 60);
      await clickMap(270, 260);
      await clickMap(60, 260);
      if ((await p.textContent('#cEdNodeCount')) !== '4 點') cErrs.push('點地圖 4 下後節點數應為 4 點，實為 ' + (await p.textContent('#cEdNodeCount')));
      const dist4 = parseFloat(await p.textContent('#cEdDist'));
      if (!(dist4 > 3)) cErrs.push('4 點環狀路線距離應 > 3 km，實為 ' + dist4);
      // 復原 → 3 點，再補回 → 4 點
      await p.click('#bEdUndo');
      if ((await p.textContent('#cEdNodeCount')) !== '3 點') cErrs.push('復原後應為 3 點');
      await clickMap(60, 260);
      if ((await p.textContent('#cEdNodeCount')) !== '4 點') cErrs.push('補回節點後應為 4 點');
      // 拖曳最後一點應改變距離、不增加節點數；復原應回復原本距離
      await p.mouse.move(box.x + 60, box.y + 260);
      await p.mouse.down();
      await p.mouse.move(box.x + 60, box.y + 190, { steps: 5 });
      await p.mouse.up();
      await p.waitForTimeout(60);
      const distDrag = parseFloat(await p.textContent('#cEdDist'));
      if ((await p.textContent('#cEdNodeCount')) !== '4 點' || Math.abs(distDrag - dist4) < 0.05) cErrs.push(`拖曳節點後距離未更新 (${dist4} -> ${distDrag})`);
      await p.click('#bEdUndo');
      const distAfterDragUndo = parseFloat(await p.textContent('#cEdDist'));
      if ((await p.textContent('#cEdNodeCount')) !== '4 點' || Math.abs(distAfterDragUndo - dist4) > 0.05) {
        cErrs.push(`拖曳後按復原應回復原距離 (${dist4} vs ${distAfterDragUndo}) 且維持 4 點`);
      }
      // 刪除選取點 → 3 點；按復原 → 回復 4 點，再刪選取點 → 3 點
      await p.click('#bEdDelPt');
      if ((await p.textContent('#cEdNodeCount')) !== '3 點') cErrs.push('刪選取點後應為 3 點');
      await p.click('#bEdUndo');
      if ((await p.textContent('#cEdNodeCount')) !== '4 點') cErrs.push('刪除節點後按復原應回復 4 點');
      await p.click('#bEdDelPt');
      if ((await p.textContent('#cEdNodeCount')) !== '3 點') cErrs.push('再刪選取點後應為 3 點');
      // 拖曳空白處移動地圖不得新增節點
      await p.mouse.move(box.x + 165, box.y + 160);
      await p.mouse.down();
      await p.mouse.move(box.x + 195, box.y + 185, { steps: 5 });
      await p.mouse.up();
      await p.waitForTimeout(50);
      if ((await p.textContent('#cEdNodeCount')) !== '3 點') cErrs.push('拖曳空白地圖不應新增節點');
      // 縮放 + / -
      await p.click('#bEdZoomIn');
      await p.click('#bEdZoomOut');
      // twoTap 清空
      await p.click('#bEdClear');
      if ((await p.textContent('#cEdNodeCount')) !== '3 點') cErrs.push('清空第 1 下不應立即清除');
      await p.click('#bEdClear');
      if ((await p.textContent('#cEdNodeCount')) !== '0 點') cErrs.push('清空第 2 下應清空為 0 點');
      // 重新畫 4 點並儲存路線 1
      await clickMap(60, 60); await clickMap(270, 60); await clickMap(270, 260); await clickMap(60, 260);
      await p.fill('#cName', '東海馬拉松練習');
      await p.fill('#cTargetMin', '25');
      await Promise.all([p.waitForNavigation(), p.click('#bEdSave')]);
      await p.waitForTimeout(200);
      if (!p.url().includes('#race=custom_') || (await p.textContent('#prepName')) !== '東海馬拉松練習') cErrs.push('儲存路線 1 後未導向該路線準備頁');
      const r1Check = await p.evaluate(() => {
        const lat = window.R.route.lat, lon = window.R.route.lon, step = window.R.distance_m / (lat.length - 1);
        const wpCount = (window.R.waypoints && window.R.waypoints.length) || 4;
        let cornerCuts = 0, minD = Infinity, maxD = 0;
        for (let i = 1; i < lat.length; i++) {
          const d = window.CUSTOM.haversine(lat[i - 1], lon[i - 1], lat[i], lon[i]);
          if (Math.abs(d - step) > step * 0.05) cornerCuts++;
          if (d < minD) minD = d;
          if (d > maxD) maxD = d;
        }
        return { n: lat.length, wpCount, step, cornerCuts, minD, maxD };
      });
      if (
        r1Check.n < 21 ||
        r1Check.cornerCuts > r1Check.wpCount - 2 ||
        r1Check.minD < r1Check.step * 0.68 ||
        r1Check.maxD > r1Check.step * 1.05
      ) {
        cErrs.push(`路線 1 等距重採樣異常: ${JSON.stringify(r1Check)}`);
      }
      // 回首頁新增路線 2
      await Promise.all([p.waitForNavigation(), p.evaluate(() => goRace(null))]);
      await p.waitForTimeout(150);
      await Promise.all([p.waitForNavigation(), p.click('#bAddCustom')]);
      await p.waitForTimeout(150);
      await p.click('#bEdZoomOut');
      const box2 = await p.locator('#cMapCanvas').boundingBox();
      await p.mouse.click(box2.x + 80, box2.y + 100);
      await p.mouse.click(box2.x + 260, box2.y + 100);
      await p.fill('#cName', '河濱長跑');
      await p.fill('#cTargetMin', '12');
      await Promise.all([p.waitForNavigation(), p.click('#bEdSave')]);
      await p.waitForTimeout(150);
      // 切到 300px 檢查首頁顯示自訂路線（v0.23 起不再預載東海 4.2K）、SVG 縮圖與不破版
      await p.setViewportSize({ width: 300, height: 844 });
      await Promise.all([p.waitForNavigation(), p.evaluate(() => goRace(null))]);
      await p.waitForTimeout(200);
      if ((await p.locator('#customList .ccard').count()) !== 2) cErrs.push('首頁應顯示 2 條手繪自訂路線');
      if ((await p.locator('#customList .cthumb svg').count()) !== 2) cErrs.push('首頁自訂路線應各有 SVG 縮圖');
      if ((await p.locator('#raceList .ricon svg').count()) !== 11) cErrs.push('首頁內建賽事圖示數量仍應為 11');
      (await overflow(p)).forEach(x => cErrs.push('首頁多條自訂路線(300px): ' + x));
      // 編輯路線 2（含修改目標時間並確認同步到該場設定）
      const r2Id = await p.locator('#customList .ccard').first().getAttribute('data-cid');
      await Promise.all([p.waitForNavigation(), p.click(`[data-cedit="${r2Id}"]`)]);
      await p.waitForTimeout(150);
      await p.fill('#cName', '河濱長跑改');
      await p.fill('#cTargetMin', '15');
      await Promise.all([p.waitForNavigation(), p.click('#bEdSave')]);
      await p.waitForTimeout(150);
      if ((await p.inputValue('#target')) !== '15') cErrs.push('編輯路線目標時間後未同步到準備頁 #target=' + (await p.inputValue('#target')));
      await Promise.all([p.waitForNavigation(), p.evaluate(() => goRace(null))]);
      await p.waitForTimeout(150);
      const homeTxtAfterEdit = await p.textContent('#customList');
      if (!homeTxtAfterEdit.includes('河濱長跑改') || !homeTxtAfterEdit.includes('0:15')) cErrs.push('編輯路線 2 後首頁名稱或新目標時間未更新：' + homeTxtAfterEdit);
      // twoTap 刪除路線 2
      await p.click(`[data-cdel="${r2Id}"]`);
      await p.click(`[data-cdel="${r2Id}"]`);
      await p.waitForTimeout(100);
      if ((await p.locator('#customList .ccard').count()) !== 1 || (await p.textContent('#customList')).includes('河濱長跑改')) {
        cErrs.push('刪除路線 2 失敗');
      }
      errs.forEach(x => cErrs.push(x));
      await ctx.close();
    }
    // 3. v0.23 首頁自訂路線清理（tunghai_v3）：無預載、無 #customTplBar、友善空狀態、升級安全清除未改版範本並保留使用者自訂路線
    {
      // 3a. 全新開啟 #home（300px & 390px）：無 #customTplBar、無預載 custom_tunghai_4k、顯示空狀態引導，編輯器內保留 #cEdTplBar
      for (const w of [300, 390]) {
        const { p, ctx, errs } = await open('home', w);
        await p.waitForTimeout(200);
        if ((await p.locator('#customTplBar').count()) !== 0) cErrs.push(`#home(${w}px) 不應再有 #customTplBar`);
        const listTxt = await p.textContent('#customList');
        if (listTxt.includes('東海故事盃 4.2K') || !listTxt.includes('還沒有自己繪製的練習路線') || !listTxt.includes('練習・詳情')) {
          cErrs.push(`全新 #home(${w}px) #customList 空狀態不符：${listTxt}`);
        }
        (await overflow(p)).forEach(x => cErrs.push(`首頁空自訂區(${w}px): ${x}`));
        if (w === 390) {
          await Promise.all([p.waitForNavigation(), p.click('#bAddCustom')]);
          await p.waitForTimeout(150);
          await p.click('[data-edtpl="4k"]');
          await p.waitForTimeout(100);
          if ((await p.textContent('#cEdNodeCount')) !== '112 點' || (await p.textContent('#cEdDist')) !== '4.19 km') {
            cErrs.push('編輯器一鍵載入東海 4.2K 點數或距離不符：' + (await p.textContent('#cEdNodeCount')) + ' / ' + (await p.textContent('#cEdDist')));
          }
          await p.setViewportSize({ width: 300, height: 844 });
          await p.waitForTimeout(80);
          (await overflow(p)).forEach(x => cErrs.push(`編輯器範本(300px): ${x}`));
        }
        errs.forEach(x => cErrs.push(x));
        await ctx.close();
      }
      // 3b. 模擬 tunghai_v2 → tunghai_v3 升級：未改版 custom_tunghai_4k 安全清除，使用者自繪 custom_old 與已改名 custom_tunghai_8k 完整保留
      {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(String(e)));
        await p.goto(page0 + '#metro');
        await p.evaluate(() => {
          const w4 = window.CUSTOM.buildTunghaiWaypoints(1);
          const w8 = window.CUSTOM.buildTunghaiWaypoints(2);
          localStorage.setItem('rn_custom_routes', JSON.stringify({
            custom_tunghai_4k: {
              id: 'custom_tunghai_4k',
              name: '東海故事盃 4.2K（單圈練習）',
              targetMin: 28,
              waypoints: w4,
              createdAt: 1730000000000,
              updatedAt: 1730000000000
            },
            custom_tunghai_8k: {
              id: 'custom_tunghai_8k',
              name: '我的改版東海',
              targetMin: 55,
              waypoints: w8,
              createdAt: 1735000000000,
              updatedAt: 1735000000000
            },
            custom_old: {
              id: 'custom_old',
              name: '舊版既有路線',
              targetMin: 20,
              waypoints: [[24.18, 120.60], [24.18, 120.63]],
              createdAt: 1735000000000,
              updatedAt: 1735000000000
            }
          }));
          localStorage.setItem('rn_cseed', 'tunghai_v2');
        });
        await p.goto(page0 + '#home');
        await p.reload();
        await p.waitForTimeout(200);
        const lt = await p.textContent('#customList');
        if (lt.includes('東海故事盃 4.2K（單圈練習）')) {
          cErrs.push('升級 tunghai_v3 應清除未修改的 custom_tunghai_4k：' + lt);
        }
        if (!lt.includes('舊版既有路線') || !lt.includes('我的改版東海')) {
          cErrs.push('升級 tunghai_v3 應保留使用者手繪與已改名路線：' + lt);
        }
        errs.forEach(x => cErrs.push(x));
        await ctx.close();
      }
    }
    if (cErrs.length) { fails++; console.log('❌ 自訂路線編輯器與持久化：\n   - ' + cErrs.join('\n   - ')); }
    else console.log('✅ 自訂路線編輯器與持久化：手勢、復原/拖曳/刪除/清空、tunghai_v3 清理與保留、300px 檢查全過');
  }

  // 自訂練習路線（二）：示範完賽、離線 pgMap、0:00 立即起跑、中途切入與 >50m 偏離語音警示
  {
    const crErrs = [];
    // 1. #race=custom_selftest&selftest 示範完賽 + 300px/390px + 亮暗主題 + 離線 pgMap Canvas
    for (const w of [300, 390]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 844 } });
      const p = await ctx.newPage(); const errs = []; const extReqs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate/.test(m.text())) errs.push(m.text()); });
      p.on('request', req => { if (/^https?:/i.test(req.url())) extReqs.push(req.url()); });
      await p.goto(page0 + '#race=custom_selftest&selftest');
      await p.waitForFunction(() => window.__selftest, null, { timeout: 60000 });
      const res = await p.evaluate(() => window.__selftest);
      crErrs.push(...errs, ...res.errs);
      if (!res.course.custom || res.course.offWarnM !== 50) crErrs.push(`custom_selftest(${w}) course.custom/offWarnM 不符`);
      if (w === 390) fs.writeFileSync(path.join(out, 'course-custom_selftest.json'), JSON.stringify(res.course));
      for (const th of ['dark', 'light']) {
        await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), th);
        for (const t of ['tPrep', 'tRace', 'tPlan', 'tMap']) {
          await p.click('#' + t);
          await p.waitForTimeout(100);
          (await overflow(p)).forEach(x => crErrs.push(`custom_selftest(${w}/${th}/${t}) ${x}`));
          const txt = await p.textContent('#pg' + t.slice(1));
          if (/NaN|undefined/.test(txt)) crErrs.push(`custom_selftest(${w}/${th}/${t}) 出現 NaN/undefined`);
        }
        if (!(await p.isVisible('#customRaceMap')) || (await p.isVisible('#mapimg'))) {
          crErrs.push(`custom_selftest(${w}/${th}) pgMap 應顯示 Canvas 並隱藏靜態 img`);
        }
      }
      const zoomLabels = await p.$$eval('#zoomSel button', els => els.map(e => e.textContent));
      if (new Set(zoomLabels).size !== zoomLabels.length) {
        crErrs.push(`custom_selftest(${w}) #zoomSel 不應有重複按鈕：${JSON.stringify(zoomLabels)}`);
      }
      if (extReqs.length) crErrs.push(`custom_selftest(${w}) 跑步畫面不應發起網路請求: ${extReqs[0]}`);
      await ctx.close();
    }

    // 1b. #race=custom_tunghai_4k&selftest 示範完賽（含大肚山真實海拔、300px/390px 無溢位＋輸出 TrackerCheck JSON）
    for (const w of [300, 390]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 844 } });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate/.test(m.text())) errs.push(m.text()); });
      await p.goto(page0 + '#race=custom_tunghai_4k&selftest');
      await p.waitForFunction(() => window.__selftest, null, { timeout: 60000 });
      const res = await p.evaluate(() => window.__selftest);
      crErrs.push(...errs, ...res.errs);
      const elev = res.course && res.course.route && res.course.route.elev || [];
      if (elev.length < 50 || Math.max(...elev) < 184 || Math.min(...elev) > 126) {
        crErrs.push(`custom_tunghai_4k(${w}) 應帶真實大肚山海拔 124–188 m，實為 ${Math.min(...elev)}–${Math.max(...elev)}`);
      }
      if (w === 390) fs.writeFileSync(path.join(out, 'course-custom_tunghai_4k.json'), JSON.stringify(res.course));
      for (const t of ['tPrep', 'tRace', 'tPlan', 'tMap']) {
        await p.click('#' + t);
        await p.waitForTimeout(80);
        (await overflow(p)).forEach(x => crErrs.push(`custom_tunghai_4k(${w}/${t}) ${x}`));
      }
      await ctx.close();
    }

    // 2. 模擬 GPS：0:00 立即起跑、2.5K 中途切入不補發 1K/2K、3.05K 報 3 公里、70m 偏離提醒＋冷卻、10m 解除、完賽後不誤報
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.addInitScript(() => {
        let fakeNow = 1700000000000;
        Date.now = () => fakeNow;
        window.__advTime = ms => { fakeNow += ms; };
        window.__testSaid = [];
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        Object.defineProperty(window, 'speechSynthesis', {
          value: {
            getVoices: () => [],
            speak: u => { window.__testSaid.push(u && u.text ? u.text : String(u)); },
            onvoiceschanged: null
          },
          configurable: true
        });
        let geoCb = null;
        Object.defineProperty(navigator, 'geolocation', {
          value: {
            watchPosition: (cb) => { geoCb = cb; return 1; },
            clearWatch: () => { geoCb = null; },
            getCurrentPosition: () => {}
          },
          configurable: true
        });
        window.__pushGps = (lat, lon, acc = 8) => {
          if (geoCb) geoCb({ coords: { latitude: lat, longitude: lon, accuracy: acc } });
        };
      });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate/.test(m.text())) errs.push(m.text()); });
      await p.goto(page0 + '#home');
      await p.waitForTimeout(150);
      const rid = await p.evaluate(() => {
        const rec = window.CUSTOM.saveRecord({
          name: 'GPS模擬測試5K',
          targetMin: 30,
          waypoints: [[24.1800, 120.6000], [24.1800, 120.6492]]
        });
        return rec.id;
      });
      await Promise.all([p.waitForNavigation(), p.evaluate(id => goRace(id), rid)]);
      await p.waitForTimeout(200);
      await p.click('#bPrepGo');
      await p.waitForTimeout(100);
      const tRunState = await p.evaluate(() => ({ hidden: document.getElementById('tRun').hidden, navTimer: document.getElementById('navTimer').textContent }));
      if (tRunState.hidden) crErrs.push('自訂路線按開始定位應立即進入計時中 (#tRun.hidden === false)');
      if (!(await p.isVisible('#navTimer')) || !/^0:00:0[0-2]$/.test(tRunState.navTimer)) crErrs.push('自訂路線起跑時間應從 0:00 起算並顯示在 #navTimer，實為 ' + tRunState.navTimer);

      const lonAtM = m => 120.6000 + m / (111320 * Math.cos(24.18 * Math.PI / 180));
      const latAtOffM = m => 24.1800 + m / 110574;

      // 第一點落在 2.5 km（acc=8m）
      await p.evaluate(([la, lo]) => { window.__advTime(2000); window.__pushGps(la, lo, 8); }, [24.1800, lonAtM(2500)]);
      await p.waitForTimeout(80);
      const km25 = await p.textContent('#km');
      if (Math.abs(parseFloat(km25) - 2.5) > 0.1) crErrs.push('中途切入 2.5K 後 #km 應顯示 2.5，實為 ' + km25);
      const saidAfterEntry = await p.evaluate(() => window.__testSaid.slice());
      if (saidAfterEntry.some(s => /^[12]公里，/.test(s)) || saidAfterEntry.some(s => /1K|2K/.test(s))) {
        crErrs.push('中途切入 2.5K 不應補發 1K/2K 語音或分段：' + JSON.stringify(saidAfterEntry));
      }

      // 前進 180 秒到 3.05 km → 應報 3 公里
      await p.evaluate(([la, lo]) => { window.__advTime(180000); window.__pushGps(la, lo, 8); }, [24.1800, lonAtM(3050)]);
      await p.waitForTimeout(80);
      const saidAt3k = await p.evaluate(() => window.__testSaid.slice());
      if (!saidAt3k.some(s => /^3公里，/.test(s))) crErrs.push('過 3.05K 未播報 3 公里語音：' + JSON.stringify(saidAt3k));

      // 切到 pgMap 檢查離線動態地圖狀態
      await p.click('#tMap');
      await p.waitForTimeout(80);
      if (!(await p.isVisible('#customRaceMap')) || (await p.isVisible('#mapimg'))) crErrs.push('GPS 模式下 pgMap 應顯示 Canvas');
      if (!(await p.textContent('#cmapStatus')).includes('在路線上')) crErrs.push('在路線上時 #cmapStatus 應顯示在路線上');

      // 連續 2 點偏離 70m → 觸發 >50m 偏離提醒與語音（每 5 秒前進 ~15 m ≈ 3 m/s）
      await p.evaluate(([la, lo1, lo2]) => {
        window.__advTime(5000); window.__pushGps(la, lo1, 8);
        window.__advTime(5000); window.__pushGps(la, lo2, 8);
      }, [latAtOffM(70), lonAtM(3065), lonAtM(3080)]);
      await p.waitForTimeout(80);
      if (!(await p.textContent('#cmapStatus')).includes('偏離路線')) crErrs.push('偏離 70m 時 #cmapStatus 未顯示偏離路線');
      await p.click('#tRace');
      await p.waitForTimeout(80);
      if (!(await p.textContent('#alert')).includes('偏離路線')) crErrs.push('偏離 70m 時 #alert 未顯示偏離路線');
      const offSaid1 = (await p.evaluate(() => window.__testSaid.filter(s => s.includes('偏離路線')))).length;
      if (offSaid1 < 1) crErrs.push('連續 2 點偏離 70m 未觸發偏離語音');

      // 5 秒後再送一點 70m 偏離 → 60s 冷卻內不得重複播報
      await p.evaluate(([la, lo]) => { window.__advTime(5000); window.__pushGps(la, lo, 8); }, [latAtOffM(70), lonAtM(3095)]);
      await p.waitForTimeout(80);
      const offSaid2 = (await p.evaluate(() => window.__testSaid.filter(s => s.includes('偏離路線')))).length;
      if (offSaid2 !== offSaid1) crErrs.push('60 秒冷卻期內不應重複播報偏離語音');

      // 6 秒後回到 10m 內 → 解除警告＋播報已回到路線
      await p.evaluate(([la, lo]) => { window.__advTime(6000); window.__pushGps(la, lo, 8); }, [latAtOffM(10), lonAtM(3115)]);
      await p.waitForTimeout(80);
      if ((await p.textContent('#alert')).includes('偏離路線')) crErrs.push('回到 10m 內應解除 #alert 偏離警告');
      const backSaid = await p.evaluate(() => window.__testSaid.some(s => s.includes('已回到路線')));
      if (!backSaid) crErrs.push('回到 10m 內應播報已回到路線');
      await p.click('#tMap');
      await p.waitForTimeout(80);
      if (!(await p.textContent('#cmapStatus')).includes('在路線上')) crErrs.push('回到 10m 內 #cmapStatus 應恢復在路線上');

      // 前進到終點 5.0 km → 自動完賽，完賽後再送 70m 偏離不應再觸發警告
      await p.evaluate(([la, lo]) => {
        window.__advTime(300000); window.__pushGps(la, lo, 8);
        window.__advTime(300000); window.__pushGps(la, 120.6492, 8);
      }, [24.1800, lonAtM(4200)]);
      await p.waitForTimeout(120);
      if (!(await p.isVisible('#pgFinish'))) crErrs.push('跑到自訂路線終點未自動完賽');
      const saidBeforePost = await p.evaluate(() => window.__testSaid.filter(s => s.includes('偏離路線')).length);
      await p.evaluate(([la, lo]) => { window.__advTime(10000); window.__pushGps(la, lo, 8); window.__advTime(5000); window.__pushGps(la, lo, 8); }, [latAtOffM(70), 120.6492]);
      await p.waitForTimeout(80);
      const saidAfterPost = await p.evaluate(() => window.__testSaid.filter(s => s.includes('偏離路線')).length);
      if (saidAfterPost !== saidBeforePost) crErrs.push('完賽後不應再觸發偏離路線語音');
      errs.forEach(x => crErrs.push(x));
      await ctx.close();
    }
    if (crErrs.length) { fails++; console.log('❌ 自訂路線執行、離線地圖與 GPS 模擬：\n   - ' + crErrs.join('\n   - ')); }
    else console.log('✅ 自訂路線執行、離線地圖與 GPS 模擬：示範完賽、0:00 起跑、中途切入與 >50m 偏離警示全過');
  }

  // v0.20 自訂練習路線「導航＋數據合一」即時街道地圖與 GPS 跑向導航儀表板
  {
    const nvErrs = [];
    // Helper: 檢查矩形之間是否重疊
    const checkNoOverlap = async (p, ids, label) => {
      const ov = await p.evaluate(list => {
        const rects = list.map(id => {
          const el = document.getElementById(id);
          if (!el || el.hidden || !el.offsetParent) return null;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return null;
          return { id, r };
        }).filter(Boolean);
        const bad = [];
        for (let i = 0; i < rects.length; i++) {
          for (let j = i + 1; j < rects.length; j++) {
            const a = rects[i].r, b = rects[j].r;
            if (!(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5)) {
              bad.push(`${rects[i].id} 與 ${rects[j].id} 重疊`);
            }
          }
        }
        return bad;
      }, ids);
      ov.forEach(x => nvErrs.push(`${label}: ${x}`));
    };

    // 1. 純計算 CUSTOM.nextTurn() 檢查（SELFTEST_FIXTURE / 東海 4.2K / 東海 21K）
    {
      const { p, ctx, errs } = await open('home&selftest', 390);
      await p.waitForTimeout(150);
      const ntErrs = await p.evaluate(() => {
        const out = [];
        const makeProj = rec => {
          const race = window.CUSTOM.buildRace(rec);
          const lat = race.route.lat, lon = race.route.lon, total = race.distance_m;
          const lat0 = (Math.min(...lat) + Math.max(...lat)) / 2;
          const lon0 = (Math.min(...lon) + Math.max(...lon)) / 2;
          const cx = Math.cos(lat0 * Math.PI / 180);
          return {
            PX: lon.map(l => (l - lon0) * cx * 111320),
            PY: lat.map(l => (l - lat0) * 110574),
            TOTAL: total
          };
        };
        // A. SELFTEST_FIXTURE 順時針矩形（北→東→南→西）
        const fRec = window.CUSTOM.getRecord('custom_selftest');
        const fp = makeProj(fRec);
        const f0 = window.CUSTOM.nextTurn(fp.PX, fp.PY, fp.TOTAL, 0);
        if (f0.kind !== 'straight' || f0.turnKind !== 'right' || f0.icon !== '⬆') out.push('SELFTEST 0m 應為 straight->right: ' + JSON.stringify(f0));
        const fRight = window.CUSTOM.nextTurn(fp.PX, fp.PY, fp.TOTAL, 650);
        if (fRight.kind !== 'right' || fRight.turnKind !== 'right' || fRight.icon !== '↱') out.push('SELFTEST 650m 應為右轉: ' + JSON.stringify(fRight));
        const fFin = window.CUSTOM.nextTurn(fp.PX, fp.PY, fp.TOTAL, fp.TOTAL - 100);
        if (fFin.turnKind !== 'finish' || fFin.icon !== '🏁') out.push('SELFTEST 終點前 100m 應為終點: ' + JSON.stringify(fFin));

        // B. 東海 4.2K（custom_tunghai_4k）關鍵轉彎驗證
        const th4 = makeProj(window.CUSTOM.getRecord('custom_tunghai_4k'));
        const t0 = window.CUSTOM.nextTurn(th4.PX, th4.PY, th4.TOTAL, 0);
        if (t0.turnKind !== 'left') out.push('東海4K 0m 應預告左轉約農路，實為 ' + JSON.stringify(t0));
        const t250 = window.CUSTOM.nextTurn(th4.PX, th4.PY, th4.TOTAL, 250);
        if (t250.icon !== '↰' || !t250.text.includes('後左轉')) out.push('東海4K 250m 應為 ↰ 後左轉，實為 ' + JSON.stringify(t250));
        const t750 = window.CUSTOM.nextTurn(th4.PX, th4.PY, th4.TOTAL, 750);
        if (t750.icon !== '↱' || !t750.text.includes('後右轉')) out.push('東海4K 750m 應為 ↱ 後右轉，實為 ' + JSON.stringify(t750));
        const t2350 = window.CUSTOM.nextTurn(th4.PX, th4.PY, th4.TOTAL, 2350);
        if (t2350.turnKind !== 'left' || t2350.icon !== '↰') out.push('東海4K 2350m(教堂) 應為 ↰ 左轉，實為 ' + JSON.stringify(t2350));
        const t2950 = window.CUSTOM.nextTurn(th4.PX, th4.PY, th4.TOTAL, 2950);
        if (t2950.kind !== 'straight' || t2950.icon !== '⬆' || !t2950.text.includes('順路直行')) out.push('東海4K 2950m(過大會) 應為 ⬆ 順路直行，實為 ' + JSON.stringify(t2950));
        const t4120 = window.CUSTOM.nextTurn(th4.PX, th4.PY, th4.TOTAL, 4120);
        if (t4120.turnKind !== 'finish' || t4120.icon !== '🏁') out.push('東海4K 4120m 應為 🏁 抵達終點，實為 ' + JSON.stringify(t4120));

        // C. 東海 21K（5 圈）第 1 圈→第 2 圈銜接處 4150m 應預告左轉進下一圈
        const th21 = makeProj({
          id: 'custom_tunghai_21k',
          name: '東海 21K',
          targetMin: 140,
          waypoints: window.CUSTOM.buildTunghaiWaypoints(5)
        });
        const t4150 = window.CUSTOM.nextTurn(th21.PX, th21.PY, th21.TOTAL, 4150);
        if (t4150.kind !== 'left' || t4150.icon !== '↰' || !t4150.text.includes('後左轉')) out.push('東海21K 4150m 圈際銜接應為 ↰ 後左轉，實為 ' + JSON.stringify(t4150));
        return out;
      });
      nvErrs.push(...errs, ...ntErrs);
      await ctx.close();
    }

    // 2. 儀表板響應式檢查（300px / 390px、dark / light、零重疊、零外部請求、三模式切換、拖曳＋回我位置、截圖）
    for (const [rid, w, th, shotName] of [
      ['custom_selftest', 390, 'dark', 'custom-nav-dark-390.png'],
      ['custom_selftest', 300, 'light', 'custom-nav-light-300.png'],
      ['custom_tunghai_4k', 390, 'dark', 'custom-nav-tunghai.png']
    ]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 844 } });
      const p = await ctx.newPage(); const errs = []; const extReqs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate/.test(m.text())) errs.push(m.text()); });
      p.on('request', req => { if (/^https?:/i.test(req.url())) extReqs.push(req.url()); });
      await p.goto(`${page0}#race=${rid}&selftest`);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 60000 });
      await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), th);
      await p.click('#tRace');
      await p.click('#bManual');
      await p.evaluate(() => {
        const s = document.getElementById('slider');
        s.value = '250';
        s.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await p.waitForTimeout(150);

      for (const id of ['customNavCockpit', 'navBanner', 'navMapCanvas', 'navDataCard', 'navGrade', 'bNavViewMode', 'bNavKeep', 'bNavTts', 'bNavZoomIn', 'bNavZoomOut']) {
        if (!(await p.isVisible('#' + id))) nvErrs.push(`${rid}(${w}/${th}) #${id} 未顯示`);
      }
      for (const hiddenId of ['glanceCard', 'secCard', 'stripCard', 'lmCard', 'timeCard']) {
        if (await p.isVisible('#' + hiddenId)) nvErrs.push(`${rid}(${w}/${th}) 官方卡片 #${hiddenId} 應隱藏`);
      }
      (await overflow(p)).forEach(x => nvErrs.push(`${rid}(${w}/${th}/pgRace) ${x}`));
      await checkNoOverlap(p, ['bNavViewMode', 'bNavKeep', 'bNavTts', 'bNavZoomIn', 'bNavZoomOut', 'bNavRecenter'], `${rid}(${w}/${th}/pgRace)`);
      const raceTxt = await p.textContent('#pgRace');
      if (/NaN|undefined/.test(raceTxt)) nvErrs.push(`${rid}(${w}/${th}) #pgRace 出現 NaN/undefined`);

      await p.screenshot({ path: path.join(out, shotName), fullPage: true });

      // 測試視角切換：跑向朝上 → 北朝上 → 全圖 → 跑向朝上
      if ((await p.textContent('#bNavViewMode')) !== '🧭 跑向朝上') nvErrs.push(`${rid} 預設應為 🧭 跑向朝上`);
      await p.click('#bNavViewMode');
      if ((await p.textContent('#bNavViewMode')) !== '⬆ 北朝上') nvErrs.push(`${rid} 點一下應切為 ⬆ 北朝上`);
      await p.click('#bNavViewMode');
      if ((await p.textContent('#bNavViewMode')) !== '🗺 全圖') nvErrs.push(`${rid} 再點一下應切為 🗺 全圖`);
      if (!(await p.isVisible('#bNavRecenter'))) nvErrs.push(`${rid} 全圖模式下應顯示 🎯 回我位置`);
      await p.click('#bNavViewMode');
      if ((await p.textContent('#bNavViewMode')) !== '🧭 跑向朝上') nvErrs.push(`${rid} 第三下應切回 🧭 跑向朝上`);

      // 拖曳 #navMapCanvas → 出現 🎯 回我位置 → 點擊收回
      const mbox = await p.locator('#navMapCanvas').boundingBox();
      await p.mouse.move(mbox.x + mbox.width / 2, mbox.y + mbox.height / 2);
      await p.mouse.down();
      await p.mouse.move(mbox.x + mbox.width / 2 + 45, mbox.y + mbox.height / 2 + 35, { steps: 5 });
      await p.mouse.up();
      await p.waitForTimeout(80);
      if (!(await p.isVisible('#bNavRecenter'))) nvErrs.push(`${rid}(${w}) 拖曳地圖後應顯示 #bNavRecenter`);
      await checkNoOverlap(p, ['bNavViewMode', 'bNavKeep', 'bNavTts', 'bNavZoomIn', 'bNavZoomOut', 'bNavRecenter'], `${rid}(${w}/${th}/recenter)`);
      await p.click('#bNavRecenter');
      await p.waitForTimeout(80);
      if (await p.isVisible('#bNavRecenter')) nvErrs.push(`${rid}(${w}) 點擊 🎯 回我位置後應恢復跟隨並隱藏按鈕`);

      // pgMap 按鈕不重疊與零溢位
      await p.click('#tMap');
      await p.waitForTimeout(120);
      (await overflow(p)).forEach(x => nvErrs.push(`${rid}(${w}/${th}/pgMap) ${x}`));
      await checkNoOverlap(p, ['bCmapMode', 'bCmapKeep', 'bCmapTts', 'bCmapIn', 'bCmapOut', 'bCmapCenter'], `${rid}(${w}/${th}/pgMap)`);

      if (extReqs.length) nvErrs.push(`${rid}(${w}/${th}) &selftest 不得發出外部圖磚請求: ${extReqs[0]}`);
      nvErrs.push(...errs);
      await ctx.close();
    }

    // 3. 💡 恆亮切換跨分頁同步與重載持久化（非 &selftest）
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route('https://**/*', route => route.abort());
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate|ERR_FAILED/.test(m.text())) errs.push(m.text()); });
      await p.goto(page0 + '#race=custom_tunghai_4k');
      await p.waitForTimeout(200);
      await p.click('#tRace');
      await p.waitForTimeout(100);
      if ((await p.textContent('#bNavKeep')) !== '💡 恆亮') nvErrs.push('初始 #bNavKeep 應為 💡 恆亮');
      await p.click('#bNavKeep');
      await p.waitForTimeout(80);
      if ((await p.textContent('#bNavKeep')) !== '💡 恆亮中') nvErrs.push('點擊後 #bNavKeep 應為 💡 恆亮中');
      await p.click('#tMap');
      await p.waitForTimeout(80);
      if ((await p.textContent('#bCmapKeep')) !== '💡 恆亮中') nvErrs.push('#bCmapKeep 未同步為 💡 恆亮中');
      await p.click('#tRace');
      await p.click('#bMore');
      await p.waitForTimeout(80);
      if ((await p.textContent('#bKeep')) !== '開') nvErrs.push('#bKeep 未同步為 開');
      await p.reload();
      await p.waitForTimeout(200);
      await p.click('#tRace');
      await p.waitForTimeout(100);
      if ((await p.textContent('#bNavKeep')) !== '💡 恆亮中') nvErrs.push('重載後 #bNavKeep 持久化失敗');
      nvErrs.push(...errs);
      await ctx.close();
    }

    // 4. 即時 GPS 航向角（explicit heading ＋ >=3m 座標推算）＋ 偏離紅色警示橫幅與截圖
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route('https://**/*', route => route.abort());
      await ctx.addInitScript(() => {
        let fakeNow = 1700000000000;
        Date.now = () => fakeNow;
        window.__advTime = ms => { fakeNow += ms; };
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        Object.defineProperty(window, 'speechSynthesis', {
          value: { getVoices: () => [], speak: () => {}, onvoiceschanged: null },
          configurable: true
        });
        let geoCb = null;
        Object.defineProperty(navigator, 'geolocation', {
          value: { watchPosition: cb => { geoCb = cb; return 1; }, clearWatch: () => { geoCb = null; }, getCurrentPosition: () => {} },
          configurable: true
        });
        window.__pushGpsEx = (lat, lon, acc = 8, heading = null, speed = null) => {
          if (geoCb) geoCb({ coords: { latitude: lat, longitude: lon, accuracy: acc, heading, speed } });
        };
      });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate|ERR_FAILED/.test(m.text())) errs.push(m.text()); });
      await p.goto(page0 + '#race=custom_tunghai_4k');
      await p.waitForTimeout(200);
      await p.click('#bPrepGo');
      await p.waitForTimeout(120);
      const pts = await p.evaluate(() => ({ lat: window.R.route.lat, lon: window.R.route.lon }));
      // 先送顯式 heading=265（往西沿約農路）
      await p.evaluate(([la, lo]) => { window.__advTime(2000); window.__pushGpsEx(la, lo, 7, 265, 3.2); }, [pts.lat[2], pts.lon[2]]);
      await p.waitForTimeout(100);
      const st1 = await p.evaluate(() => window.CUSTOM.getNavState(document.getElementById('navMapCanvas')));
      if (st1.headingDeg == null || Math.abs(st1.headingDeg - 265) > 25) nvErrs.push('顯式 GPS heading=265 未反映至導航角：' + JSON.stringify(st1));

      // 再送無 heading 但往南位移 > 50m 的點，驗證 >=3m 位移航向推算（應趨近 180°）
      await p.evaluate(([la, lo]) => { window.__advTime(45000); window.__pushGpsEx(la, lo, 8, null, null); }, [pts.lat[2] - 80 / 110574, pts.lon[2]]);
      await p.waitForTimeout(100);
      const kmTxt = await p.textContent('#navKm');
      const tmrTxt = await p.textContent('#navTimer');
      if (parseFloat(kmTxt) <= 0 || tmrTxt === '0:00:00') nvErrs.push(`GPS 移動後儀表板數據未更新: km=${kmTxt}, timer=${tmrTxt}`);
      const st2 = await p.evaluate(() => window.CUSTOM.getNavState(document.getElementById('navMapCanvas')));
      if (st2.headingDeg == null || Math.abs(st2.headingDeg - 180) > 65) nvErrs.push('無 heading 位移航向推算未朝南收斂：' + JSON.stringify(st2));

      // 連續 2 點偏離 > 50m（往北偏 75m）→ #navBanner 應變紅警（nav-banner off）
      const offLat = pts.lat[2] + 75 / 110574;
      await p.evaluate(([la, lo1, lo2]) => {
        window.__advTime(5000); window.__pushGpsEx(la, lo1, 8, 270, 3.0);
        window.__advTime(5000); window.__pushGpsEx(la, lo2, 8, 270, 3.0);
      }, [offLat, pts.lon[2], pts.lon[2] - 10 / (111320 * Math.cos(pts.lat[2] * Math.PI / 180))]);
      await p.waitForTimeout(120);
      const bnCls = await p.getAttribute('#navBanner', 'class');
      const bnMain = await p.textContent('#navTurnMain');
      const bnSub = await p.textContent('#navTurnSub');
      if (!bnCls.includes('off') || !bnMain.includes('偏離路線') || !bnSub.includes('請往虛線方向返回')) {
        nvErrs.push(`偏離 >50m 時 #navBanner 應顯示紅色警示：cls=${bnCls}, main=${bnMain}, sub=${bnSub}`);
      }
      await p.screenshot({ path: path.join(out, 'custom-nav-offroute.png'), fullPage: true });

      // 回到 10m 內 → 紅色警示應解除，恢復轉彎導航
      await p.evaluate(([la, lo]) => { window.__advTime(6000); window.__pushGpsEx(la, lo, 8, 270, 3.0); }, [pts.lat[3], pts.lon[3]]);
      await p.waitForTimeout(100);
      const bnClsAfter = await p.getAttribute('#navBanner', 'class');
      if (bnClsAfter.includes('off')) nvErrs.push('回到路線後 #navBanner 紅色偏離警示應解除');

      nvErrs.push(...errs);
      await ctx.close();
    }

    // 5. v0.21：官方賽事統一即時互動地圖＋圖層切換、起跑靜止羅盤朝向、resetNorth、轉彎前 30m 語音提醒與一鍵靜音同步
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route('https://**/*', route => route.abort());
      await ctx.addInitScript(() => {
        let fakeNow = 1700000000000;
        Date.now = () => fakeNow;
        window.__advTime = ms => { fakeNow += ms; };
        window.__v21Said = [];
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        Object.defineProperty(window, 'speechSynthesis', {
          value: { getVoices: () => [], speak: u => { window.__v21Said.push(u && u.text ? u.text : String(u)); }, onvoiceschanged: null },
          configurable: true
        });
        let geoCb = null;
        Object.defineProperty(navigator, 'geolocation', {
          value: { watchPosition: cb => { geoCb = cb; return 1; }, clearWatch: () => { geoCb = null; }, getCurrentPosition: () => {} },
          configurable: true
        });
        window.__pushGps21 = (lat, lon, acc = 6) => {
          if (geoCb) geoCb({ coords: { latitude: lat, longitude: lon, accuracy: acc, heading: null, speed: 3.0 } });
        };
      });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate|ERR_FAILED/.test(m.text())) errs.push(m.text()); });

      // 5a. 官方賽事 tunghai-4k-2027：pgMap 預設即時互動地圖＋一鍵切官方圖＋羅盤朝向＋#raceTurnBar
      await p.goto(page0 + '#race=tunghai-4k-2027');
      await p.waitForTimeout(200);
      await p.click('#tMap');
      await p.waitForTimeout(150);
      if (!(await p.isVisible('#customRaceMap')) || !(await p.isVisible('#mapLayerBar'))) {
        nvErrs.push('官方賽事 tunghai-4k-2027 pgMap 應預設顯示統一即時互動地圖與圖層切換列');
      }
      await checkNoOverlap(p, ['bCmapMode', 'bCmapKeep', 'bCmapTts', 'bCmapIn', 'bCmapOut', 'bCmapCenter'], 'tunghai-4k-2027(pgMap)');
      // 模擬靜止起跑時羅盤指向 135° → rotDeg 應旋轉至 -135° (=225°)；resetNorth 應切回正北 0°
      await p.evaluate(() => window.onCompass(135));
      await p.waitForTimeout(80);
      const cst1 = await p.evaluate(() => window.CUSTOM.getNavState(document.getElementById('customRaceMap')));
      if (cst1.compassDeg == null || Math.abs(cst1.compassDeg - 135) > 2 || Math.abs(((cst1.rotDeg - 225 + 540) % 360) - 180) > 5) {
        nvErrs.push('靜止羅盤 135° 未驅動地圖旋轉：' + JSON.stringify(cst1));
      }
      await p.evaluate(() => window.CUSTOM.resetNorth(document.getElementById('customRaceMap')));
      await p.waitForTimeout(80);
      const cst2 = await p.evaluate(() => window.CUSTOM.getNavState(document.getElementById('customRaceMap')));
      if (cst2.viewMode !== 'north' || Math.abs(cst2.rotDeg) > 1) {
        nvErrs.push('resetNorth() 未切回正北朝上：' + JSON.stringify(cst2));
      }
      await p.evaluate(() => window.CUSTOM.resetNorth(document.getElementById('customRaceMap')));
      await p.waitForTimeout(80);
      const cst3 = await p.evaluate(() => window.CUSTOM.getNavState(document.getElementById('customRaceMap')));
      if (cst3.viewMode !== 'heading') nvErrs.push('正北下再按 resetNorth() 應切回跑向朝上：' + JSON.stringify(cst3));
      // 切換到官方靜態圖與切回即時導航圖
      await p.click('#bMapStatic');
      await p.waitForTimeout(100);
      if (!(await p.isVisible('#mapimg')) || (await p.isVisible('#customRaceMap'))) {
        nvErrs.push('點擊官方路線圖後應顯示 #mapimg 並隱藏 #customRaceMap');
      }
      await p.click('#bMapLive');
      await p.waitForTimeout(100);
      if (!(await p.isVisible('#customRaceMap'))) nvErrs.push('切回即時導航圖失敗');

      // 官方賽道頁手動模式顯示統一導航橫幅 #navBanner（不再使用舊版 #raceTurnBar）
      await p.click('#tRace');
      await p.click('#bManual');
      await p.waitForTimeout(100);
      if (!(await p.isVisible('#navBanner'))) nvErrs.push('官方賽事手動／跑步時應顯示統一導航橫幅 #navBanner');

      // 5b. 自訂東海 4.2K：兩階段轉彎語音提醒（50m 預告 + 10m 轉彎）＋ 一鍵靜音 #bNavTts 同步 #bTts ＋ #bTurnv 開關
      const p2 = await ctx.newPage();
      p2.on('pageerror', e => errs.push(String(e)));
      p2.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate|ERR_FAILED/.test(m.text())) errs.push(m.text()); });
      await p2.goto(page0 + '#race=custom_tunghai_4k');
      await p2.waitForTimeout(200);
      await p2.click('#bPrepGo');
      await p2.waitForTimeout(120);
      const pts = await p2.evaluate(() => ({ lat: window.R.route.lat, lon: window.R.route.lon }));
      const interpPt = (sM) => {
        const total = 4200, step = total / (pts.lat.length - 1);
        const f = Math.max(0, Math.min(total, sM)) / step, i = Math.min(pts.lat.length - 2, Math.floor(f)), t = f - i;
        return [pts.lat[i] + (pts.lat[i + 1] - pts.lat[i]) * t, pts.lon[i] + (pts.lon[i + 1] - pts.lon[i]) * t];
      };
      // 依序以正常配速推送 0m → 120m → 250m（距 299m 左轉約 49m，觸發 50m 預告）→ 289m（距 299m 左轉約 10m，觸發 10m 提醒）
      for (const [sM, dtMs] of [[0, 2000], [120, 40000], [250, 43000], [289, 13000]]) {
        const [la, lo] = interpPt(sM);
        await p2.evaluate(([a, b, dt]) => { window.__advTime(dt); window.__pushGps21(a, b, 6); }, [la, lo, dtMs]);
        await p2.waitForTimeout(50);
      }
      const said21 = await p2.evaluate(() => window.__v21Said.slice());
      if (!said21.some(t => /前方50公尺.*左轉/.test(t))) {
        nvErrs.push('轉彎前 50m 未觸發左轉預告：' + JSON.stringify(said21));
      }
      if (!said21.some(t => /前方10公尺.*左轉|立即.*左轉/.test(t))) {
        nvErrs.push('轉彎前 10m 未觸發左轉提醒：' + JSON.stringify(said21));
      }
      // 一鍵靜音按鈕 #bNavTts ↔ #bTts 同步，且 #bTurnv 預設為開並可切換
      if ((await p2.textContent('#bNavTts')) !== '🔊') nvErrs.push('初始 #bNavTts 應為 🔊');
      await p2.click('#bNavTts');
      await p2.waitForTimeout(60);
      if ((await p2.textContent('#bNavTts')) !== '🔇') nvErrs.push('點擊靜音後 #bNavTts 應為 🔇');
      await p2.click('#bMore');
      await p2.waitForTimeout(80);
      if ((await p2.textContent('#bTts')) !== '關') nvErrs.push('#bNavTts 靜音後 #bTts 未同步為關');
      if ((await p2.textContent('#bTurnv')) !== '開') nvErrs.push('#bTurnv 預設應為開');
      await p2.click('#bTurnv');
      if ((await p2.textContent('#bTurnv')) !== '關') nvErrs.push('點擊 #bTurnv 未切為關');

      nvErrs.push(...errs);
      await ctx.close();
    }

    if (nvErrs.length) { fails++; console.log('❌ v0.20–0.21 統一導航地圖、羅盤旋轉與 50m/10m 轉彎語音：\n   - ' + nvErrs.join('\n   - ')); }
    else console.log('✅ v0.20–0.21 統一導航地圖、羅盤旋轉、50m/10m 轉彎語音、官方圖層切換與第一性原理介面全過');
  }

  // v0.23：東海故事盃 8 站點雙向標註、賽事卡片展開實地練習 (prac_<rid>)、地圖零重疊與資料隔離
  {
    const v23Errs = [];
    // 1. 首頁賽事卡片展開「練習・詳情 ▾」＋「賽道實地練習」區塊（300px & 390px）＋ 點練習按鈕進入 prac_<rid>
    for (const w of [300, 390]) {
      const { p, ctx, errs } = await open('home&selftest', w);
      await p.waitForTimeout(200);
      await p.click('[data-more="tunghai"]');
      await p.click('[data-more="kyoto"]');
      await p.waitForTimeout(120);
      const thTxt = await p.textContent('[data-gid="tunghai"] .rmore-body');
      const kyTxt = await p.textContent('[data-gid="kyoto"] .rmore-body');
      if (!(await p.isVisible('[data-gid="tunghai"] .rprac-box')) || !(await p.isVisible('[data-gid="kyoto"] .rprac-box'))) {
        v23Errs.push(`home(${w}px) 展開後應顯示 .rprac-box`);
      }
      for (const lbl of ['21K 半馬', '8.4K 挑戰', '4.2K 造型']) {
        if (!thTxt.includes(lbl)) v23Errs.push(`home(${w}px) 東海練習區缺少 ${lbl}`);
      }
      if (!kyTxt.includes('42.2K 全馬')) v23Errs.push(`home(${w}px) 京都練習區缺少 42.2K 全馬`);
      (await overflow(p)).forEach(x => v23Errs.push(`home-expanded(${w}px): ${x}`));
      if (w === 390) {
        await p.screenshot({ path: path.join(out, 'home-expanded.png'), fullPage: true });
        await Promise.all([p.waitForNavigation(), p.click('[data-prac="tunghai-4k-2027"]')]);
        await p.waitForTimeout(200);
        if (!p.url().includes('#race=prac_tunghai-4k-2027')) {
          v23Errs.push('點擊東海 4.2K 練習鈕應導向 #race=prac_tunghai-4k-2027，實為 ' + p.url());
        }
        const pn = await p.textContent('#prepName');
        if (!pn.includes('賽道練習')) v23Errs.push('進入練習準備頁後 #prepName 應含 賽道練習，實為 ' + pn);
      }
      v23Errs.push(...errs);
      await ctx.close();
    }

    // 2. 東海故事盃站點導覽資料與 CUSTOM.getNextStation(R, sM) 純計算驗證
    {
      const { p, ctx, errs } = await open('home&selftest', 390);
      await p.waitForTimeout(150);
      const calcErrs = await p.evaluate(() => {
        const out = [];
        const byId = Object.fromEntries((window.RACES || []).map(r => [r.id, r]));
        for (const [id, aidN] of [['tunghai-4k-2027', 2], ['tunghai-8k-2027', 4], ['tunghai-21k-2027', 10]]) {
          const r = byId[id];
          if (!r || !Array.isArray(r.pois) || r.pois.length !== 8) out.push(`${id} 應有 8 筆 pois`);
          if (!r || !r.aid || !Array.isArray(r.aid.stations) || r.aid.stations.length !== aidN || !r.aid.stations.every(a => a.est === true)) {
            out.push(`${id} 應有 ${aidN} 站 est:true 水站`);
          }
        }
        const r4 = byId['tunghai-4k-2027'], r21 = byId['tunghai-21k-2027'];
        const s4_100 = window.CUSTOM.getNextStation(r4, 100);
        if (!s4_100.nextPoi || s4_100.nextPoi.short !== '乳品小棧' || Math.abs(s4_100.nextPoi.distM - 210) > 2) {
          out.push('4K@100m nextPoi 錯誤: ' + JSON.stringify(s4_100.nextPoi));
        }
        if (!s4_100.nextAid || !s4_100.nextAid.name.includes('路思義教堂補給站') || Math.abs(s4_100.nextAid.distM - 1850) > 2) {
          out.push('4K@100m nextAid 錯誤: ' + JSON.stringify(s4_100.nextAid));
        }
        const s4_2950 = window.CUSTOM.getNextStation(r4, 2950);
        if (!s4_2950.nextAid || !s4_2950.nextAid.name.includes('大會交會補給站') || Math.abs(s4_2950.nextAid.distM - 160) > 2) {
          out.push('4K@2950m nextAid 錯誤: ' + JSON.stringify(s4_2950.nextAid));
        }
        const s21_5800 = window.CUSTOM.getNextStation(r21, 5800);
        if (!s21_5800.nextPoi || !s21_5800.nextPoi.name.includes('求真路西翼最高點') || Math.abs(s21_5800.nextPoi.distM - 120) > 2) {
          out.push('21K@5800m nextPoi 錯誤: ' + JSON.stringify(s21_5800.nextPoi));
        }
        if (!s21_5800.nextAid || !s21_5800.nextAid.name.includes('路思義教堂補給站（第2圈）') || Math.abs(s21_5800.nextAid.distM - 350) > 2) {
          out.push('21K@5800m nextAid 錯誤: ' + JSON.stringify(s21_5800.nextAid));
        }
        return out;
      });
      v23Errs.push(...errs, ...calcErrs);
      await ctx.close();
    }

    // 3. 站點導覽卡、跑步中下一站 HUD、練習/正式模式雙向切換與亮暗 300px/390px 檢查 + 地圖標籤零重疊檢查
    const checkMapLabelNoOverlap = async (p, cvId, label) => {
      const ov = await p.evaluate(id => {
        const dbg = window.CUSTOM.getLastMapDebug(document.getElementById(id));
        const boxes = dbg.pills || [];
        const pins = dbg.pins || [];
        const bad = [];
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i], b = boxes[j];
            if (!(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0)) {
              bad.push(`膠囊「${a.text}」與「${b.text}」重疊`);
            }
          }
          for (let k = 0; k < pins.length; k++) {
            const a = boxes[i], pin = pins[k];
            if (!(a.x1 <= pin.x0 || pin.x1 <= a.x0 || a.y1 <= pin.y0 || pin.y1 <= a.y0)) {
              bad.push(`膠囊「${a.text}」與圖釘「${pin.label}」重疊`);
            }
          }
        }
        return { count: boxes.length, pinCount: pins.length, bad };
      }, cvId);
      if (ov.bad.length) v23Errs.push(`${label} 地圖碰撞: ${ov.bad.join('；')}`);
    };

    for (const rid of ['tunghai-4k-2027', 'prac_tunghai-4k-2027']) {
      for (const w of [300, 390]) {
        for (const th of ['dark', 'light']) {
          const { p, ctx, errs } = await open(`race=${rid}&selftest`, w);
          await p.waitForFunction(() => window.__selftest, null, { timeout: 60000 });
          await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), th);
          await p.click('#tPrep');
          await p.waitForTimeout(100);
          if (!(await p.isVisible('#prepStationsCard'))) v23Errs.push(`${rid}(${w}/${th}) #prepStationsCard 未顯示`);
          const prepDefaultOpen = await p.evaluate(() => document.getElementById('prepStationsCard').open);
          if (prepDefaultOpen) v23Errs.push(`${rid}(${w}/${th}) #prepStationsCard 預設應收合`);
          (await overflow(p)).forEach(x => v23Errs.push(`${rid}(${w}/${th}/prep-folded): ${x}`));

          await p.click('#prepStationsCard > summary');
          await p.waitForTimeout(70);
          const noteDefaultOpen = await p.evaluate(() => !!document.querySelector('#prepStationsCard details[data-aid-note]')?.open);
          if (noteDefaultOpen) v23Errs.push(`${rid}(${w}/${th}) #prepStationsCard 內補給備註預設應收合`);
          const prepTxt = await p.textContent('#prepStationsCard');
          if (!prepTxt.includes('乳品小棧') || !prepTxt.includes('路思義教堂補給站') || !prepTxt.includes('管理學院') || /NaN|undefined/.test(prepTxt)) {
            v23Errs.push(`${rid}(${w}/${th}) #prepStationsCard 展開態內容異常`);
          }
          await p.click('#prepStationsCard details[data-aid-note] > summary');
          await p.waitForTimeout(50);
          (await overflow(p)).forEach(x => v23Errs.push(`${rid}(${w}/${th}/prep-expanded): ${x}`));
          if (rid === 'tunghai-4k-2027' && w === 390 && th === 'dark') {
            await p.screenshot({ path: path.join(out, 'tunghai-prep-stations.png'), fullPage: true });
          }

          await p.click('#tPlan');
          await p.waitForTimeout(100);
          if (!(await p.isVisible('#planStationsCard'))) v23Errs.push(`${rid}(${w}/${th}) #planStationsCard 未顯示`);
          if (await p.evaluate(() => document.getElementById('planStationsCard').open)) {
            v23Errs.push(`${rid}(${w}/${th}) #planStationsCard 預設應收合`);
          }
          if (!(await p.isVisible('#aidTbl'))) v23Errs.push(`${rid}(${w}/${th}) #aidTbl 應顯示`);
          (await overflow(p)).forEach(x => v23Errs.push(`${rid}(${w}/${th}/plan): ${x}`));

          await p.click('#tRace');
          await p.click('#bManual');
          await p.evaluate(() => {
            const s = document.getElementById('slider');
            s.value = '100';
            s.dispatchEvent(new Event('input', { bubbles: true }));
          });
          await p.waitForTimeout(120);
          const hudId = '#navNextPoi';
          if (!(await p.isVisible(hudId))) v23Errs.push(`${rid}(${w}/${th}) ${hudId} 未顯示`);
          const hudTxt = await p.textContent(hudId);
          if (!hudTxt.includes('乳品小棧')) v23Errs.push(`${rid}(${w}/${th}) ${hudId}@100m 應顯示乳品小棧，實為 ${hudTxt}`);
          (await overflow(p)).forEach(x => v23Errs.push(`${rid}(${w}/${th}/race): ${x}`));
          if (rid === 'prac_tunghai-4k-2027' && w === 390 && th === 'dark') {
            await checkMapLabelNoOverlap(p, 'navMapCanvas', `${rid}(${w}/${th}/pgRace)`);
            await p.screenshot({ path: path.join(out, 'prac-tunghai-nav.png'), fullPage: true });
          }

          await p.click('#tMap');
          await p.waitForTimeout(120);
          (await overflow(p)).forEach(x => v23Errs.push(`${rid}(${w}/${th}/map): ${x}`));
          if (w === 390 && th === 'dark') {
            await checkMapLabelNoOverlap(p, 'customRaceMap', `${rid}(${w}/${th}/pgMap)`);
            for (const testM of [0, 1850, 3050]) {
              await p.evaluate(m => {
                const s = document.getElementById('slider');
                s.value = String(m);
                s.dispatchEvent(new Event('input', { bubbles: true }));
              }, testM);
              await p.waitForTimeout(60);
              await p.evaluate(() => window.CUSTOM.setNavViewMode('heading'));
              await p.waitForTimeout(60);
              await checkMapLabelNoOverlap(p, 'customRaceMap', `${rid}(${w}/${th}/pgMap-heading@${testM}m)`);
              await p.evaluate(() => window.CUSTOM.setNavViewMode('overview'));
              await p.waitForTimeout(60);
              await checkMapLabelNoOverlap(p, 'customRaceMap', `${rid}(${w}/${th}/pgMap-overview@${testM}m)`);
              const ovLabels = await p.evaluate(() => window.CUSTOM.getLastMapLabels('customRaceMap').map(b => b.text));
              if (ovLabels.length < 5) {
                v23Errs.push(`${rid}(${w}/${th}/pgMap-overview@${testM}m) 主要站點膠囊不足 5 枚（實為 ${ovLabels.length}: ${ovLabels.join('、')}）`);
              }
              for (const req of ['教堂水站', '188m', '乳品小棧', '管院']) {
                if (!ovLabels.some(t => t.includes(req))) {
                  v23Errs.push(`${rid}(${w}/${th}/pgMap-overview@${testM}m) 缺少主要站點「${req}」（實有: ${ovLabels.join('、')}）`);
                }
              }
              if (ovLabels.some(t => t.includes('篤信路轉東海南路'))) {
                v23Errs.push(`${rid}(${w}/${th}/pgMap-overview@${testM}m) 不應出現轉彎地標「篤信路轉東海南路」`);
              }
            }
          }
          v23Errs.push(...errs);
          await ctx.close();
        }
      }
    }

    // 3b. 準備頁雙向切換 (#bPrepSwitchMode) 與練習距離下拉 (#regCat)
    {
      const { p, ctx, errs } = await open('race=tunghai-4k-2027', 390);
      await p.waitForTimeout(200);
      await Promise.all([p.waitForNavigation(), p.click('#bPrepSwitchMode')]);
      await p.waitForTimeout(200);
      if (!p.url().includes('#race=prac_tunghai-4k-2027')) v23Errs.push('官方準備頁切換練習模式失敗: ' + p.url());
      await Promise.all([p.waitForNavigation(), p.selectOption('#regCat', 'tunghai-21k-2027')]);
      await p.waitForTimeout(200);
      if (!p.url().includes('#race=prac_tunghai-21k-2027')) v23Errs.push('練習準備頁切換距離失敗: ' + p.url());
      await Promise.all([p.waitForNavigation(), p.click('#bPrepSwitchMode')]);
      await p.waitForTimeout(200);
      if (!p.url().includes('#race=tunghai-21k-2027')) v23Errs.push('練習準備頁切回官方準備頁失敗: ' + p.url());
      v23Errs.push(...errs);
      await ctx.close();
    }

    // 4. 實地練習模式全流程示範 (prac_tunghai-4k-2027 / prac_tunghai-21k-2027 / prac_kyoto-2027) ＋ JVM JSON 輸出
    for (const pid of ['prac_tunghai-4k-2027', 'prac_tunghai-21k-2027', 'prac_kyoto-2027']) {
      {
        const { p, ctx } = await open(`race=${pid}&selftest`, 300);
        await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
        for (const t of ['tRace', 'tPrep', 'tPlan', 'tMap']) {
          await p.click('#' + t);
          await p.waitForTimeout(100);
          (await overflow(p)).forEach(x => v23Errs.push(`${pid}(300px/${t}): ${x}`));
        }
        await ctx.close();
      }
      const { p, ctx, errs } = await open(`race=${pid}&selftest`, 390);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      const res = await p.evaluate(() => window.__selftest);
      v23Errs.push(...errs, ...res.errs);
      if (!res.course || !res.course.custom || res.course.offWarnM !== 50 || res.course.cut.length !== 0 || !res.course.aid.length) {
        v23Errs.push(`${pid} course payload 欄位不符`);
      }
      if (pid === 'prac_tunghai-4k-2027' || pid === 'prac_kyoto-2027') {
        fs.writeFileSync(path.join(out, `course-${pid}.json`), JSON.stringify(res.course));
      }
      await ctx.close();
    }

    // 5. 練習模式儲存隔離驗證：prac_tunghai-4k-2027 GPS 跑完終點不得污染 rn_tunghai-4k-2027.* 或 rn_pbs
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route('https://**/*', route => route.abort());
      await ctx.addInitScript(() => {
        let fakeNow = 1700000000000;
        Date.now = () => fakeNow;
        window.__advTime = ms => { fakeNow += ms; };
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        Object.defineProperty(window, 'speechSynthesis', {
          value: { getVoices: () => [], speak: () => {}, onvoiceschanged: null },
          configurable: true
        });
        let geoCb = null;
        Object.defineProperty(navigator, 'geolocation', {
          value: { watchPosition: cb => { geoCb = cb; return 1; }, clearWatch: () => { geoCb = null; }, getCurrentPosition: () => {} },
          configurable: true
        });
        window.__pushGpsIso = (lat, lon) => {
          if (geoCb) geoCb({ coords: { latitude: lat, longitude: lon, accuracy: 6, heading: null, speed: 3.5 } });
        };
      });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate|ERR_FAILED/.test(m.text())) errs.push(m.text()); });
      await p.goto(page0 + '#race=prac_tunghai-4k-2027');
      await p.waitForTimeout(200);
      await p.click('#bPrepGo');
      await p.waitForTimeout(100);
      const pts = await p.evaluate(() => ({ lat: window.R.route.lat, lon: window.R.route.lon }));
      for (let i = 0; i < pts.lat.length; i += 4) {
        await p.evaluate(([la, lo]) => { window.__advTime(25000); window.__pushGpsIso(la, lo); }, [pts.lat[i], pts.lon[i]]);
        await p.waitForTimeout(10);
      }
      await p.evaluate(([la, lo]) => { window.__advTime(25000); window.__pushGpsIso(la, lo); }, [pts.lat[pts.lat.length - 1], pts.lon[pts.lon.length - 1]]);
      await p.waitForTimeout(150);
      const iso = await p.evaluate(() => {
        const keys = Object.keys(localStorage);
        return {
          pracFin: localStorage.getItem('rn_prac_tunghai-4k-2027.finished'),
          officialKeys: keys.filter(k => k.startsWith('rn_tunghai-4k-2027.')),
          pbs: localStorage.getItem('rn_pbs')
        };
      });
      if (!iso.pracFin || iso.officialKeys.length > 0 || iso.pbs) {
        v23Errs.push('練習模式完賽後應隔離儲存，實為: ' + JSON.stringify(iso));
      }
      v23Errs.push(...errs);
      await ctx.close();
    }

    if (v23Errs.length) { fails++; console.log('❌ v0.23 東海站點標註與正式賽事展開實地練習：\n   - ' + v23Errs.join('\n   - ')); }
    else console.log('✅ v0.23 東海站點標註、賽事卡片展開實地練習、地圖碰撞避讓與儲存隔離全過');
  }

  // v0.24：統一極簡排版、節拍器預設開啟、微彎排除＋50m/10m 轉彎語音、箭頭朝前角度、東海 1.95K 中途切入繞滿一圈
  {
    const v24Errs = [];

    // 1. 統一極簡排版順序（指標卡在上方 → 地圖在中下方 → 詳細抽屜預設收合，展開後 300px/390px 亮暗零溢位）
    for (const rid of ['kyoto-2027', 'tunghai-4k-2027']) {
      for (const w of [300, 390]) {
        for (const th of ['dark', 'light']) {
          const { p, ctx, errs } = await open(`race=${rid}&selftest`, w);
          await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
          await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), th);
          await p.click('#tRace');
          await p.click('#bManual');
          await p.waitForTimeout(100);
          const layout = await p.evaluate(() => {
            const dc = document.getElementById('navDataCard').getBoundingClientRect();
            const mw = document.getElementById('navMapWrap').getBoundingClientRect();
            const dr = document.getElementById('raceDetailsDrawer');
            return { dcBottom: dc.bottom, mwTop: mw.top, drOpen: dr.open, rmTxt: document.getElementById('rmBarBpm').textContent };
          });
          if (layout.dcBottom > layout.mwTop + 4) {
            v24Errs.push(`${rid}(${w}/${th}) 核心指標卡應在地圖上方 (dcBottom=${layout.dcBottom}, mwTop=${layout.mwTop})`);
          }
          if (layout.drOpen) v24Errs.push(`${rid}(${w}/${th}) #raceDetailsDrawer 預設應收合`);
          if (layout.rmTxt !== '180 BPM') v24Errs.push(`${rid}(${w}/${th}) #rmBarBpm 預設應為 180 BPM，實為 ${layout.rmTxt}`);
          (await overflow(p)).forEach(x => v24Errs.push(`${rid}(${w}/${th}/v24-closed): ${x}`));

          await p.click('#raceDetailsDrawer > summary');
          await p.waitForTimeout(120);
          const openOk = await p.evaluate(() => document.getElementById('raceDetailsDrawer').open);
          if (!openOk) v24Errs.push(`${rid}(${w}/${th}) 點擊 summary 後應展開抽屜`);
          (await overflow(p)).forEach(x => v24Errs.push(`${rid}(${w}/${th}/v24-open): ${x}`));
          v24Errs.push(...errs);
          await ctx.close();
        }
      }
    }

    // 2. 節拍器預設開啟（#raceBpm = 180、GPS 啟動後 #bRmToggle = 關閉）與關閉偏好持久化
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route('https://**/*', route => route.abort());
      await ctx.addInitScript(() => {
        Object.defineProperty(navigator, 'geolocation', {
          value: { watchPosition: () => 1, clearWatch: () => {}, getCurrentPosition: () => {} },
          configurable: true
        });
      });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate|ERR_FAILED|AudioContext/.test(m.text())) errs.push(m.text()); });
      await p.goto(page0 + '#race=tunghai-4k-2027');
      await p.waitForTimeout(180);
      if ((await p.inputValue('#raceBpm')) !== '180') v24Errs.push('預設 #raceBpm 應為 180，實為 ' + (await p.inputValue('#raceBpm')));
      await p.click('#bPrepGo');
      await p.waitForTimeout(120);
      if ((await p.textContent('#bRmToggle')) !== '關閉') v24Errs.push('開始 GPS 後節拍器應自動啟動（按鈕顯示關閉），實為 ' + (await p.textContent('#bRmToggle')));
      await p.click('#bRmToggle');
      await p.waitForTimeout(80);
      if ((await p.textContent('#bRmToggle')) !== '開啟') v24Errs.push('點擊 #bRmToggle 後應停拍（顯示開啟）');
      await p.reload();
      await p.waitForTimeout(180);
      if ((await p.inputValue('#raceBpm')) !== '0') v24Errs.push('手動關閉節拍器後重載 #raceBpm 應保留 0，實為 ' + (await p.inputValue('#raceBpm')));
      v24Errs.push(...errs);
      await ctx.close();
    }

    // 3. 微彎排除（東海 600m -33.3° 不誤報轉彎、副標顯示微右彎）與 Google Maps 箭頭角度驗證
    {
      const { p, ctx, errs } = await open('race=tunghai-4k-2027&selftest', 390);
      await p.waitForFunction(() => window.__selftest, null, { timeout: 120000 });
      await p.click('#tRace');
      await p.click('#bManual');
      await p.waitForTimeout(120);
      const gcRes = await p.evaluate(() => {
        const R = window.R, RT = R.route, N = RT.lat.length, TOTAL = R.distance_m;
        const lat0 = Math.round((Math.min(...RT.lat) + Math.max(...RT.lat)) / 2 * 1e4) / 1e4;
        const lon0 = Math.round((Math.min(...RT.lon) + Math.max(...RT.lon)) / 2 * 1e4) / 1e4;
        const cx = Math.cos(lat0 * Math.PI / 180);
        const PX = RT.lon.map(l => (l - lon0) * cx * 111320);
        const PY = RT.lat.map(l => (l - lat0) * 110574);
        const t550 = window.CUSTOM.nextTurn(PX, PY, TOTAL, 550);
        window.CUSTOM.setNavViewMode('heading');
        window.onCompass(135);
        return { t550 };
      });
      await p.waitForTimeout(80);
      const angHead = await p.evaluate(() => window.CUSTOM.getLastArrowAngle(document.getElementById('navMapCanvas')));
      await p.evaluate(() => { window.CUSTOM.setNavViewMode('north'); window.onCompass(135); });
      await p.waitForTimeout(80);
      const angNorth = await p.evaluate(() => window.CUSTOM.getLastArrowAngle(document.getElementById('navMapCanvas')));
      if (!gcRes.t550 || gcRes.t550.turnS < 800 || !gcRes.t550.gentleCurve || gcRes.t550.gentleCurve.dir !== '微右彎') {
        v24Errs.push('東海 550m 應略過 600m 微右彎並標註 gentleCurve.dir=微右彎，實為: ' + JSON.stringify(gcRes.t550));
      }
      if (angHead == null || Math.abs(angHead - (-Math.PI / 2)) > 0.08) {
        v24Errs.push(`heading 模式箭頭應朝正上方 (-1.571)，實為 ${angHead}`);
      }
      if (angNorth == null || Math.abs(angNorth - (Math.PI / 4)) > 0.12) {
        v24Errs.push(`north 模式羅盤 135° 箭頭應朝東南 (+0.785)，實為 ${angNorth}`);
      }
      v24Errs.push(...errs);
      await ctx.close();
    }

    // 4. 環形練習中途切入（東海 4.2K 自 1.95K 路思義教堂起跑）無縫跨接縫 4.2K→0K→1.95K 繞滿一圈才完賽
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route('https://**/*', route => route.abort());
      await ctx.addInitScript(() => {
        let fakeNow = 1700000000000;
        Date.now = () => fakeNow;
        window.__advTime = ms => { fakeNow += ms; };
        window.__v24Said = [];
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        Object.defineProperty(window, 'speechSynthesis', {
          value: { getVoices: () => [], speak: u => { window.__v24Said.push(u && u.text ? u.text : String(u)); }, onvoiceschanged: null },
          configurable: true
        });
        let geoCb = null;
        Object.defineProperty(navigator, 'geolocation', {
          value: { watchPosition: cb => { geoCb = cb; return 1; }, clearWatch: () => { geoCb = null; }, getCurrentPosition: () => {} },
          configurable: true
        });
        window.__pushGps24 = (lat, lon) => {
          if (geoCb) geoCb({ coords: { latitude: lat, longitude: lon, accuracy: 6, heading: null, speed: 3.0 } });
        };
      });
      const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', e => errs.push(String(e)));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|navigator\.vibrate|ERR_FAILED|AudioContext/.test(m.text())) errs.push(m.text()); });
      await p.goto(page0 + '#race=prac_tunghai-4k-2027');
      await p.waitForTimeout(200);
      await p.click('#bPrepGo');
      await p.waitForTimeout(120);
      const rt = await p.evaluate(() => ({ lat: window.R.route.lat, lon: window.R.route.lon, total: window.R.distance_m }));
      const ptAt = sM => {
        const step = rt.total / (rt.lat.length - 1);
        const f = Math.max(0, Math.min(rt.total, sM)) / step, i = Math.min(rt.lat.length - 2, Math.floor(f)), t = f - i;
        return [rt.lat[i] + (rt.lat[i + 1] - rt.lat[i]) * t, rt.lon[i] + (rt.lon[i + 1] - rt.lon[i]) * t];
      };
      const pushSeq = async (sFrom, sTo, stepM, dtMs) => {
        for (let s = sFrom; s <= sTo; s += stepM) {
          const [la, lo] = ptAt(Math.min(rt.total, s));
          await p.evaluate(([a, b, dt]) => { window.__advTime(dt); window.__pushGps24(a, b); }, [la, lo, dtMs]);
          await p.waitForTimeout(12);
        }
      };
      // 從 1950m（路思義教堂）跑到 4200m（舊終點），不可提前完賽
      await pushSeq(1950, 4200, 40, 13000);
      await p.waitForTimeout(80);
      const atSeam = await p.evaluate(() => ({
        finVis: !document.getElementById('pgFinish').hidden,
        km: parseFloat(document.getElementById('navKm').textContent),
        remTxt: document.getElementById('navRem').textContent
      }));
      if (atSeam.finVis) v24Errs.push('自 1.95K 切入跑到 4.2K 接縫處不應提前完賽');
      if (Math.abs(atSeam.km - 2.25) > 0.25) v24Errs.push(`接縫處 #navKm 應約 2.25K，實為 ${atSeam.km}`);
      if (!atSeam.remTxt.includes('繞圈')) v24Errs.push(`#navRem 應標註繞圈，實為 ${atSeam.remTxt}`);

      // 續跑 40m → 310m（乳品小棧）→ 驗證跨過接縫且 runS ≈ 2.56K，且抽屜內計畫時刻正確往後推進（非起跑時刻）
      await pushSeq(40, 310, 40, 13000);
      await p.waitForTimeout(80);
      const wrapCheck = await p.evaluate(() => {
        const km = parseFloat(document.getElementById('navKm').textContent);
        const startClock = document.getElementById('tLine').textContent.match(/\d{1,2}:\d{2}/)?.[0] || '';
        const planTxt = document.getElementById('plan').textContent;
        const tPlanB = document.getElementById('tPlanB').textContent;
        const etaPlan = document.getElementById('etaPlan').textContent;
        return { km, startClock, planTxt, tPlanB, etaPlan };
      });
      if (Math.abs(wrapCheck.km - 2.56) > 0.25) v24Errs.push(`跨接縫至 0.31K 後 #navKm 應約 2.56K，實為 ${wrapCheck.km}`);
      if (wrapCheck.startClock && (wrapCheck.planTxt.includes(`（${wrapCheck.startClock}）`) || wrapCheck.tPlanB === wrapCheck.startClock || wrapCheck.etaPlan === wrapCheck.startClock)) {
        v24Errs.push('跨接縫後抽屜內計畫時刻不應退回起跑時刻：' + JSON.stringify(wrapCheck));
      }

      // 跑到 1950m 回到切入點 → 應自動完賽
      await pushSeq(350, 1990, 40, 13000);
      await p.waitForTimeout(120);
      const finDone = await p.evaluate(() => ({
        finVis: !document.getElementById('pgFinish').hidden,
        finSub: document.getElementById('finSub').textContent,
        said: window.__v24Said.slice()
      }));
      if (!finDone.finVis) v24Errs.push('繞滿一圈回到 1.95K 切入點後應自動完賽');
      if (!finDone.finSub.includes('繞滿一圈')) v24Errs.push('完賽副標應標明繞滿一圈，實為 ' + finDone.finSub);
      for (const k of [1, 2, 3, 4]) {
        if (!finDone.said.some(t => t.startsWith(k + '公里，'))) {
          v24Errs.push(`環形繞圈缺少 ${k}公里 語音報距: ${JSON.stringify(finDone.said.filter(t => /公里/.test(t)))}`);
        }
      }
      v24Errs.push(...errs);
      await ctx.close();
    }

    if (v24Errs.length) { fails++; console.log('❌ v0.24 實地測試修復總驗收：\n   - ' + v24Errs.join('\n   - ')); }
    else console.log('✅ v0.24 統一極簡排版、節拍器預設開啟、微彎排除＋50m/10m 轉彎、箭頭朝前角度與東海 1.95K 環形繞圈全過');
  }

  // v0.25 全介面備註預設收合、1 秒倒數不重置展開態、計畫頁去重與關鍵警示直顯驗收
  {
    const v25Errs = [];
    // 1. 首頁與自訂路線編輯器備註預設收合與展開無溢位
    for (const w of [300, 390]) {
      const { p, ctx, errs } = await open('home&selftest', w);
      await p.waitForTimeout(150);
      const homeFold = await p.evaluate(() => {
        const d = document.querySelector('#customList .cempty details.note-fold');
        return d ? { exists: true, open: d.open } : { exists: false };
      });
      if (!homeFold.exists || homeFold.open) v25Errs.push(`home(${w}) .cempty 備註預設應存在且收合`);
      await p.click('#customList .cempty details.note-fold > summary');
      await p.waitForTimeout(50);
      if (!(await p.evaluate(() => document.querySelector('#customList .cempty details.note-fold').open))) {
        v25Errs.push(`home(${w}) .cempty 備註點擊未展開`);
      }
      (await overflow(p)).forEach(x => v25Errs.push(`home-expanded(${w}): ${x}`));
      await p.click('#bAddCustom');
      await p.waitForLoadState('load');
      await p.waitForTimeout(180);
      const edFold = await p.evaluate(() => {
        const d = document.getElementById('cEdHelpFold');
        return d ? { exists: true, open: d.open } : { exists: false };
      });
      if (!edFold.exists || edFold.open) v25Errs.push(`custom-editor(${w}) #cEdHelpFold 預設應存在且收合`);
      await p.click('#cEdHelpFold > summary');
      await p.waitForTimeout(50);
      const edHelpTxt = await p.textContent('#cEdHelpFold');
      if (!edHelpTxt.includes('右下指北針')) v25Errs.push(`custom-editor(${w}) #cEdHelpFold 應指向右下指北針`);
      (await overflow(p)).forEach(x => v25Errs.push(`custom-editor-expanded(${w}): ${x}`));
      v25Errs.push(...errs);
      await ctx.close();
    }

    // 2. 正式賽與實地練習全分頁備註預設收合、點擊展開不溢位、1 秒倒數不重置、計畫頁無 pois 去重、關鍵紅框警示直顯
    for (const rid of ['tunghai-4k-2027', 'prac_tunghai-4k-2027', 'kyoto-2027']) {
      for (const w of [300, 390]) {
        for (const th of ['dark', 'light']) {
          const { p, ctx, errs } = await open(`race=${rid}&selftest`, w);
          await p.waitForFunction(() => window.__selftest, null, { timeout: 60000 });
          await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), th);

          // 完賽頁（selfTest 跑完正好停在 #pgFinish，直接檢查 #finHowCard）
          if (await p.evaluate(() => document.getElementById('pgFinish').hidden)) {
            v25Errs.push(`${rid}(${w}/${th}) selfTest 完成後應停在 #pgFinish`);
          }
          if (await p.evaluate(() => document.getElementById('finHowCard').open)) {
            v25Errs.push(`${rid}(${w}/${th}) #finHowCard 預設應收合`);
          }
          await p.click('#finHowCard > summary');
          await p.waitForTimeout(40);
          (await overflow(p)).forEach(x => v25Errs.push(`${rid}(${w}/${th}/finish-open): ${x}`));

          // 準備頁
          await p.click('#tPrep');
          await p.waitForTimeout(80);
          const prepCheck = await p.evaluate(() => {
            const h = document.querySelector('#prepParamsCard > b');
            const hLines = h ? Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)) : 99;
            const ids = ['prepParamNotes', 'cycSetupCard', 'prepStrategyFold', 'prepStationsCard', 'schedCard'];
            const states = {};
            for (const id of ids) {
              const el = document.getElementById(id);
              states[id] = el && !el.hidden ? { vis: true, open: !!el.open } : { vis: false, open: false };
            }
            const aidFold = document.querySelector('#prepStationsCard details[data-aid-note]');
            states.prepAidNote = aidFold ? { vis: true, open: !!aidFold.open } : { vis: false, open: false };
            return { hLines, states };
          });
          if (prepCheck.hLines > 1) v25Errs.push(`${rid}(${w}/${th}) 「這一場的參數」標題不應斷成 ${prepCheck.hLines} 行`);
          for (const [k, st] of Object.entries(prepCheck.states)) {
            if (st.vis && st.open) v25Errs.push(`${rid}(${w}/${th}) #pgPrep ${k} 預設應收合`);
          }
          if (!prepCheck.states.prepParamNotes.vis) v25Errs.push(`${rid}(${w}/${th}) #prepParamNotes 應顯示`);
          if (!prepCheck.states.prepStationsCard.vis) v25Errs.push(`${rid}(${w}/${th}) #prepStationsCard 應顯示`);
          if (!prepCheck.states.prepAidNote.vis) v25Errs.push(`${rid}(${w}/${th}) #prepStationsCard 補給備註摺疊列應存在`);

          // 全部點開驗證無溢位，且在 390/dark 驗證經過 >1.1 秒倒數計時後展開狀態不會被覆寫關閉
          await p.click('#prepParamNotes > summary');
          if (prepCheck.states.cycSetupCard.vis) await p.click('#cycSetupCard > summary');
          if (prepCheck.states.prepStrategyFold.vis) await p.click('#prepStrategyFold > summary');
          await p.click('#prepStationsCard > summary');
          await p.click('#prepStationsCard details[data-aid-note] > summary');
          if (prepCheck.states.schedCard.vis) {
            await p.click('#schedCard > summary');
            await p.click('#schedCard details.note-fold > summary');
          }
          await p.waitForTimeout(rid === 'tunghai-4k-2027' && w === 390 && th === 'dark' ? 1250 : 60);
          const stillOpen = await p.evaluate(() => ({
            stOpen: document.getElementById('prepStationsCard').open,
            aidOpen: !!document.querySelector('#prepStationsCard details[data-aid-note]')?.open,
            stratOpen: !document.getElementById('prepStrategyFold') || document.getElementById('prepStrategyFold').open
          }));
          if (!stillOpen.stOpen || !stillOpen.aidOpen || !stillOpen.stratOpen) {
            v25Errs.push(`${rid}(${w}/${th}) #pgPrep 展開備註後被定時器重置：${JSON.stringify(stillOpen)}`);
          }
          (await overflow(p)).forEach(x => v25Errs.push(`${rid}(${w}/${th}/prep-all-open): ${x}`));

          // 計畫頁
          await p.click('#tPlan');
          await p.waitForTimeout(80);
          const planCheck = await p.evaluate(() => {
            const ids = ['planNoteFold', 'cutNoteFold', 'aidNoteFold', 'gelNoteFold', 'planStationsCard', 'phasesCard', 'tipsCard'];
            const out = {};
            for (const id of ids) {
              const el = document.getElementById(id);
              out[id] = el && !el.hidden ? { vis: true, open: !!el.open } : { vis: false, open: false };
            }
            return out;
          });
          for (const [k, st] of Object.entries(planCheck)) {
            if (st.vis && st.open) v25Errs.push(`${rid}(${w}/${th}) #pgPlan ${k} 預設應收合`);
          }
          if (rid === 'kyoto-2027' && planCheck.planStationsCard.vis) {
            v25Errs.push(`kyoto-2027(${w}/${th}) 無額外 pois 時 #planStationsCard 應隱藏避免與 #aidTbl 重複`);
          }
          if (rid !== 'kyoto-2027' && !planCheck.planStationsCard.vis) {
            v25Errs.push(`${rid}(${w}/${th}) 有 pois 時 #planStationsCard 應顯示為收合抽屜`);
          }
          for (const [k, st] of Object.entries(planCheck)) {
            if (st.vis) await p.click(`#${k} > summary`);
          }
          await p.waitForTimeout(50);
          (await overflow(p)).forEach(x => v25Errs.push(`${rid}(${w}/${th}/plan-all-open): ${x}`));

          // 地圖頁 & 更多設定頁
          await p.click('#tMap');
          await p.waitForTimeout(60);
          if (await p.evaluate(() => document.getElementById('mapNoteFold').open)) {
            v25Errs.push(`${rid}(${w}/${th}) #mapNoteFold 預設應收合`);
          }
          await p.click('#mapNoteFold > summary');
          await p.waitForTimeout(40);
          (await overflow(p)).forEach(x => v25Errs.push(`${rid}(${w}/${th}/map-open): ${x}`));

          await p.click('#tRace');
          await p.click('#bMore');
          await p.waitForTimeout(80);
          const fullDrawn = await p.evaluate(() => {
            const cv = document.getElementById('cvFull');
            if (!cv || !cv.width || !cv.height) return false;
            const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
            let nz = 0;
            for (let i = 3; i < d.length; i += 40) if (d[i] > 0) nz++;
            return nz > 20;
          });
          if (!fullDrawn) v25Errs.push(`${rid}(${w}/${th}) #pgMore #cvFull 全程剖面不應空白`);
          if (await p.evaluate(() => document.getElementById('usageTipsFold').open)) {
            v25Errs.push(`${rid}(${w}/${th}) #usageTipsFold 預設應收合`);
          }
          await p.click('#usageTipsFold > summary');
          await p.waitForTimeout(40);
          (await overflow(p)).forEach(x => v25Errs.push(`${rid}(${w}/${th}/more-open): ${x}`));

          // 驗證關鍵紅框警示（PLAN_BAD）在 kyoto-2027 選 5:45（345 分）＋20 分延遲時仍直接顯示不收合
          if (rid === 'kyoto-2027' && w === 390 && th === 'dark') {
            await p.click('#tPrep');
            await p.selectOption('#target', '345');
            await p.selectOption('#delay', '20');
            await p.waitForTimeout(80);
            const badVis = await p.isVisible('#prepWarn .warnbox.bad');
            if (!badVis) v25Errs.push('kyoto-2027 目標超時時 #prepWarn .warnbox.bad 關鍵警示必須直接顯示');
            await p.click('#tPlan');
            await p.waitForTimeout(60);
            if (!(await p.isVisible('#planWarn .warnbox.bad'))) {
              v25Errs.push('kyoto-2027 目標超時時 #planWarn .warnbox.bad 關鍵警示必須直接顯示');
            }
          }

          v25Errs.push(...errs);
          await ctx.close();
        }
      }
    }
    if (v25Errs.length) { fails++; console.log('❌ v0.25 全介面備註預設收合與資訊層級總驗收：\n   - ' + v25Errs.join('\n   - ')); }
    else console.log('✅ v0.25 全介面備註預設收合、點擊展開零溢位、1 秒倒數不重置、計畫頁去重與關鍵警示直顯全過');
  }
  await browser.close();
  if (fails) { console.log(`\n${fails} 項沒過，不發佈。`); process.exit(1); }
  console.log('\n全部賽事包示範跑完，沒有錯誤。');
})().catch(e => { console.error(e); process.exit(1); });
