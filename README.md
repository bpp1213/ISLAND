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
