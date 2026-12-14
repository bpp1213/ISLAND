-- 闖關小島：繪本插圖「我們家的版本」存到雲端（私人）
-- 用法：Supabase 後台 → SQL Editor → 貼上整份 → Run。重複執行也不會出錯。
--
-- 效果：家長在 App 裡換的繪本插圖（可能畫了自己的孩子），會存到 Storage 的私人空間 family-art，
--       路徑是「家庭帳號 id / 頁面名稱.jpg」，例如 1234…/zoo.jpg。
--       只有登入同一個家庭帳號的裝置讀得到、改得到；別的家庭、沒登入的人都看不到。
--       空間不是公開的（public = false），沒有公開網址，圖也不會進 GitHub。

-- 1) 私人空間：只收 JPEG，一張最多 2MB（App 會先縮成 1200×720，大約 150～300KB）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('family-art', 'family-art', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 2) 權限：只能讀寫「自己帳號 id」資料夾裡的圖
drop policy if exists "family art read"   on storage.objects;
drop policy if exists "family art insert" on storage.objects;
drop policy if exists "family art update" on storage.objects;
drop policy if exists "family art delete" on storage.objects;
create policy "family art read" on storage.objects for select to authenticated
  using (bucket_id = 'family-art' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "family art insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'family-art' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "family art update" on storage.objects for update to authenticated
  using (bucket_id = 'family-art' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'family-art' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "family art delete" on storage.objects for delete to authenticated
  using (bucket_id = 'family-art' and (storage.foldername(name))[1] = (select auth.uid())::text);
