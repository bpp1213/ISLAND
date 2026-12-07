-- 闖關小島：雲端同步資料表
-- 用法：Supabase 後台 → SQL Editor → 貼上整份 → Run。重複執行也不會出錯。

-- 1) 家庭進度：一個家庭帳號一列，整份遊戲進度存在 data (jsonb)
create table if not exists public.family_state (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb       not null,
  rev        bigint      not null default 1,       -- 每次更新 +1，用來偵測兩台裝置同時寫入
  updated_at timestamptz not null default now()
);

alter table public.family_state enable row level security;

drop policy if exists "family reads own state"   on public.family_state;
drop policy if exists "family inserts own state" on public.family_state;
drop policy if exists "family updates own state" on public.family_state;
create policy "family reads own state"   on public.family_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "family inserts own state" on public.family_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "family updates own state" on public.family_state for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 2) 學習紀錄（長期保存）：App 裡只留 14 天，這張表每次同步時自動累積，永久保存
--    一列 = 某個孩子、某一天、某一座島
create table if not exists public.play_history (
  user_id   uuid not null references auth.users(id) on delete cascade,
  kid       text not null,           -- alvin / lulu
  day       date not null,
  island    text not null,           -- en, zy, cn, amath, geo, write, fun, pop, math, len, lzy
  plays     int  not null default 0, -- 完成次數
  correct   int  not null default 0, -- 第一次就答對的題數
  questions int  not null default 0, -- 題數
  seconds   int  not null default 0, -- 在這座島上玩的秒數
  primary key (user_id, kid, day, island)
);

alter table public.play_history enable row level security;
drop policy if exists "family reads own history" on public.play_history;
create policy "family reads own history" on public.play_history for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.capture_play_history() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.play_history (user_id, kid, day, island, plays, correct, questions, seconds)
  select new.user_id, k.key, to_date(d.key, 'YYYY-MM-DD'), i.key,
         coalesce((i.value->>'p')::int, 0), coalesce((i.value->>'c')::int, 0),
         coalesce((i.value->>'q')::int, 0), coalesce((i.value->>'s')::int, 0)
  from jsonb_each(coalesce(new.data->'kids', '{}'::jsonb)) k
  cross join lateral jsonb_each(case when jsonb_typeof(k.value->'log') = 'object' then k.value->'log' else '{}'::jsonb end) d
  cross join lateral jsonb_each(case when jsonb_typeof(d.value) = 'object' then d.value else '{}'::jsonb end) i
  on conflict (user_id, kid, day, island) do update set
    plays     = greatest(public.play_history.plays,     excluded.plays),
    correct   = greatest(public.play_history.correct,   excluded.correct),
    questions = greatest(public.play_history.questions, excluded.questions),
    seconds   = greatest(public.play_history.seconds,   excluded.seconds);
  return new;
end $$;

drop trigger if exists family_state_history on public.family_state;
create trigger family_state_history after insert or update on public.family_state
  for each row execute function public.capture_play_history();

-- 3) 權限：讓登入的家庭帳號可以讀寫（新的 Supabase 專案不會自動給，沒有這段會出現 permission denied）
grant usage on schema public to authenticated;
grant select, insert, update on public.family_state to authenticated;
grant select on public.play_history to authenticated;

-- 查詢範例（SQL Editor 裡執行）：
--   select kid, island, sum(plays) plays, round(100.0*sum(correct)/nullif(sum(questions),0)) pct, sum(seconds)/60 minutes
--   from play_history where day >= current_date - 30 group by kid, island order by kid, minutes desc;
