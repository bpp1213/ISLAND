# 闖關小島

給 Alvin 和 LuLu 的學習小遊戲。用 Safari 打開網頁 → 分享 → 加入主畫面，就能像 App 一樣全螢幕、離線玩。

## 雲端同步設定（只要做一次）

設定好之後，每台 iPad／手機登入同一個家庭帳號，兩個孩子的星星、寵物、關卡、護照和遊戲時間都會一樣。

> **新專案的設定順序**：① `schema.sql` → ② 後台 Add user 建好**你自己**的家庭帳號 → ③ `invite.sql`（之後 Add user 會被擋）→ ④ `invite_admin.sql`（把你的 Email 填進管理員那一行）→ ⑤ Authentication 設定（申請、確認信、URL）。
> 闖關小島要用**自己專屬**的 Supabase 專案，不要跟其他 App 共用（帳號、寄信設定、Site URL 都是整個專案共用的）。

### 1. 建立資料表
Supabase 後台 → **SQL Editor** → 貼上 [`supabase/schema.sql`](supabase/schema.sql) 整份內容 → **Run**。

### 2. 建立家庭帳號
（之後其他家庭改用下面的「邀請碼申請帳號」，裝了 `invite.sql` 之後這個方法會被擋）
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

### 5. 繪本插圖「我們家的版本」存到私人雲端（要用才做）
**SQL Editor** → 貼上 [`supabase/art.sql`](supabase/art.sql) 整份 → **Run**。
- 家長設定 → 繪本插圖 → **一次選好多張**：檔名像 `03-zoo.png`，App 照檔名自動對到頁面（裁成 5:3、縮成 1200×720 JPEG）。
- 圖存在這台裝置；有登入雲端同步的話，也存到 Storage 的私人空間 `family-art/<家庭帳號 id>/<頁面>.jpg`。只有登入同一個家庭帳號的裝置讀得到，沒有公開網址，**不會進 GitHub**。
- 別台裝置登入同一個帳號會自動下載；在一台按「換回預設」，別台也會換回。
- 換了圖的頁面不疊孩子頭像；線索 ✨ 的位置改用 `ARTH`（照 Gemini v4 提示詞的構圖對好的）。

## 邀請碼申請帳號（給其他家庭）

其他家庭可以在 App 裡自己申請帳號：填 Email、密碼和**你給的邀請碼** → 收確認信、點連結 → 回 App 登入。邀請碼在伺服器上檢查，網頁程式碼公開也繞不過去。

### 第一次設定（只要做一次）
1. **SQL Editor** → 貼上 [`supabase/invite.sql`](supabase/invite.sql) 整份 → **Run**。
2. **Authentication → Sign In / Providers → Email**：
   - **Allow new users to sign up** 打開
   - **Confirm email** 打開（申請後要點確認信才能登入）
3. **Authentication → URL Configuration**：
   - **Site URL** 填你的 GitHub Pages 網址（例如 `https://你的帳號.github.io/ISLAND/`）
   - **Redirect URLs** 也加上同一個網址
   - 不設的話，確認信的連結會連到 `localhost`，對方點了會打不開。
4.（建議）**Authentication → Emails → Confirm signup** 換成中文：
   - Subject：`闖關小島：請確認你的 Email`
   - Body：
     ```html
     <h2>歡迎加入闖關小島！</h2>
     <p>請點下面的連結，完成 Email 確認：</p>
     <p><a href="{{ .ConfirmationURL }}">確認我的 Email</a></p>
     <p>確認後回到闖關小島，在「家長設定 → 雲端同步」用 Email 和密碼登入。</p>
     ```

### 發邀請碼（推薦：用 App 裡的按鈕）
1. 第一次：SQL Editor → 貼上 [`supabase/invite_admin.sql`](supabase/invite_admin.sql) 整份 → **Run**。
   - 有做過「家庭健康 App 只開放我們兩個帳號」的話，會自動把你們兩個設成管理員；最後會列出管理員 Email 讓你確認。
   - 沒有的話，照檔案裡的說明，把你的 Email 填進去再執行那一行。
2. 之後：App → 家長設定 → 用管理員帳號登入雲端 → 下面會出現 **📨 邀請其他家庭**：
   - 填「給誰」→ **產生邀請碼**（只能用 1 次、3 天後過期）
   - **複製邀請訊息**（或 iPhone 上的「分享到 LINE…」）→ 貼給對方；訊息裡有網址、步驟和邀請碼
   - 下面列出最近 30 組：已使用（顯示對方 Email）、已過期、已停用；還沒用的可以「複製」或「停用」（停用要按兩次）
   - 不是管理員的帳號看不到這一區，伺服器也會拒絕。

### 用 SQL 發邀請碼
SQL Editor 執行（結果會顯示一組 8 碼邀請碼，傳給對方就好）：
```sql
insert into public.invite_codes (note, max_uses) values ('王家', 1) returning code, expires_at;
```
- 每家一組、只能用 1 次，最好控管；`max_uses` 留空白 = 不限次數。
- **預設 3 天後過期**。過期沒用到就再產生一組；要延長：`update public.invite_codes set expires_at = now() + interval '3 days' where code = 'ABCD1234';`
- 查用了幾次：`select code, note, used, max_uses, active from public.invite_codes;`
- 查誰用哪組申請：`select email, code, at from public.invite_uses order by at desc;`
- 停用：`update public.invite_codes set active = false where code = 'ABCD1234';`
- 其他指令（自訂邀請碼、設過期日）寫在 `invite.sql` 最後面。

### 要注意
- 裝了 `invite.sql` 之後，後台 **Add user 會被擋**（沒有邀請碼）。要幫人開帳號，就發一組邀請碼讓他自己申請。已經存在的帳號不受影響。
- Supabase 內建的寄信服務**每小時只能寄很少封**（約 2 封）。同時有好幾家申請的話，晚一點再請對方申請；家庭多了可以在 **Authentication → Emails → SMTP Settings** 接自己的寄信服務（例如 Gmail 應用程式密碼）。
- 確認信要在**同一台裝置**點開不是必要的：在電腦或手機點都可以，確認完回到 App 輸入密碼登入就好。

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
node tests/adults.test.js  # 大人世界：誰看得到小門、密碼、上鎖、每款遊戲、離線（需要 Playwright）
node tests/paper.test.js   # 剪紙島：鑰匙、倒數、貼紙、家長設定、離線（需要 Playwright）
node tests/net.test.js     # 兩台對戰：iPad＋iPhone 開房間、同步分數、斷線（需要 Playwright＋網路）
```

## 兩台對戰（手機、iPad、別的家庭）

- 「⚔️ 一起對戰」→「用兩台」→ **家長確認** → 選這台由誰玩 → 一台「開房間」顯示 4 位數號碼，另一台「輸入房間號碼」。
- 走 Supabase 的即時頻道（Realtime broadcast），**不用建資料表、不用登入**，用頁面上同一把 publishable key。
- 兩台只互傳：名字（最多 12 字）、寵物種類與階段、分數。收到的名字一律跳脫，不當 HTML。
- 房間 10 分鐘沒人加入就失效；一個房間只能兩台，第三台會看到「已經有人在玩了」。
- 對方離開或斷線 7 秒以上，畫面顯示「斷線了」，結果算這台贏。每台只加自己孩子的星星、各扣自己的對戰次數。
- `?beta=1` 的測試版用不同的頻道，不會跟正式版的人配對。
- 測試：`node tests/net.test.js`（需要能連到 Supabase）。

## 剪紙島（歡樂星球上的島）

- 用星星換鑰匙，打開大門後可以玩 12 款遊戲，分成三頁、一頁四款：動物朋友（早餐店、刷牙、樂團、情緒小怪獸）、動動腦（畫畫怪獸、影子拼拼樂、方塊、水果）、大冒險（小火車、台南快跑、光影魔法、全家派對）。預設規則在 `paper/paper.js` 最上面的 `RULE`，每一家可以在「家長設定 → 剪紙島的鑰匙」調整。
- 鑰匙當天有效，只有在玩的時候才倒數，不算每天的遊戲時間；每天的時間用完後，「時間到」畫面也能用鑰匙。時間到時，這一局可以玩完（最多再 3 分鐘）。
- 玩完一局拿一張貼紙（每款 8 張，共 96 張），不給星星。鑰匙和貼紙會雲端同步；遊戲裡的關卡和紀錄只存在各自的裝置，每個孩子分開。
- 遊戲在 `paper/<名字>/`，用 iframe 開，透過 `paper/bridge.js` 告訴小島「一局開始、玩完、可以關門」。要加遊戲：放資料夾、接這三個訊號、在 `GAMES` 加一行、在 `TABS` 選一頁。
- 早餐店、小火車、畫畫怪獸以外的九款，在 Game repo 修改，再執行 `node tools/import-paper.mjs <Game 資料夾>` 搬過來；它會接好訊號、把進度改成每個孩子分開，並拿掉通往其他選單的連結。和 `adults/` 的同款遊戲各自獨立。
- 大門、背景、貼紙圖由 `node paper/art/build.mjs` 產生（需要 Playwright 和 ffmpeg；只重做新遊戲的貼紙加上 `stickers2`）。
- `sw.js`：`paper/` 和 `adults/` 走自己的快取 `island-sub-N`，圖改畫但檔名不變時把數字加 1。

## 孩子人數與測試版

- **新裝置從空白開始**：第一次打開不會有任何孩子，首頁只有歡迎卡——「新增第一個孩子」或「已經有家庭帳號？登入」（都要先過家長數學題）。已經在用的裝置不受影響，原本的孩子照舊。
- **換帳號保護**：這台已經有孩子、而登入的帳號跟上次不同（或這台第一次登入）時，會先問：
  - 「帶進這個帳號」：自己家的孩子選這個，這台的進度合併進雲端。
  - 「不要帶進去，用雲端上的資料」：這台現在的資料先備份在本機，畫面換成該帳號的孩子；設定裡會出現「還原備份」（會先登出雲端）。
  - 「取消」：不登入，什麼都不動。
  登出時會記住上一個帳號，登回同一個帳號不會再問。
- 家長設定 →「孩子管理」可以有 0～4 位孩子（刪到最後一位也可以，首頁會回到歡迎卡），每位可選**學齡模式**（6 座學習島、3～4 選 1、精緻著色圖）或**幼兒模式**（5 座學習島、2 選 1 大按鈕、簡單著色圖），頭像可選男孩／女孩／寵物。
- 只有 1 位孩子時，首頁不顯示對戰、銀行不顯示交易信箱；3～4 位時，對戰和交換會先選對象。
- 網址加上 `?beta=1` 會開啟**測試版**：存檔換成另一個鍵名，而且**不做雲端同步**，不會影響正式家庭的進度。同一個分頁重新整理仍是測試版；加 `?beta=0` 回到正式版。

## 故事島：旅行任務繪本

- 書架最上面是「旅行任務繪本」（`TRIPS`），舊的短篇故事收在「📚 短篇故事」裡，點開才會出現。
- 每本分 4 段任務（出發／冒險／發現／回家）。每頁有一個會呼吸的黃圈，點了會出現小問題或小知識；開著自動翻頁時，要點過黃圈才會翻頁。
- 正在唸的那一句會亮起來，中文、英文一句一句交錯唸。
- 故事裡的 `{A}`／`{L}` 會換成學齡／幼兒那位孩子的名字；兩位同模式的孩子會依序代入；只有一位孩子時，「{A}和{L}」會合成一個名字。
- **睡前故事**：每位孩子每天 1 本，不算遊戲時間、沒有問答、聲音放慢，唸完自動說晚安。唸完（或讀超過一半才離開）才算今晚這一本；點錯馬上返回不算。日期會跨裝置同步。遊戲時間用完後，在「時間到」畫面也可以點「🌙 睡前故事」。
- 插圖都是程式畫的 SVG（`TSV`，深咖啡外框繪本風），不放任何真實照片（這個 repo 是公開的）。有車子、船、火車的頁面另有前景圖層（`TSVF`），蓋在孩子頭像上，看起來像坐在裡面。
- 插圖要遵守「日系暖心繪本 SVG 繪製規範」（`index.html` 故事區塊開頭有完整說明，以後新增的圖也照這個畫）：
  1. 天空／室內背景一律漸層，不用整片單色。
  2. 遠景剪影：低飽和、沒有外框，做出遠近感。
  3. 中景主體底下都有投影橢圓（黑色、透明度 .12）。
  4. 主體用深咖啡圓角外框＋漸層填色＋材質線（木紋、石垣磚縫、毛、水波），左上方加一道白色高光弧。
  5. 畫面左右或底部放草、花、葉、小石當前景框。
  - 漸層 id 用「場景名-用途」命名，避免不同場景撞名。
- 互動線索（`.hot`）是半透明發光的星芒氣泡，中間有一個輕輕跳動的 ✨，不會蓋住底下的圖；找到之後會變淡。點了線索跳出的說明框，唸完 2.5 秒會自動收起（最多停 15 秒），點一下說明框也會馬上收起。
- 同一位孩子可以在一頁裡出現兩次（例如遊樂園：自由落體上和小火車上）；只有一位孩子時，另一位的位置自動不畫。

## 大人世界（adults/）

- 首頁左下角的小門「大人世界」，輸入 4 位數密碼進去。只有 `invite_admins` 名單上的家庭帳號看得到（用 `is_invite_admin()` 問伺服器）；其他家庭和沒登入的裝置不會出現小門。
- 小門擋的是畫面，不是檔案：這個 repo 和網頁是公開的，不要在 `adults/` 放任何私人資料。
- 第一次點小門要先過家長數學題，再設定密碼。密碼每台裝置各設各的，在大人世界右上角「改密碼」更換；忘記時用家庭帳號的密碼重設。錯 5 次要等 1 分鐘。
- 回到小島就上鎖。離開畫面超過 30 秒要再輸入密碼，超過 10 分鐘直接回小島（時間在 `adults/lock.js` 最上面）。
- 遊戲進度和代幣存在這台裝置，鍵名都是 `adults.` 開頭，不會同步，也和星星無關。
- 遊戲在 Game repo 修改，改完用 `node tools/import-adults.mjs <Game 資料夾>` 搬過來。`adults/` 最外層的檔案（`index.html`、`pin.js`、`lock.js`、`door.js`）在這裡改。
- 小門打開前，孩子那邊只多載入 `door.js`，遊戲點了才下載。
