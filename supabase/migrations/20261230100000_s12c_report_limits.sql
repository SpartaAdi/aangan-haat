-- S12c Part A · Child-safety report limits (F4, Aditya 21 Dec 2026). Additive only.
-- Keeps S12a: signed in, one report per page, 5 a day (all reasons), child safety pauses a live page at once unless
-- that PAGE had 2 automatic pauses resumed with no finding in 30 days (page_hold). Adds:
--   · 2 child-safety reports a day per account (rolling 24 h) → result 'limit_child', nothing filed, page untouched.
--   · Reporter hold: an account with 2 child-safety reports closed with no finding (Resumed or No action, Q3) in the
--     last 30 days still files, still gets the 6-hour clock, but its report does not pause (pause_skipped =
--     'reporter_hold'). The reporter is never told: the result is the same {result: ok, paused: false} as a page hold.
--   · admin_page_reports_v2(): + pause_skipped, + overdue. The old list keeps its shape (a new column would need a
--     DROP), and loses execute for everyone, as S12b did with the aliases.

alter table public.page_report
  add column pause_skipped text check (pause_skipped in ('page_hold', 'reporter_hold'));
comment on column public.page_report.pause_skipped is
  'S12c: why a child-safety report on a live page did not pause it. Admin only (the table has no policies); never in the reporter''s or host''s data.';

-- Same signature and return type as S12a. Returns {result: ok|already|limit|limit_child|own|gone, ref, paused}.
create or replace function public.page_report_open(p_code text, p_reason text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  b public.business;
  clean text := nullif(regexp_replace(btrim(coalesce(p_note, '')), '\s+', ' ', 'g'), '');
  r public.page_report;
  skipped text;
  paused boolean := false;
begin
  if uid is null then raise exception 'signed out' using errcode = '42501'; end if;
  if coalesce(p_reason, '') not in ('child_safety', 'misleading', 'food_safety', 'other') then raise exception 'bad reason' using errcode = '22023'; end if;
  if clean is not null and char_length(clean) > 300 then raise exception 'too long' using errcode = '22023'; end if;
  select * into b from public.business x where x.page_code = p_code and x.status in ('live', 'paused') for update;
  if not found then return jsonb_build_object('result', 'gone'); end if;
  if b.owner_id = uid then return jsonb_build_object('result', 'own'); end if;
  select * into r from public.page_report x where x.business_id = b.id and x.reporter_id = uid;
  if found then return jsonb_build_object('result', 'already', 'ref', r.ref); end if;
  if (select count(*) from public.page_report x where x.reporter_id = uid and x.created_at > now() - interval '1 day') >= 5 then
    return jsonb_build_object('result', 'limit');
  end if;
  -- S12c: 2 child-safety reports a day per account. Nothing is filed and the page is not touched.
  if p_reason = 'child_safety' and (select count(*) from public.page_report x
       where x.reporter_id = uid and x.reason = 'child_safety' and x.created_at > now() - interval '1 day') >= 2 then
    return jsonb_build_object('result', 'limit_child');
  end if;
  -- The S9 scrubber takes phone numbers, flat numbers and e-mail addresses out before anything is stored.
  if clean is not null then clean := nullif(left(private.demand_scrub(clean), 300), ''); end if;
  if p_reason = 'child_safety' and b.status = 'live' then
    -- S12a Q4: a page whose last 2 automatic pauses in 30 days were both resumed with no finding waits for Aditya.
    if (select count(*) from public.page_report x
         where x.business_id = b.id and x.auto_paused and x.outcome = 'resumed' and x.created_at > now() - interval '30 days') >= 2 then
      skipped := 'page_hold';
    -- S12c Q3: this account had 2 child-safety reports closed with no finding (Resumed or No action) in 30 days.
    elsif (select count(*) from public.page_report x
            where x.reporter_id = uid and x.reason = 'child_safety' and x.status = 'closed'
              and x.outcome in ('resumed', 'no_action') and x.closed_at > now() - interval '30 days') >= 2 then
      skipped := 'reporter_hold';
    else
      update public.business set status = 'paused', status_reason = 'child_safety', status_note = null, status_at = now() where id = b.id;
      paused := true;
    end if;
  end if;
  insert into public.page_report (business_id, page_name, reporter_id, reason, note, auto_paused, pause_skipped, respond_by)
  values (b.id, b.name, uid, p_reason, clean, paused, skipped,
          now() + case when p_reason = 'child_safety' then interval '6 hours' else interval '24 hours' end)
  returning * into r;
  perform private.audit_user(uid, case when paused then 'page.report_paused' else 'page.reported' end, 'page_report:' || r.id::text,
                             p_reason || coalesce('_' || skipped, ''));  -- e.g. child_safety_reporter_hold (audit reasons are [a-z_])
  perform private.count_event(case when paused then 'page_report_paused' else 'page_reported' end);
  return jsonb_build_object('result', 'ok', 'ref', r.ref, 'paused', paused);
end;
$$;
revoke execute on function public.page_report_open(text, text, text) from public, anon;
grant execute on function public.page_report_open(text, text, text) to authenticated;

-- Admin list v2: as S12a's, plus why a child-safety report did not pause (page_hold / reporter_hold; old rows fall back
-- to the S12a "held" guess) and overdue (open past respond_by). Never the reporter.
create or replace function public.admin_page_reports_v2()
returns table (id uuid, ref int, business_id uuid, page_name text, page_code text, page_status text, reason text, note text,
               auto_paused boolean, status text, outcome text, created_at timestamptz, respond_by timestamptz, closed_at timestamptz,
               pause_skipped text, overdue boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select r.id, r.ref, r.business_id, coalesce(b.name, r.page_name), b.page_code, b.status, r.reason, r.note, r.auto_paused,
           r.status, r.outcome, r.created_at, r.respond_by, r.closed_at,
           coalesce(r.pause_skipped,
                    case when r.reason = 'child_safety' and r.status = 'open' and not r.auto_paused and b.status = 'live' then 'page_hold' end),
           r.status = 'open' and r.respond_by < now()
      from public.page_report r left join public.business b on b.id = r.business_id
     where r.status = 'open' or r.closed_at > now() - interval '30 days'
     order by r.status = 'open' desc, r.reason = 'child_safety' desc, r.respond_by, r.created_at desc
     limit 300;
end;
$$;
revoke execute on function public.admin_page_reports_v2() from public, anon;
grant execute on function public.admin_page_reports_v2() to authenticated;

-- The app reads v2 from S12c on. The old list stays (no DROP) with no caller.
revoke execute on function public.admin_page_reports() from public, anon, authenticated;
