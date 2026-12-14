-- 闖關小島：家長設定裡的「邀請其他家庭」按鈕（產生／查看／停用邀請碼）
-- 用法：先執行過 invite.sql，再到 Supabase 後台 → SQL Editor → 貼上整份 → Run。重複執行也不會出錯。
-- 只有「管理員名單」上的帳號按得了；伺服器會檢查，別人登入也用不了。

-- 1) 管理員名單（App 讀不到）
create table if not exists public.invite_admins (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.invite_admins enable row level security;
revoke all on public.invite_admins from anon, authenticated;

-- 2) 先把管理員放進名單：
--    有做過「家庭健康 App 只開放我們兩個帳號」的話，會自動把那份名單（你們夫妻）複製過來
do $$ begin
  if to_regclass('public.health_members') is not null then
    insert into public.invite_admins (user_id) select user_id from public.health_members on conflict do nothing;
  end if;
end $$;
--    沒有的話（或要再加人），把下面這行的 -- 拿掉、改成你的 Email 再執行：
--   insert into public.invite_admins (user_id) select id from auth.users where email = '你的Email' on conflict do nothing;

-- 3) App 用的功能（都會先檢查是不是管理員）
create or replace function public.is_invite_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.invite_admins where user_id = auth.uid())
$$;

create or replace function public.create_invite(note text)
returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_invite_admin() then raise exception 'NOT_ADMIN'; end if;
  return query
    insert into public.invite_codes as ic (note, max_uses)
    values (nullif(left(btrim(coalesce(note, '')), 20), ''), 1)
    returning ic.code, ic.expires_at;
end $$;

create or replace function public.list_invites()
returns table (code text, note text, used int, max_uses int, active boolean, expires_at timestamptz, created_at timestamptz, emails text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_invite_admin() then raise exception 'NOT_ADMIN'; end if;
  return query
    select c.code, c.note, c.used, c.max_uses, c.active, c.expires_at, c.created_at,
           (select string_agg(u.email, '、' order by u.at) from public.invite_uses u where u.code = c.code)
      from public.invite_codes c
     order by c.created_at desc
     limit 30;
end $$;

create or replace function public.disable_invite(c text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_invite_admin() then raise exception 'NOT_ADMIN'; end if;
  update public.invite_codes set active = false where code = upper(btrim(c));
end $$;

revoke all on function public.is_invite_admin(), public.create_invite(text), public.list_invites(), public.disable_invite(text) from public, anon;
grant execute on function public.is_invite_admin(), public.create_invite(text), public.list_invites(), public.disable_invite(text) to authenticated;

-- 4) 確認管理員名單：應該是你（和老婆）的 Email
select u.email as 管理員 from public.invite_admins a join auth.users u on u.id = a.user_id;
