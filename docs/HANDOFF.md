# newton-cradle 接手紀錄

## 施工前查核與適用條件

- **查核日期與規範基準**：`2026-12-30`｜依據 `webapp-kit/NEW-APP-PLAYBOOK.md`、`docs/TASTE.md`、`docs/AUDIT.md`、`docs/RULE-DELTA.md`（R227）與 `docs/KNOWLEDGE-LINKS.md`（R223，`declare id: 76`）。
- **核心任務與設備適用矩陣**：[核心任務與設備適用矩陣](../tools/test-profile.json)（`status: confirmed`，`checkedVersion: v002`，`device: general`；主力涵蓋 `390×844` 直向觸控、`844×390` 橫向觸控與 `1280×800` 桌面滑鼠／鍵盤，共 30 項可驗操作單位，0 待實機、0 待判定）。
- **核准設計定案（見 [知識庫](KNOWLEDGE.md)）**：
  - `immersive-object`（`v001` 創作者拍板核准）：全螢幕 `100dvh` 單一攝影棚級實物舞台，主畫面零顆數按鈕、零物理參數滑桿、零數據文字；把玩或閒置時頂列自動淡化隱藏（輕點空白背景、滑鼠移近頂緣或按 `Tab`／`?`／`Esc` 皆可喚回），低頻控制與 `R053` 分享收納於「？」彈窗。
  - `pure-desk-gravity`（`v001` 創作者拍板核准）：保留桌上胡桃木底座安定感，不做手機傾斜改變重力方向。
  - `real-backdrop-framing`（`v002` 創作者拍板核准）：支援於「？」選單匯入或拍照／拖放／貼上實景照片作為環境背景，實現鏡面鋼球與鍍鉻支架實景環境反射、胡桃木底座透明承影桌面（Shadow Catcher）及「調整構圖」拖曳／縮放對齊鎖定機制，同步更新全 18 語系把玩說明。
- **不適用項目與依據**：
  - `Siri 捷徑（R035/R038）`：不適用（純視覺物理互動解壓器物，未提供 `.shortcut` 檔案）。
  - `硬法規地區限定（R130/R254）`：不適用（全球通用物理互動作品，首版直接內建完整 18 語系 UI）。

## 預覽編號與評審閉環紀錄

- **目前預覽版號**：`v002`（由 `node tools/prepare-preview.mjs` 產生，`real-backdrop.js` 同步納入 `sw.js` 快取與 `offline.html` 內聯單檔，`version.js` 同步一致）。
- **自動化硬防線實測（全綠）**：
  - `node --test tools/verify.mjs`：**20 / 20 通過**（18 語系、首繪語言防閃 `R233`、離線單檔 MIT 授權與 `#moreApps` 精確白名單 `R110`/`R174`、SW 快取隔離含 `./real-backdrop.js`、GoatCounter 隱私隔離、無孤兒控件）。
  - `node tools/state-test.mjs`：**通過**（驗證 `N = 1..4` 赫茲彈性接觸動量傳遞、雙側不對稱對撞、能量單調收斂與 40 輪隨機抓放無穿透／無 `NaN`）。
  - `node ../webapp-kit/tools/test-profile.mjs . --require-confirmed`：**通過**（`R219 planned v002 general`，主力 30 / 30）。
  - `node ../webapp-kit/tools/stability-lint.mjs . --strict`：**0 error(s), 0 warn(s)**。
  - `node ../webapp-kit/tools/stability-smoke.mjs .`：**8 / 8 gates 全數通過**（含損毀 `localStorage` 自癒、三視口零溢位、無遮擋、無裸佔位符與 `R155` 防黏字、離線互動、連點韌性）。
- **獨立唯讀評審團 2.1 審查結果**：
  - **初審分數**：現況體質總分 **`93 / 100`**｜實物擬真度獨立分 **`92 / 100`**｜**零 P0 / 零 P1**｜合規底線 `R105`、`R110`、`R099`、`R053`、`R100`、`R042`/`R155` 全數 **PASS**。
  - **增量精修與複驗（R225 / R227 r2）**：已全數採納並通過獨立複驗（`JURY-01`～`JURY-03` 全數 **PASS**）——(`JURY-01`) 前後排金屬拱架拆分為獨立薄 Z 軸 AABB 消除擦邊步進虛線；(`JURY-02`) 窄直向視窗 `minWorldW` 擴至 `3.92` 並微調 `target.x` 與極限擺角至 `0.63 rad`，實算 `360×740`～`430×932` 左右極限邊距達 `14.3px～17.8px` 對稱留白；(`JURY-03`) 胡桃木頂面升級拋物線山紋曲率（Cathedral Grain），並補齊 `docs/HANDOFF.md` 與 `docs/RIGHTS.md`。
  - **複驗最終定案分數（`v001`）**：評審團 2.1 體質總分 **`95 / 100`**｜實物擬真度獨立分 **`94 / 100`**｜**零 P0 / 零 P1 / 零未解 P2**（准予出廠）。
  - **`v002` 實景背景光學反射融合與構圖鎖定評審閉環（R225 / R227 r2）**：初審 `91 / 100` → 修妥 `RB-01`～`RB-04` 及 `NC-01`/`NC-02` 後增量複驗終審 **`96 / 100`**（實景光學反射融合與借位構圖獨立分 **`96 / 100`**，**零 P0 / 零 P1 / 零 P2**，6 / 6 全數 PASS，並核准 `real-backdrop.js` 母版跨 13 款推廣 `R230`）。

## 歷史版本

- `v001` 已正式發布；`v002` 新增實景照片光學背景匯入、鏡面反射／透明承影融合與調整構圖鎖定；發布時由 `tools/publish.mjs` 自動透過 `tools/history.mjs` 封存前一正式版並隔離 `localStorage` 與 `IndexedDB` 前綴。

## 正式站瀏覽統計

- 使用 `taione` 的 GoatCounter，嚴格限定正式站 `/newton-cradle/` 及其 `index.html` 頂層可見頁面單次計數，零第三方腳本，不傳網址參數或操作內容；本機預覽與 `offline.html` 完全不觸發連線。

## 共用測試清單與 GitHub 公開目錄（待 GH 發布員單線發布）

- **Local 測試清單**：已透過 `catalog.mjs` 登記 `newton-cradle`（`Newton’s Cradle`）。
- **18 語系公開名稱**：已完整填妥並通過 `tools/directory-names.json` 驗證（繁中：`牛頓擺`、簡中：`牛顿摆`、英文：`Newton’s Cradle` 等 18 語）。
- **公開清單 1 行介紹草稿**：
  - 繁中：`全螢幕擬真桌上牛頓擺——直接拉起 1 至 4 顆鏡面鋼球感受動量傳遞、即時球面互映與清脆撞擊聲，零多餘文字干擾。`
  - 英文：`Full-screen tactile Newton’s Cradle with ray-traced mirror steel reflections, 1–4 sphere momentum physics, and synthesized steel clacks.`
- **首發狀態**：依新 App 首發 GH 單線解耦規範，本機已完成乾淨 `git commit` 並釋放鎖，**待常駐「GH 發布員」建倉、推送、啟用 GitHub Pages 並同步公開 `webApps` 目錄**。

## 雙端模擬、離線與待實機驗收摘要

- **模擬與本機無頭 Chrome（R221 合規）已驗項目**：
  - `1280×800` 桌機、`390×844` 手機直向（頁首單行 `48px ≤ 56px`、`#help` 五點熱區全命中）、`844×390` 手機橫向、阿拉伯文 `?lang=ar` 首繪 RTL 無閃爍、以及 `file://` 斷網單檔 `offline.html`（`R224`）音效切換／靜止／說明連結全數零錯誤通過。
- **擬真器物對照（R022）**：參考經典 5 球雙排拱架黑胡桃木底座桌上牛頓擺（約 15 公分線長，自然週期 ~0.78 秒）；主畫面不加任何實物沒有的按鈕，僅於「？」內提供數位便利之「撞擊音效靜音切換」「讓鋼球靜止」與「全螢幕切換（僅支援平台顯示）」。
- **待正式站部署後補驗**：GitHub Pages 線上實機（iOS Safari 主畫面／實體靜音鍵解除後音訊體驗、Android Chrome 安裝與全螢幕切換）。

## 2027-01-02 本機修繕預覽｜`R344` 沉浸頂列淡出期間 `#help` 首擊修復與 `R343`/`R345` 四象限回歸測試（待發布放行）
- **修繕內容**：移除 `style.css` 中提前關閉點擊之 `#chrome.is-immersive * { pointer-events: none !important; }`（`prayer-wheel`／`gilt-steed` 同步補齊 `visibility: visible/hidden` `0.36s` 延遲切換），於 `prefers-reduced-motion: reduce` 補上 `transition-delay: 0ms !important;`；於 `app.js` 補齊 `#help` `pointerdown` 取消淡出與畫布點按喚醒 `140ms` 幽靈觸控 `click` 保護窗，執行 `prepare-preview.mjs` 推進預覽版號並重建 `offline.html`。
- **驗證與發布邊界**：通過 `verify`、`state-test`、`test-profile`、`stability-lint --strict`、`stability-smoke` 與 `tools/smoke.mjs` 四象限淡出與真實遮擋反例測試；依 `START-HERE.md` 維護案停發規範僅保留本機 `git commit`，未執行 `git push` 或發布。
