-- IFE CONNECT database setup. Safe to run more than once.
-- Supabase > SQL Editor > paste all > Run.

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text, role text not null default 'student',
  created_at timestamptz default now()
);
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists role text not null default 'student';
alter table public.profiles add column if not exists created_at timestamptz default now();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'Student'))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- profiles for users who signed up before this script
insert into public.profiles (id, full_name)
select u.id, coalesce(u.raw_user_meta_data->>'full_name', 'Student') from auth.users u
on conflict (id) do nothing;

create or replace function public.guard_profile() returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then new.role := old.role; end if;
  return new;
end $$;
drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles for each row execute function public.guard_profile();

-- ---------- MOVE ----------
create table if not exists public.stops (
  id uuid primary key default gen_random_uuid(),
  name text not null, zone int not null default 1, active boolean default true
);
create table if not exists public.riders (
  id uuid primary key default gen_random_uuid(),
  name text not null, phone text, plate text, zone int not null default 1, available boolean default true
);
create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  ride_ref text unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_ref text unique,
  from_name text, to_name text, fare int,
  rider_id uuid references public.riders(id),
  rider_name text, rider_phone text, rider_plate text,
  eta_min int, status text not null default 'rider_on_the_way',
  created_at timestamptz default now()
);

-- ---------- items (learn + stay) ----------
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  kind text not null, title text not null, description text, price int not null default 0,
  image text, active boolean default true, available boolean default true,
  created_at timestamptz default now()
);
alter table public.items add column if not exists dept text;
alter table public.items add column if not exists level text;
alter table public.items add column if not exists course text;
alter table public.items add column if not exists file_path text;
alter table public.items add column if not exists location text;
alter table public.items add column if not exists distance text;
alter table public.items add column if not exists facilities text;
alter table public.items add column if not exists landlord_name text;
alter table public.items add column if not exists landlord_phone text;
alter table public.items add column if not exists owner_id uuid;
alter table public.items add column if not exists verified boolean default false;

alter table public.items add column if not exists paid boolean default false;
alter table public.items add column if not exists views int default 0;

create or replace function public.guard_items() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then new.active := false; new.verified := false; new.paid := false;
    else new.active := old.active; new.verified := old.verified; new.price := old.price; new.paid := old.paid; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_items on public.items;
create trigger guard_items before insert or update on public.items for each row execute function public.guard_items();

-- ---------- MARKET ----------
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users(id) on delete cascade,
  title text not null, description text, price int not null,
  active boolean default true, created_at timestamptz default now()
);
alter table public.listings add column if not exists category text;
alter table public.listings add column if not exists image text;
alter table public.listings add column if not exists seller_name text;
alter table public.listings add column if not exists contact text;
alter table public.listings add column if not exists verified boolean default false;

alter table public.listings add column if not exists views int default 0;
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='listings' and column_name='paid') then
    alter table public.listings add column paid boolean default false;
    update public.listings set paid = true;
  end if;
end $$;

create or replace function public.guard_listings() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then new.verified := false; new.active := false; new.paid := false;
    else new.verified := old.verified; new.paid := old.paid; if not coalesce(new.paid, false) then new.active := false; end if; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_listings on public.listings;
create trigger guard_listings before insert or update on public.listings for each row execute function public.guard_listings();

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  payment_ref text unique,
  buyer_id uuid references auth.users(id) on delete cascade,
  seller_id uuid, listing_id uuid, title text, qty int, amount int,
  status text not null default 'paid', created_at timestamptz default now()
);

-- ---------- payments ----------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  reference text unique, item_id uuid, listing_id uuid,
  kind text, title text, qty int default 1, amount int,
  status text default 'pending', meta jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
alter table public.payments add column if not exists meta jsonb default '{}'::jsonb;
alter table public.payments add column if not exists created_at timestamptz default now();
create unique index if not exists payments_reference_uq on public.payments(reference);

-- ---------- CARE + SAFE ----------
create table if not exists public.care_requests (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default ('CR-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6))),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text, hostel text, location text, description text, photo text,
  status text not null default 'submitted',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.safe_reports (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default ('SR-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6))),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text, location text, description text, anonymous boolean default false,
  status text not null default 'submitted',
  created_at timestamptz default now(), updated_at timestamptz default now()
);

-- ---------- announcements + notifications ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text, created_at timestamptz default now()
);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text, body text, read boolean default false, created_at timestamptz default now()
);

create or replace function public.notify_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.updated_at := now();
    insert into public.notifications (user_id, title, body)
    values (new.user_id, 'Update on ' || new.ref, 'Status: ' || replace(new.status, '_', ' '));
  end if;
  return new;
end $$;
drop trigger if exists care_notify on public.care_requests;
create trigger care_notify before update on public.care_requests for each row execute function public.notify_status();
drop trigger if exists safe_notify on public.safe_reports;
create trigger safe_notify before update on public.safe_reports for each row execute function public.notify_status();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.stops enable row level security;
alter table public.riders enable row level security;
alter table public.rides enable row level security;
alter table public.items enable row level security;
alter table public.listings enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.care_requests enable row level security;
alter table public.safe_reports enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;

do $$ declare r record; begin
  for r in select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('profiles','stops','riders','rides','items','listings','orders','payments','care_requests','safe_reports','announcements','notifications')
  loop execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename); end loop;
end $$;

create policy p_prof_sel on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy p_prof_ins on public.profiles for insert with check (id = auth.uid());
create policy p_prof_upd on public.profiles for update using (id = auth.uid() or public.is_admin());

create policy p_stops_sel on public.stops for select using (true);
create policy p_stops_adm on public.stops for all using (public.is_admin()) with check (public.is_admin());
create policy p_riders_sel on public.riders for select using (true);
create policy p_riders_adm on public.riders for all using (public.is_admin()) with check (public.is_admin());
create policy p_rides_sel on public.rides for select using (user_id = auth.uid() or public.is_admin());
create policy p_rides_adm on public.rides for update using (public.is_admin());

create policy p_items_sel on public.items for select using (active = true or owner_id = auth.uid() or public.is_admin());
create policy p_items_ins on public.items for insert with check (public.is_admin() or (kind = 'stay' and owner_id = auth.uid()));
create policy p_items_upd on public.items for update using (public.is_admin() or owner_id = auth.uid());
create policy p_items_del on public.items for delete using (public.is_admin());

create policy p_list_sel on public.listings for select using (active = true or seller_id = auth.uid() or public.is_admin());
create policy p_list_ins on public.listings for insert with check (seller_id = auth.uid());
create policy p_list_upd on public.listings for update using (seller_id = auth.uid() or public.is_admin());
create policy p_list_del on public.listings for delete using (seller_id = auth.uid() or public.is_admin());

create policy p_ord_sel on public.orders for select using (buyer_id = auth.uid() or seller_id = auth.uid() or public.is_admin());
create policy p_ord_upd on public.orders for update using (seller_id = auth.uid() or public.is_admin());

create policy p_pay_sel on public.payments for select using (user_id = auth.uid() or public.is_admin());

create policy p_care_sel on public.care_requests for select using (user_id = auth.uid() or public.is_admin());
create policy p_care_ins on public.care_requests for insert with check (user_id = auth.uid() and status = 'submitted');
create policy p_care_upd on public.care_requests for update using (public.is_admin());

create policy p_safe_sel on public.safe_reports for select using (user_id = auth.uid() or public.is_admin());
create policy p_safe_ins on public.safe_reports for insert with check (user_id = auth.uid() and status = 'submitted');
create policy p_safe_upd on public.safe_reports for update using (public.is_admin());

create policy p_ann_sel on public.announcements for select using (true);
create policy p_ann_adm on public.announcements for all using (public.is_admin()) with check (public.is_admin());

create policy p_notif_sel on public.notifications for select using (user_id = auth.uid());
create policy p_notif_upd on public.notifications for update using (user_id = auth.uid());
create policy p_notif_ins on public.notifications for insert with check (public.is_admin());

-- ---------- storage ----------
insert into storage.buckets (id, name, public) values ('images', 'images', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('materials', 'materials', false) on conflict (id) do nothing;

drop policy if exists s_img_read on storage.objects;
drop policy if exists s_img_ins on storage.objects;
drop policy if exists s_mat_adm on storage.objects;
create policy s_img_read on storage.objects for select using (bucket_id = 'images');
create policy s_img_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy s_mat_adm on storage.objects for all to authenticated
  using (bucket_id = 'materials' and public.is_admin()) with check (bucket_id = 'materials' and public.is_admin());

-- ---------- demo data ----------
insert into public.stops (name, zone)
select v.n, v.z from (values
  ('Main Gate',1),('Oduduwa Hall',2),('Amphitheatre',2),('Student Union Building',3),
  ('Awolowo Hall',3),('Moremi Hall',4),('Angola Hall',4),('Mozambique Hostel',5),('Parakoyi',5)
) as v(n,z) where not exists (select 1 from public.stops);

insert into public.riders (name, phone, plate, zone)
select v.n, v.p, v.pl, v.z from (values
  ('Tunde A.','08000000001','OAU-101',1),('Kunle B.','08000000002','OAU-102',2),
  ('Segun O.','08000000003','OAU-103',3),('Femi L.','08000000004','OAU-104',4),
  ('Dayo K.','08000000005','OAU-105',5)
) as v(n,p,pl,z) where not exists (select 1 from public.riders);

insert into public.items (kind, title, description, price, image, location, distance, facilities, landlord_name, landlord_phone, active, available, verified)
select 'stay', v.t, v.d, v.p, 'assets/stay.jpg', v.l, v.di, v.f, 'Sample landlord', '08000000000', true, true, true
from (values
  ('Sample Hostel A (sample)', 'Self-contained room. Sample listing for demo.', 150000, 'Road 7, Ile-Ife', '5 min walk', 'Water, Light, Security'),
  ('Sample Hostel B (sample)', 'Shared room, quiet area. Sample listing for demo.', 90000, 'Parakoyi, Ile-Ife', '10 min walk', 'Water, Fence')
) as v(t,d,p,l,di,f)
where not exists (select 1 from public.items where kind = 'stay');


-- ---------- v2: messages, OTP, views ----------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  topic text, body text not null, read boolean default false, created_at timestamptz default now()
);
alter table public.messages enable row level security;
drop policy if exists p_msg_sel on public.messages;
drop policy if exists p_msg_ins on public.messages;
drop policy if exists p_msg_upd on public.messages;
create policy p_msg_sel on public.messages for select using (sender_id = auth.uid() or receiver_id = auth.uid());
create policy p_msg_ins on public.messages for insert with check (sender_id = auth.uid() and sender_id <> receiver_id);
create policy p_msg_upd on public.messages for update using (receiver_id = auth.uid());
do $$ begin alter publication supabase_realtime add table public.messages; exception when others then null; end $$;

create table if not exists public.otps (
  email text not null, purpose text not null, hash text not null, expires timestamptz not null, tries int default 0,
  primary key (email, purpose)
);
alter table public.otps enable row level security; -- no policies: only the otp function (service role) can use it

create or replace function public.uid_by_email(e text) returns uuid
language sql security definer set search_path = public, auth stable as $$ select id from auth.users where lower(email) = lower(e) limit 1 $$;
revoke execute on function public.uid_by_email(text) from public, anon, authenticated;

create or replace function public.bump_view(t text, rid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if t = 'listings' then update public.listings set views = coalesce(views,0) + 1 where id = rid and seller_id is distinct from auth.uid();
  elsif t = 'items' then update public.items set views = coalesce(views,0) + 1 where id = rid and owner_id is distinct from auth.uid();
  end if;
end $$;
grant execute on function public.bump_view(text, uuid) to authenticated;

notify pgrst, 'reload schema';

-- ---------- make yourself admin (replace the email, then run this line) ----------
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL');
