-- IFE CONNECT v3 update. Safe to run more than once.
-- Supabase > SQL Editor > paste all > Run.

-- profile details
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists avatar text;
alter table public.profiles add column if not exists campus text;
alter table public.profiles add column if not exists dept text;

-- remove the static sample hostels (landlords post their own now)
delete from public.items where kind = 'stay' and owner_id is null and (title like '%(sample)' or landlord_name = 'Sample landlord');

-- landlords can delete their own unpaid drafts
drop policy if exists p_items_del on public.items;
create policy p_items_del on public.items for delete
  using (public.is_admin() or (owner_id = auth.uid() and coalesce(paid, false) = false));

-- ratings and reviews
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  reviewer_name text,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz default now(),
  unique (seller_id, reviewer_id)
);
alter table public.reviews enable row level security;
drop policy if exists p_rev_sel on public.reviews;
drop policy if exists p_rev_ins on public.reviews;
drop policy if exists p_rev_upd on public.reviews;
drop policy if exists p_rev_del on public.reviews;
create policy p_rev_sel on public.reviews for select to authenticated using (true);
create policy p_rev_ins on public.reviews for insert to authenticated with check (reviewer_id = auth.uid() and seller_id <> auth.uid());
create policy p_rev_upd on public.reviews for update to authenticated using (reviewer_id = auth.uid());
create policy p_rev_del on public.reviews for delete to authenticated using (reviewer_id = auth.uid() or public.is_admin());

-- public profile (no phone, no email)
create or replace function public.public_profile(uid uuid) returns json
language sql security definer set search_path = public stable as $$
  select json_build_object(
    'id', p.id, 'full_name', p.full_name, 'bio', p.bio, 'avatar', p.avatar, 'campus', p.campus, 'dept', p.dept, 'created_at', p.created_at,
    'rating', (select round(avg(rating)::numeric, 1) from public.reviews where seller_id = p.id),
    'reviews', (select count(*) from public.reviews where seller_id = p.id),
    'posts', (select count(*) from public.listings where seller_id = p.id and active)
           + (select count(*) from public.items where owner_id = p.id and kind = 'stay' and active))
  from public.profiles p where p.id = uid
$$;
grant execute on function public.public_profile(uuid) to authenticated;

-- delete my account
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- question generator
create table if not exists public.quiz_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_ref text unique not null,
  title text, qtype text, count int,
  status text not null default 'pending',
  questions jsonb, error text,
  created_at timestamptz default now()
);
alter table public.quiz_sets enable row level security;
drop policy if exists p_quiz_sel on public.quiz_sets;
create policy p_quiz_sel on public.quiz_sets for select using (user_id = auth.uid() or public.is_admin());

insert into storage.buckets (id, name, public) values ('quizpdf', 'quizpdf', false) on conflict (id) do nothing;
drop policy if exists s_qp_ins on storage.objects;
create policy s_qp_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'quizpdf' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
