-- S-RLS Part 2 · one permissive SELECT policy per table and role (Supabase advisor: "multiple permissive policies").
-- Who can see what does not change: each merged policy is the two old conditions joined with OR, unchanged
-- (helpers still wrapped in (select …)). Proven by supabase/tests/database/rls_merge_equivalence.test.sql, which
-- passed on the old two-policy setup and passes unchanged on this one.
-- Not additive (drop + create): approved by Aditya for these 11 tables only (S-RLS Q1, 19 Dec 2026).
-- Everything runs inside ONE statement (a DO block), so it is atomic on its own: there is never a moment with no
-- policy, whatever transaction the migration runner uses.
do $migration$
begin
  -- ---------- Owner host + linked parent / subscriber (8 tables, signed-in only) ----------
  drop policy "owner reads own attendance" on public.attendance;
  drop policy "parent reads own child's attendance" on public.attendance;
  create policy "owner or parent reads attendance" on public.attendance for select to authenticated
    using ((select public.roster_i_own_batch(attendance.batch_id)) or (select public.roster_my_student(attendance.student_id)));

  drop policy "owner reads own batches" on public.batch;
  drop policy "parent reads her child's batches" on public.batch;
  create policy "owner or parent reads batches" on public.batch for select to authenticated
    using ((select public.roster_i_own_business(batch.business_id)) or (select public.roster_my_child_in_batch(batch.id)));

  drop policy "owner reads own enrollments" on public.enrollment;
  drop policy "parent reads own enrollments" on public.enrollment;
  create policy "owner or parent reads enrollments" on public.enrollment for select to authenticated
    using ((select public.roster_i_own_batch(enrollment.batch_id)) or (select public.roster_my_student(enrollment.student_id)));

  drop policy "owner reads own students' days" on public.enrollment_days;
  drop policy "parent reads own child's days" on public.enrollment_days;
  create policy "owner or parent reads enrollment days" on public.enrollment_days for select to authenticated
    using ((select public.roster_i_own_enrollment(enrollment_days.enrollment_id))
           or (select public.roster_my_enrollment(enrollment_days.enrollment_id)));

  drop policy "owner reads own students" on public.student;
  drop policy "parent reads own student rows" on public.student;
  create policy "owner or parent reads students" on public.student for select to authenticated
    using ((select public.roster_i_own_business(student.business_id)) or (student.parent_profile_id = (select auth.uid())));

  drop policy "owner reads notices" on public.tiffin_notice;
  drop policy "subscriber reads own notices" on public.tiffin_notice;
  create policy "owner or subscriber reads notices" on public.tiffin_notice for select to authenticated
    using (exists (select 1 from public.business b where b.id = tiffin_notice.business_id and b.owner_id = (select auth.uid()))
           or exists (select 1 from public.tiffin_subscriber s
                       where s.id = tiffin_notice.subscriber_id and s.linked_profile_id = (select auth.uid())));

  drop policy "owner reads plans" on public.tiffin_plan;
  drop policy "subscriber reads own plan" on public.tiffin_plan;
  create policy "owner or subscriber reads plans" on public.tiffin_plan for select to authenticated
    using (exists (select 1 from public.business b where b.id = tiffin_plan.business_id and b.owner_id = (select auth.uid()))
           or exists (select 1 from public.tiffin_subscriber s
                       where s.plan_id = tiffin_plan.id and s.linked_profile_id = (select auth.uid())));

  drop policy "owner reads subscribers" on public.tiffin_subscriber;
  drop policy "subscriber reads own row" on public.tiffin_subscriber;
  create policy "owner or subscriber reads subscribers" on public.tiffin_subscriber for select to authenticated
    using (exists (select 1 from public.business b where b.id = tiffin_subscriber.business_id and b.owner_id = (select auth.uid()))
           or tiffin_subscriber.linked_profile_id = (select auth.uid()));

  -- ---------- Owner + "anyone reads live pages" (3 tables) ----------
  -- Logged out (anon) keeps exactly today's public condition; signed-in gets one policy: owner OR the same public condition.
  drop policy "owner reads own items" on public.catalog_item;
  drop policy "public reads on items of live pages" on public.catalog_item;
  create policy "logged-out reads items of live pages" on public.catalog_item for select to anon
    using (catalog_item.is_on and public.business_is_live(catalog_item.business_id));
  create policy "owner or anyone reads items of live pages" on public.catalog_item for select to authenticated
    using (exists (select 1 from public.business b where b.id = catalog_item.business_id and b.owner_id = (select auth.uid()))
           or (catalog_item.is_on and public.business_is_live(catalog_item.business_id)));

  drop policy "owner reads own drops" on public.menu_drop;
  drop policy "public reads published drops of live pages" on public.menu_drop;
  create policy "logged-out reads published drops of live pages" on public.menu_drop for select to anon
    using (menu_drop.published_at is not null and menu_drop.ended_at is null and public.business_is_live(menu_drop.business_id));
  create policy "owner or anyone reads published drops of live pages" on public.menu_drop for select to authenticated
    using (exists (select 1 from public.business b where b.id = menu_drop.business_id and b.owner_id = (select auth.uid()))
           or (menu_drop.published_at is not null and menu_drop.ended_at is null and public.business_is_live(menu_drop.business_id)));

  drop policy "owner reads own items" on public.menu_item;
  drop policy "public reads on items of live pages" on public.menu_item;
  create policy "logged-out reads items of live pages" on public.menu_item for select to anon
    using (menu_item.is_on and public.business_is_live(menu_item.business_id));
  create policy "owner or anyone reads items of live pages" on public.menu_item for select to authenticated
    using (exists (select 1 from public.business b where b.id = menu_item.business_id and b.owner_id = (select auth.uid()))
           or (menu_item.is_on and public.business_is_live(menu_item.business_id)));
end
$migration$;
