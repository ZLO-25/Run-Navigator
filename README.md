# Run Navigator（馬拉松賽道定位與備賽導航）

一套引擎、多個獨立賽事包與自訂練習路線。跑步時不用盯著手機：每 1K、進區段、地標、水站、關門餘裕與轉彎前 30 公尺都會語音＋震動提醒；需要瞄一眼時，Google Maps 風格即時導航地圖與大字數據讓你一秒看懂「我在哪、接下來往哪轉、比計畫快還慢、離關門還有多久」。

## 🌐 線上網頁版

- **立即開啟**：https://zlo-25.github.io/Run-Navigator/
- 免安裝即可在瀏覽器規劃賽事配速與關門餘裕、在地圖上手繪自訂練習路線、使用跑步節拍器，或開啟示範模式體驗全程語音導航（支援離線快取與加入主畫面）。

> 開發交接與規格說明請見 [docs/HANDOFF.md](docs/HANDOFF.md)；版本更新紀錄請見 [CHANGELOG.md](CHANGELOG.md)；賽事包格式請見 [docs/M1-PLAN.md](docs/M1-PLAN.md)。

---

## 核心功能

- **賽道定位與語音播報**：依坡度與疲勞模型建立配速計畫，支援**理想／保底雙目標時間區間**與大會關門保護；每 1K、區段、地標、補給水站、能量膠與停下 10 秒自動語音報告。
- **即時轉彎導航地圖**：支援**跑向朝上**（含起跑靜止羅盤朝向與雙指旋轉）、北朝上與全圖切換，提供高對比轉彎頂欄、前方 300 公尺高亮路線箭頭，以及**轉彎前 30 公尺語音與方向震動**。
- **自訂練習路線（地圖手繪＋範本）**：可直接在 OpenStreetMap 街道／校園地圖上手繪練習路線（自動等距重取樣），並內建**東海故事盃 4.2K／8.4K／21K** 一鍵範本；按下開始立即從 `0:00` 計時對位，支援中途切入與偏離路線 `>50m` 警示。
- **備賽課表與跑步節拍器**：內建 14 週四階段備賽週期課表、Riegel 公式 PB 目標建議，以及支援背景鎖屏持續打拍與語音自動降音的跑步節拍器。

---

## 收錄賽事（11 場賽事・25 個獨立路線包）

| 地區 | 賽事 | 收錄組別／路線包 |
|---|---|---|
| 台灣 | **東海大學故事盃馬拉松** | 21K 半馬（5 圈）、8.4K 挑戰（2 圈）、4.2K 造型（1 圈） |
| 台灣 | **日月潭環湖馬拉松** | 42K 全馬、29K 環湖、6K 健走 |
| 台灣 | **陽明山國家公園馬拉松** | 42K 全馬、21K 半馬、5K |
| 日本 | **京都馬拉松** | 42.195K 全馬、雙人接力第 1 棒／第 2 棒、輪椅組 |
| 世界七大馬 | **東京・波士頓・倫敦・雪梨・柏林・芝加哥・紐約** | 各場 42.195K 全馬，以及波士頓／柏林／芝加哥／紐約 5K、雪梨 10K |

---

## 架構總覽

```
          ┌────────────────── 共用引擎（app/src/main/） ──────────────────┐
          │  畫面 index.html + prep.js + custom.js + changelog.js         │
          │    └── setCourse(JSON) ──▶ 背景服務 GpsService / MetroService │
          │       （首頁、準備、導航賽道、計畫、地圖、完賽、節拍器）       │
          └──────────────────────────────▲────────────────────────────────┘
                                         │ 讀取
              ┌──────────────────────────┼──────────────────────────┐
     內建賽事包 races/<id>/                              自訂練習路線 custom_<id>
     race.json＋route.json＋route.gpx＋map.png           OSM 街道圖手繪／內建練習範本
```

## 發版保護（每次推送自動執行，任一項未過即停止發佈）

| 步驟 | 驗證內容 | 指令 |
|---|---|---|
| ① 賽事包與日誌檢查 | 公里數遞增、區段銜接、關門對齊地標、水站與能量膠檢查、`races.js` 與 `changelog.js` 為最新 | `python3 tools/build_races.py --check && python3 tools/build_changelog.py --check` |
| ② 無頭瀏覽器自測 | 25 個賽事包與自訂路線示範跑完全程、轉彎導航、節拍器、備賽課表、300 px 窄螢幕與深淺主題零破版 | `node tools/selftest.js` |
| ③ JVM 對位模擬 | 每個賽事包與自訂路線 × 6 種配速與 GPS 誤差情境，驗證折返與多圈不跳腿、終點準確完賽 | 見 `.github/workflows/build.yml`（`TrackerCheck`） |

## 維護常用指令

```bash
python3 tools/build_route.py app/src/main/assets/races/<id>   # 更新 route.gpx 後重新產生 route.json
python3 tools/build_races.py                                   # 檢查所有賽事包並重新打包 races.js
python3 tools/build_changelog.py                               # 更新 CHANGELOG.md 後重新產生 changelog.js
```

## 專案結構

```
app/src/main/assets/
  index.html         主畫面（首頁清單、賽事四分頁、導航儀表板、節拍器；與網頁版同一份）
  prep.js            備賽週期課表、PB 換算建議與雙目標區間計算
  custom.js          自訂練習路線地圖手繪編輯器、OSM 圖磚快取與即時轉彎導航地圖
  races.js           由 tools/build_races.py 自動打包（勿手改）
  changelog.js       由 tools/build_changelog.py 從 CHANGELOG.md 自動產生（勿手改）
  races/<id>/        各賽事包（race.json、route.json、route.gpx、map.png）
app/src/main/java/zl/runnav/app/
  Route.java         路線幾何、海拔坡度、折返與多圈預期里程對位
  Tracker.java       GPS 座標 → 路線里程與完賽判定（純 Java，可於 JVM 直接模擬測試）
  Course.java        解析畫面傳入的賽事資料與配速計畫
  GpsService.java    前景定位服務：每 1K／區段／地標／水站／轉彎語音、震動、分段與通知列
  MetroService.java  獨立節拍器前景服務：鎖屏背景穩定打拍與語音協調降音
  Strip.java         鎖屏通知列的「你／計畫／關門線」即時對照圖
  MainActivity.java  WebView、感測器羅盤與儲存分格橋接
tools/               賽事包打包、地圖繪製腳本與發版保護自測工具
web/                 網頁版 PWA manifest、Service Worker 離線快取與圖示
```
