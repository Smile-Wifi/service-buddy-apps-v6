-- Service Buddy AI: run once in Supabase > SQL Editor.
create table public.merchants (
  id uuid primary key references auth.users on delete cascade,
  merchant_code bigint generated always as identity (start with 1000) unique,
  business_name text not null default '',
  service_area text not null default '',
  language text not null default 'en' check (language in ('en','fil','ceb')),
  plan text not null default 'basic' check (plan in ('basic','premium')),
  plan_renews_on date,
  photo_url text,
  created_at timestamptz not null default now()
);
create table public.services (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  rate_per_hour numeric(10,2) not null check (rate_per_hour >= 0),
  created_at timestamptz not null default now()
);
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants on delete cascade,
  service_id uuid references public.services on delete set null,
  customer_name text not null,
  status text not null default 'pending' check (status in ('pending','confirmed','declined','completed')),
  scheduled_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
create table public.admin_messages (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants on delete cascade,
  plan text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.merchants enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.reviews enable row level security;
alter table public.admin_messages enable row level security;

create policy "own profile read" on public.merchants for select using (id = auth.uid());
create policy "own profile update" on public.merchants for update using (id = auth.uid());
create policy "own services" on public.services for all using (merchant_id = auth.uid()) with check (merchant_id = auth.uid());
create policy "own bookings read" on public.bookings for select using (merchant_id = auth.uid());
create policy "own bookings update" on public.bookings for update using (merchant_id = auth.uid());
create policy "own reviews read" on public.reviews for select using (merchant_id = auth.uid());
create policy "own messages read" on public.admin_messages for select using (merchant_id = auth.uid());
create policy "own messages insert" on public.admin_messages for insert with check (merchant_id = auth.uid());

-- Merchants may edit only these fields; plan changes happen server-side (billing webhook).
revoke update on public.merchants from authenticated;
grant update (business_name, service_area, language, photo_url) on public.merchants to authenticated;
revoke update on public.bookings from authenticated;
grant update (status) on public.bookings to authenticated;

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.merchants (id, business_name) values (new.id, coalesce(new.raw_user_meta_data->>'business_name',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
