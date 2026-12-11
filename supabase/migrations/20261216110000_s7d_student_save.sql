-- S7d · One Save on the student screen (Aditya, 11 Dec 2026).
--
-- student_save(p_enrollment, p_changes) applies only the parts of a student that changed, all-or-nothing:
--   * it reuses the existing one-part functions (enrollment_set_status, enrollment_set_joined, enrollment_days_set,
--     enrollment_set_discount, student_update) so every check stays in one place: ownership (private.my_enrollment),
--     joining date vs saved marks, capacity, discount bounds, names, age band, archived batch, removed student;
--   * a refused part (an error, or a "marks"/"over" answer) undoes every part already applied in this call;
--   * "marks" and "over" come back as answers (like before) so the screen can show them; "over" can be confirmed
--     with p_allow_over and saved again;
--   * audit rows: the same as before. The one-part functions write none (a host editing her own student is not an
--     admin action), so neither does this.
--
-- p_changes keys (each optional; a missing key = that part is not touched):
--   status    text      'trial' | 'active' | 'left'
--   joined_on text      ISO date
--   days      int[]     the student's days (from today, India)
--   discount  object    { pct: int|null, off: int|null, reason: text|null }
--   details   object    { parent_name: text, child_first_name: text, age_band: text }
--
-- Order: moving to Left is applied last (days can't change on a student who has left, and a joining date is checked
-- against the leaving date); any other status is applied first (Left → Active clears the leaving date first).

create or replace function public.student_save(p_enrollment uuid, p_changes jsonb, p_allow_over boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollment := private.my_enrollment(p_enrollment);
  c jsonb := coalesce(p_changes, '{}'::jsonb);
  st text;
  r jsonb;
  dd int[];
  disc jsonb;
  det jsonb;
  answer jsonb;
begin
  if jsonb_typeof(c) <> 'object' then raise exception 'bad changes' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_object_keys(c) k where k not in ('status', 'joined_on', 'days', 'discount', 'details')) then
    raise exception 'unknown part' using errcode = '22023';
  end if;
  if c ? 'status' then
    if jsonb_typeof(c -> 'status') <> 'string' then raise exception 'bad status' using errcode = '22023'; end if;
    st := c ->> 'status';
  end if;
  if c ? 'days' then
    if jsonb_typeof(c -> 'days') <> 'array' then raise exception 'bad days' using errcode = '22023'; end if;
    select array_agg(v::int) into dd from jsonb_array_elements_text(c -> 'days') v;
  end if;
  if c ? 'discount' then
    disc := c -> 'discount';
    if jsonb_typeof(disc) <> 'object' then raise exception 'bad discount' using errcode = '22023'; end if;
  end if;
  if c ? 'details' then
    det := c -> 'details';
    if jsonb_typeof(det) <> 'object' then raise exception 'bad details' using errcode = '22023'; end if;
  end if;

  begin
    if st is not null and st <> 'left' then
      perform public.enrollment_set_status(e.id, st);
    end if;
    if c ? 'joined_on' then
      r := public.enrollment_set_joined(e.id, (c ->> 'joined_on')::date);
      if not (r ->> 'ok')::boolean then
        answer := r;
        raise exception 'refused' using errcode = 'P0006';
      end if;
    end if;
    if c ? 'days' then
      r := public.enrollment_days_set(e.id, dd, p_allow_over is true);
      if not (r ->> 'ok')::boolean then
        answer := r;
        raise exception 'refused' using errcode = 'P0006';
      end if;
    end if;
    if c ? 'discount' then
      perform public.enrollment_set_discount(e.id, (disc ->> 'pct')::int, (disc ->> 'off')::int, disc ->> 'reason');
    end if;
    if c ? 'details' then
      perform public.student_update(e.student_id, det ->> 'parent_name', det ->> 'child_first_name', det ->> 'age_band');
    end if;
    if st = 'left' then
      perform public.enrollment_set_status(e.id, st);
    end if;
  exception when sqlstate 'P0006' then
    -- Everything applied above in this block is rolled back; the screen gets the same answer as before.
    return answer;
  end;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.student_save(uuid, jsonb, boolean) from public, anon;
grant execute on function public.student_save(uuid, jsonb, boolean) to authenticated;
