# Service Buddy AI

Mobile-first services marketplace for the Philippines (Customer + Merchant + Admin).

## Merchant Dashboard (rebuilt)

The merchant app at `/merchant/` now uses the **exact same UI** from your design file (`merchant.html`):

- Gradient header + welcome card with avatar
- Category swipe grid
- Recent bookings + full Bookings view with Accept/Decline
- Services list + add form
- Inbox / Profile / AI Marketing / Reviews / Subscription / Settings / Contact Admin
- Bottom tab bar + side drawer
- Dark mode support (CSS)
- Toast notifications
- Photo sheet (UI ready)

All mock data has been replaced with live Supabase calls (auth, merchants, services, bookings, payments, reviews, admin_messages).

### What is live vs placeholder

| Feature | Status |
|---------|--------|
| Login / Signup | Live |
| GCash onboarding + admin approval | Live |
| Services CRUD | Live |
| Bookings list + Accept / Decline | Live |
| Profile stats + plan | Live |
| Contact Admin messages | Live |
| Reviews (read) | Live |
| AI Marketing | UI present (Premium gate) – generation still local/placeholder |
| Inbox / Chat | UI present – real messaging not yet wired |
| Photo upload | UI present – stores locally for now |

## Setup

1. **Supabase** – run in order:
   - `supabase/schema.sql`
   - `supabase/002_customer.sql`
   - `supabase/003_admin_approval.sql`
   - `supabase/005_categories_50.sql` (50 categories)

2. Create first admin:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

3. **Env** – copy `.env.example` → `.env.local` and fill:
   ```
   SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   ```

4. **Local**
   ```bash
   npm install
   npm run dev
   ```

5. **Vercel** – set the same two env vars, Framework: Other, Output: `public`.

## URLs

- Customer: `/`
- Merchant: `/merchant/`
- Admin: `/admin/`
