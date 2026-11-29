-- Run after schema.sql. Adds categories, public provider listings and customer bookings.
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, icon text not null, color text not null, sort int not null default 0
);
alter table public.categories enable row level security;
create policy "public read categories" on public.categories for select using (true);
insert into public.categories (name, icon, color, sort) values
 ('Carpenter','🔨','#ffd3c4',1),('Plumber','🔧','#b9d6fb',2),('Electrician','⚡','#fde58f',3),
 ('Barber','✂️','#ffc2d9',4),('Massage Therapist','💆','#d7c4fb',5),('House Cleaning','🧹','#b8e8a0',6),
 ('Aircon Technician','❄️','#a6e6f2',7),('Painter','🎨','#fde58f',8),('Hair Stylist','💇','#f1bdf8',9);

alter table public.services add column category_id uuid references public.categories on delete set null;
create policy "public read services" on public.services for select using (true);

alter table public.bookings
  add column customer_id uuid references auth.users on delete set null,
  add column customer_phone text, add column address text, add column notes text;
alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings add constraint bookings_status_check check (status in ('pending','confirmed','declined','completed','cancelled'));

create policy "customer insert booking" on public.bookings for insert to authenticated
  with check (customer_id = auth.uid() and status = 'pending'
    and exists (select 1 from public.services s where s.id = service_id and s.merchant_id = bookings.merchant_id));
create policy "customer read own bookings" on public.bookings for select using (customer_id = auth.uid());
create policy "customer cancel own booking" on public.bookings for update
  using (customer_id = auth.uid()) with check (customer_id = auth.uid() and status = 'cancelled');

-- Public, safe-to-show provider data (no email, no plan, no merchant code).
create view public.provider_listings as
select s.id as service_id, s.name as service_name, s.rate_per_hour, s.category_id,
       m.id as merchant_id, m.business_name, m.service_area, m.photo_url,
       (select round(avg(r.rating)::numeric, 1) from public.reviews r where r.merchant_id = m.id) as avg_rating,
       (select count(*) from public.reviews r where r.merchant_id = m.id) as review_count
from public.services s join public.merchants m on m.id = s.merchant_id;
grant select on public.provider_listings to anon, authenticated;

-- Only merchant signups get a merchant row; customers are plain auth users.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data->>'role' = 'merchant' then
    insert into public.merchants (id, business_name) values (new.id, coalesce(new.raw_user_meta_data->>'business_name',''));
  end if;
  return new;
end $$;
