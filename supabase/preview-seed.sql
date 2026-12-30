-- S-INFRA · Fake data for the PREVIEW database only (never Production; db-push.yml runs this only for seg/** pushes,
-- against the preview project). Towers A1–A6 and B1–B24 come from the migrations. This adds 4 SAMPLE hosts with
-- live pages and one batch each, so a preview shows a working Home feed. Every name says SAMPLE; addresses are
-- @example.invalid (they can't receive mail, so nobody can sign in as them). Safe to run again: it does nothing
-- once the SAMPLE hosts exist.
do $$
declare
  h record;
  uid uuid;
  bid uuid;
begin
  -- R5a: never into the live app's database, whatever a secret points at. There people sign in by mobile or Google.
  if exists (select 1 from auth.identities where provider <> 'email') then
    raise exception 'Somebody signed in here by mobile or Google: this is not the preview database. Nothing was added.';
  end if;
  if exists (select 1 from auth.users where email like 'sample-host-%@example.invalid') then
    raise notice 'SAMPLE data already there; nothing to do.';
    return;
  end if;

  for h in
    select * from (values
      (1, 'SAMPLE Priya', 'A3', 'class', 'dance', 'SAMPLE · Kathak for kids', '5-7', 3, '16:00', '17:00', 1500),
      (2, 'SAMPLE Rohan', 'B2', 'class', 'chess', 'SAMPLE · Chess club', '8-10', 6, '10:00', '11:00', 1200),
      (3, 'SAMPLE Meera', 'B14', 'class', 'art_craft', 'SAMPLE · Art and craft', '5-7', 2, '17:00', '18:00', 1000),
      (4, 'SAMPLE Kabir', 'A1', 'class', 'abacus', 'SAMPLE · Abacus maths', '8-10', 7, '11:00', '12:00', 1800)
    ) v(n, full_name, tower, type, category, name, band, day_no, start_t, end_t, fee)
  loop
    insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            format('sample-host-%s@example.invalid', h.n), now(), now(), now())
    returning id into uid;

    update public.profile
       set full_name = h.full_name, tower_id = (select id from public.tower where code = h.tower),
           roles = '{resident,host}', is_adult_declared = true
     where id = uid;

    insert into public.consent (profile_id, purpose, granted, text_version, locale)
    select uid, c.purpose, true, 'pilot-1', 'en' from (values ('adult_declaration'), ('terms_privacy')) c(purpose);

    insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio,
                                 host_states, host_states_at, status, published_at)
    values (uid, h.type, h.category, h.name, 'tower', (select id from public.tower where code = h.tower),
            array[h.band], 'SAMPLE page for preview testing only. Not a real class or a real person.',
            '{smoke_free}', now(), 'live', now())
    returning id into bid;

    insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
    values (bid, split_part(h.name, '· ', 2), array[h.day_no], h.start_t, h.end_t, h.band, 10, h.fee, 'monthly');
  end loop;
end $$;
