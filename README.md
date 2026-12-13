# 闖關小島

給 Alvin 和 LuLu 的學習小遊戲。用 Safari 打開網頁 → 分享 → 加入主畫面，就能像 App 一樣全螢幕、離線玩。

## 雲端同步設定（只要做一次）

設定好之後，每台 iPad／手機登入同一個家庭帳號，兩個孩子的星星、寵物、關卡、護照和遊戲時間都會一樣。

### 1. 建立資料表
Supabase 後台 → **SQL Editor** → 貼上 [`supabase/schema.sql`](supabase/schema.sql) 整份內容 → **Run**。

### 2. 建立家庭帳號
Supabase 後台 → **Authentication → Users → Add user → Create new user**：
- 填 Email 和密碼
- 勾選 **Auto Confirm User**（不用收確認信）

### 3. 把專案位址填進網頁
Supabase 後台 → **Project Settings → API**（或 Data API），複製兩個值，填進 `index.html` 最前面：

```js
window.ISLAND_SB_URL='https://你的專案.supabase.co';
window.ISLAND_SB_KEY='anon 或 publishable key';
```

> ⚠️ 只能填 **anon／publishable** key。這把 key 本來就是設計給網頁用的，資料靠資料表的權限規則（RLS）保護，只有登入的家庭帳號看得到自己的資料。
> **絕對不要**填 `service_role` 或 `secret` key。

### 4. 每台裝置登入一次
首頁右下角齒輪長按 3 秒 → 家長設定 → **雲端同步** → 輸入 Email 和密碼 → 登入並同步。

## 同步怎麼運作
- 沒網路照常玩，連上網後自動同步（玩的時候大約每 5 秒一次、打開 App 時也會同步）。
- 兩台裝置同時玩不會蓋掉對方：星星照實際增減加總、關卡取最高分、護照印章合併、今天剩下的遊戲時間兩台一起扣。
- 點點樂的爸媽照片**不會上傳**，只存在各自的裝置上。

## 用 SQL 看學習紀錄
App 裡只保留最近 14 天，雲端的 `play_history` 會永久累積（一列 = 孩子 × 日期 × 島）：

```sql
select kid, island,
       sum(plays)                                          as 完成次數,
       round(100.0 * sum(correct) / nullif(sum(questions), 0)) as 一次答對百分比,
       sum(seconds) / 60                                   as 分鐘
from play_history
where day >= current_date - 30
group by kid, island
order by kid, 分鐘 desc;
```

## 自動測試

```
node tests/merge.test.js   # 雲端同步三方合併（不需安裝任何套件）
node tests/pics.test.js    # 每張著色圖的每一塊都點得到、塗得上（需要 Playwright）
node tests/gift.test.js    # 送禮物的收支紀錄（需要 Playwright）
node tests/kids.test.js    # 1～4 位孩子、模式／頭像、遷移、測試版隔離（需要 Playwright）
```

## 孩子人數與測試版

- 家長設定 →「孩子管理」可以有 1～4 位孩子，每位可選**學齡模式**（6 座學習島、3～4 選 1、精緻著色圖）或**幼兒模式**（5 座學習島、2 選 1 大按鈕、簡單著色圖），頭像可選男孩／女孩／寵物。
- 只有 1 位孩子時，首頁不顯示對戰、銀行不顯示交易信箱；3～4 位時，對戰和交換會先選對象。
- 網址加上 `?beta=1` 會開啟**測試版**：存檔換成另一個鍵名，而且**不做雲端同步**，不會影響正式家庭的進度。同一個分頁重新整理仍是測試版；加 `?beta=0` 回到正式版。

## 故事島：旅行任務繪本

- 書架最上面是「旅行任務繪本」（`TRIPS`），舊的短篇故事收在「📚 短篇故事」裡，點開才會出現。
- 每本分 4 段任務（出發／冒險／發現／回家）。每頁有一個會呼吸的黃圈，點了會出現小問題或小知識；開著自動翻頁時，要點過黃圈才會翻頁。
- 正在唸的那一句會亮起來，中文、英文一句一句交錯唸。
- 故事裡的 `{A}`／`{L}` 會換成學齡／幼兒那位孩子的名字；兩位同模式的孩子會依序代入；只有一位孩子時，「{A}和{L}」會合成一個名字。
- **睡前故事**：每位孩子每天 1 本，不算遊戲時間、沒有問答、聲音放慢，唸完自動說晚安。唸完（或讀超過一半才離開）才算今晚這一本；點錯馬上返回不算。日期會跨裝置同步。遊戲時間用完後，在「時間到」畫面也可以點「🌙 睡前故事」。
- 插圖都是程式畫的 SVG（`TSV`，深咖啡外框繪本風），不放任何真實照片（這個 repo 是公開的）。有車子、船、火車的頁面另有前景圖層（`TSVF`），蓋在孩子頭像上，看起來像坐在裡面。
