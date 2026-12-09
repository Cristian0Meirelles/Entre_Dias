begin;
create table if not exists public.agenda_items (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 item_key text not null check (length(item_key) between 1 and 300),
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 updated_at timestamptz not null default now(),
 primary key(user_id,item_key)
);
alter table public.agenda_items enable row level security;
revoke all on public.agenda_items from anon, authenticated;
grant select, insert, update, delete on public.agenda_items to authenticated;
drop policy if exists own_items on public.agenda_items;
create policy own_items on public.agenda_items for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create table if not exists public.push_subscriptions (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 endpoint text not null, subscription jsonb not null,
 primary key(user_id,endpoint)
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select,insert,update,delete on public.push_subscriptions to authenticated;
drop policy if exists own_push on public.push_subscriptions;
create policy own_push on public.push_subscriptions for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select,delete on public.push_subscriptions to service_role;
grant select on public.agenda_items to service_role;
create table if not exists public.push_sent (user_id uuid not null references auth.users(id) on delete cascade, endpoint text not null, day date not null, primary key(user_id,endpoint,day));
alter table public.push_sent enable row level security;
revoke all on public.push_sent from anon,authenticated;
grant select,insert,delete on public.push_sent to service_role;
create table if not exists public.calendar_feeds (
 user_id uuid primary key references auth.users(id) on delete cascade,
 token_hash text unique not null check (length(token_hash) = 64)
);
alter table public.calendar_feeds enable row level security;
revoke all on public.calendar_feeds from anon, authenticated;
grant select, insert, update, delete on public.calendar_feeds to service_role;
commit;
