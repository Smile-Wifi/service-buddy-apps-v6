-- Run after 002_customer.sql. Adds admin role, GCash payment proof flow and merchant approval.
create table public.admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.admins enable row level security;  -- no policies: only is_admin() reads it
create function public.is_admin() returns boolean language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- Existing merchants stay approved; new signups start at pending_payment.
alter table public.merchants add column status text not null default 'approved'
  check (status in ('pending_payment','pending_review','approved','rejected'));
alter table public.merchants alter column status set default 'pending_payment';

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants on delete cascade,
  plan text not null check (plan in ('basic','premium')),
  amount numeric(10,2) not null,
  gcash_ref text not null,
  proof_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason text,
  reviewed_by uuid references auth.users,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index payments_ref_unique on public.payments (lower(gcash_ref)) where status <> 'rejected';
alter table public.payments enable row level security;
create policy "read own or admin payments" on public.payments for select using (merchant_id = auth.uid() or public.is_admin());

create table public.app_settings (key text primary key, value text not null default '');
alter table public.app_settings enable row level security;
create policy "public read settings" on public.app_settings for select using (true);
create policy "admin write settings" on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

create policy "admin read merchants" on public.merchants for select using (public.is_admin());
create policy "admin read messages" on public.admin_messages for select using (public.is_admin());

-- Only approved merchants can add services or be listed/booked.
drop policy "own services" on public.services;
create policy "approved merchant adds services" on public.services for insert to authenticated
  with check (merchant_id = auth.uid() and exists (select 1 from public.merchants m where m.id = auth.uid() and m.status = 'approved'));
create policy "own services update" on public.services for update using (merchant_id = auth.uid()) with check (merchant_id = auth.uid());
create policy "own services delete" on public.services for delete using (merchant_id = auth.uid());

create or replace view public.provider_listings as
select s.id as service_id, s.name as service_name, s.rate_per_hour, s.category_id,
       m.id as merchant_id, m.business_name, m.service_area, m.photo_url,
       (select round(avg(r.rating)::numeric, 1) from public.reviews r where r.merchant_id = m.id) as avg_rating,
       (select count(*) from public.reviews r where r.merchant_id = m.id) as review_count
from public.services s join public.merchants m on m.id = s.merchant_id
where m.status = 'approved';

drop policy "customer insert booking" on public.bookings;
create policy "customer insert booking" on public.bookings for insert to authenticated
  with check (customer_id = auth.uid() and status = 'pending'
    and exists (select 1 from public.services s join public.merchants m on m.id = s.merchant_id
                where s.id = service_id and s.merchant_id = bookings.merchant_id and m.status = 'approved'));

-- Merchant submits payment proof (amount is set server-side, never by the client).
create function public.submit_payment(p_plan text, p_ref text, p_proof text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_plan not in ('basic','premium') then raise exception 'Choose a package.'; end if;
  if not exists (select 1 from public.merchants where id = auth.uid() and status in ('pending_payment','rejected')) then
    raise exception 'A payment cannot be submitted right now.'; end if;
  if split_part(p_proof, '/', 1) <> auth.uid()::text then raise exception 'Invalid proof file.'; end if;
  insert into public.payments (merchant_id, plan, amount, gcash_ref, proof_path)
    values (auth.uid(), p_plan, case p_plan when 'basic' then 199 else 399 end, trim(p_ref), p_proof);
  update public.merchants set status = 'pending_review' where id = auth.uid();
end $$;

-- Admin approves or rejects the pending payment, which approves or rejects the merchant.
create function public.review_merchant(p_merchant uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.payments;
begin
  if not public.is_admin() then raise exception 'Not allowed.'; end if;
  select * into v from public.payments where merchant_id = p_merchant and status = 'pending' order by created_at desc limit 1;
  if not found then raise exception 'No pending payment for this merchant.'; end if;
  if p_approve then
    update public.payments set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now() where id = v.id;
    update public.merchants set status = 'approved', plan = v.plan, plan_renews_on = (current_date + interval '1 month')::date where id = p_merchant;
  else
    if coalesce(trim(p_reason), '') = '' then raise exception 'Enter a reason for rejecting.'; end if;
    update public.payments set status = 'rejected', reject_reason = trim(p_reason), reviewed_by = auth.uid(), reviewed_at = now() where id = v.id;
    update public.merchants set status = 'rejected' where id = p_merchant;
  end if;
end $$;

-- Private bucket for GCash screenshots: merchants write to their own folder; admins read all.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg','image/png','image/webp']);
create policy "merchant uploads own proof" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner or admin reads proof" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
