-- 闖關小島：邀請碼申請帳號
-- 用法：Supabase 後台 → SQL Editor → 貼上整份 → Run。重複執行也不會出錯。
--
-- 效果：在 App 裡「用邀請碼申請帳號」時，伺服器會檢查邀請碼；
--       邀請碼不對、停用或用完，帳號就建不起來（網頁程式碼公開也繞不過去）。
-- 注意：裝了之後，後台 Authentication → Add user 也會被擋（因為沒有邀請碼）。
--       要幫人建帳號，就產生一組邀請碼給他，讓他自己在 App 裡申請。
--       已經存在的帳號不受影響。

-- 1) 邀請碼表：沒有開放任何權限，App（publishable key）讀不到、也改不了，只有後台看得到
create table if not exists public.invite_codes (
  code       text primary key default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  note       text,                          -- 給誰的，例如「王家」
  max_uses   int,                           -- 最多能申請幾個帳號；空白 = 不限
  used       int         not null default 0,
  active     boolean     not null default true,
  expires_at timestamptz default now() + interval '3 days',  -- 預設 3 天後過期；設成 null = 不過期
  created_at timestamptz not null default now()
);
-- 之前已經執行過舊版的，也補上「預設 3 天過期」（已經發出去的邀請碼不受影響）
alter table public.invite_codes alter column expires_at set default now() + interval '3 days';
alter table public.invite_codes enable row level security;
revoke all on public.invite_codes from anon, authenticated;

-- 2) 誰用了哪一組邀請碼（方便你查）
create table if not exists public.invite_uses (
  user_id uuid primary key,
  email   text,
  code    text,
  at      timestamptz not null default now()
);
alter table public.invite_uses enable row level security;
revoke all on public.invite_uses from anon, authenticated;

-- 3) 建帳號前檢查邀請碼
create or replace function public.check_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c text := upper(btrim(coalesce(new.raw_user_meta_data->>'invite', '')));
begin
  update public.invite_codes
     set used = used + 1
   where code = c and active
     and (max_uses is null or used < max_uses)
     and (expires_at is null or expires_at > now());
  if not found then
    raise exception 'INVITE_INVALID: 邀請碼不對、已過期、已停用或已用完';
  end if;
  insert into public.invite_uses (user_id, email, code) values (new.id, new.email, c)
    on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists check_invite on auth.users;
create trigger check_invite before insert on auth.users
  for each row execute function public.check_invite();

-- ───────── 常用指令（要用時把前面的 -- 拿掉，單獨執行那一行） ─────────
-- 產生一組給王家、只能用 1 次、3 天後過期的邀請碼（結果會顯示邀請碼和到期時間）：
--   insert into public.invite_codes (note, max_uses) values ('王家', 1) returning code, expires_at;
-- 過期了沒用到？再產生一組新的就好。要延長某一組：
--   update public.invite_codes set expires_at = now() + interval '3 days' where code = 'ABCD1234';
-- 不要過期（不建議）：
--   insert into public.invite_codes (note, max_uses, expires_at) values ('王家', 1, null) returning code;
-- 自己指定邀請碼、7 天後過期：
--   insert into public.invite_codes (code, note, max_uses, expires_at) values ('ISLAND77', '同事們', 5, now() + interval '7 days');
-- 看所有邀請碼和用了幾次：
--   select code, note, used, max_uses, active, expires_at, expires_at < now() as expired from public.invite_codes order by created_at desc;
-- 看誰用了哪組邀請碼申請：
--   select email, code, at from public.invite_uses order by at desc;
-- 停用一組邀請碼：
--   update public.invite_codes set active = false where code = 'ABCD1234';
