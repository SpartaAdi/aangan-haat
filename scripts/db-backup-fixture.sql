-- S7c · Fake rows for the CI backup test (ci.yml "Backup path"). LOCAL test database only, never Production.
-- Fake accounts (example.invalid addresses), so the dump has auth users, app rows and an audit row to restore.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       format('backup-test-%s@example.invalid', g), now(), now(), now()
from generate_series(1, 3) g;

insert into public.consent (profile_id, purpose, granted, text_version, locale)
select p.id, c.purpose, true, 'pilot-1', 'en'
from public.profile p
join auth.users u on u.id = p.id and u.email like 'backup-test-%@example.invalid'
cross join (values ('adult_declaration'), ('terms_privacy')) c(purpose);

insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio)
select p.id, 'class', 'dance', 'Backup test class', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Fake page for the backup test.'
from public.profile p join auth.users u on u.id = p.id
where u.email = 'backup-test-1@example.invalid';
