-- ORVYNE customer reviews. Supplied sample entries start as private drafts.
-- Public reads are restricted to reviews approved and published by an admin.

begin;

create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text check (customer_name is null or char_length(btrim(customer_name)) between 1 and 120),
  city text not null check (char_length(btrim(city)) between 1 and 120),
  rating smallint check (rating is null or rating between 1 and 5),
  review_text text not null check (char_length(btrim(review_text)) between 2 and 3000),
  is_approved boolean not null default false,
  is_published boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_reviews_public_created_at_idx
  on public.customer_reviews (created_at desc)
  where is_approved is true and is_published is true;

alter table public.customer_reviews enable row level security;
revoke all on public.customer_reviews from anon;
grant select on public.customer_reviews to anon;
grant select, insert, update, delete on public.customer_reviews to authenticated;

drop policy if exists "orvyne public reads approved published reviews" on public.customer_reviews;
create policy "orvyne public reads approved published reviews"
  on public.customer_reviews for select to anon, authenticated
  using (is_approved is true and is_published is true);

drop policy if exists "orvyne admins manage customer reviews" on public.customer_reviews;
create policy "orvyne admins manage customer reviews"
  on public.customer_reviews for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Names and ratings were not supplied, so those fields remain null until an
-- admin verifies and completes each draft. None of these rows is public.
insert into public.customer_reviews (city, review_text, is_sample)
select samples.city, samples.review_text, true
from (values
  ('Karachi', 'Absolutely loved the necklace! The design is elegant and looks beautiful. The packaging was lovely too.'),
  ('Lahore', 'Really nice experience. The necklace looks just as beautiful as I expected. Loved the simple and classy design.'),
  ('Islamabad', 'MashaAllah, necklace bohat hi khoobsurat hai. Iska design simple aur classy hai, aur pehnne ke baad bohat elegant look deta hai.'),
  ('Faisalabad', 'Mujhe ye necklace bohat pasand aya. Iski finishing achi hai aur pehnne ke baad bohat pyara lagta hai.')
) as samples(city, review_text)
where not exists (
  select 1
  from public.customer_reviews existing
  where existing.is_sample is true
    and existing.city = samples.city
    and existing.review_text = samples.review_text
);

commit;
