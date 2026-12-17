-- S13a · Host helpers. Additive only (new function, new table; nothing dropped, renamed or tightened).
--   * host_insights(page, month): "How it's going" for one of the caller's own pages, computed on read from her own
--     records (principle 6: every number comes from the database; nothing is stored). SECURITY DEFINER with an owner
--     check (private.my_business raises for anyone else); logged-out callers can't execute it at all.
--     Up to 4 cards per page type: class = students · attendance · trials · fees; food = orders · most ordered ·
--     not marked paid · tiffin subscribers; service / made = jobs or orders · most asked for · not marked paid.
--     The monthly summary (1st–7th) is the same function for last month. No ratings, no other host, no society total.
--   * growth_tip: short tips for hosts, English + Hindi. Seeded as 8 drafts; a host sees a tip only after an admin
--     publishes it. RLS: anyone may read published rows (no personal data); nobody writes directly; admins write
--     through admin_tip_status / admin_tip_save (is_admin(): role + aal2 + fresh code), which write audit_log.

-- ---------------------------------------------------------------------------
-- 1. Insights
-- ---------------------------------------------------------------------------
create or replace function public.host_insights(p_business uuid, p_month date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.business;
  today date := private.india_today();
  this_month date := date_trunc('month', private.india_today())::date;
  m date;
  m_end date;
  prev date;
  prev_end date;
  upto date;
  cards jsonb := '[]'::jsonb;
  has_data boolean := false;
  n1 int;
  n2 int;
  n3 int;
  t_name text;
  t_qty int;
begin
  if (select auth.uid()) is null then raise exception 'signed out' using errcode = '42501'; end if;
  b := private.my_business(p_business);
  m := private.fee_month(p_month);            -- this month back to 12 months ago, else 'bad month'
  m_end := (m + interval '1 month')::date - 1;
  prev := (m - interval '1 month')::date;
  prev_end := m - 1;
  upto := least(today, m_end);                -- "now" for this month, the last day for a past month

  if b.type = 'class' then
    has_data := exists (select 1 from public.enrollment e join public.batch x on x.id = e.batch_id where x.business_id = b.id)
             or exists (select 1 from public.trial_request r where r.business_id = b.id);
    -- Students (trials not counted): on `upto` vs on the 1st of the month.
    select count(*) filter (where e.joined_on <= upto and (e.left_on is null or e.left_on > upto)),
           count(*) filter (where e.joined_on <= m and (e.left_on is null or e.left_on > m))
      into n1, n2
      from public.enrollment e join public.batch x on x.id = e.batch_id
     where x.business_id = b.id and e.status <> 'trial';
    cards := cards || jsonb_build_object('key', 'students', 'value', n1, 'prev', n2);
    -- Attendance this month: present ÷ marked.
    select count(*) filter (where a.status = 'present'), count(*)
      into n1, n2
      from public.attendance a join public.batch x on x.id = a.batch_id
     where x.business_id = b.id and a.session_date between m and upto;
    cards := cards || jsonb_build_object('key', 'attendance', 'value', n1, 'base', n2);
    -- Free trials asked for this month (not cancelled by the asker) → how many joined.
    select count(*), count(*) filter (where r.status = 'enrolled')
      into n1, n2
      from public.trial_request r
     where r.business_id = b.id and r.status <> 'cancelled'
       and (r.created_at at time zone 'Asia/Kolkata')::date between m and m_end;
    cards := cards || jsonb_build_object('key', 'trials', 'value', n1, 'joined', n2);
    -- Fees for the month (₹): collected = dues she marked paid; due = every due row not waived, plus the month's fee
    -- of enrolments the Fees screen hasn't turned into a row yet (the same private.fee_for the Fees screen uses).
    select coalesce(sum(d.amount) filter (where d.status = 'paid'), 0), coalesce(sum(d.amount) filter (where d.status <> 'waived'), 0)
      into n1, n2
      from public.due d where d.business_id = b.id and d.period = m;
    select coalesce(sum(f.amount), 0) into n3
      from public.enrollment e
      join public.batch x on x.id = e.batch_id
      join public.student s on s.id = e.student_id
      cross join lateral private.fee_for(e.id, m) f
     where x.business_id = b.id and s.purged_at is null
       and not exists (select 1 from public.due d where d.enrollment_id = e.id and d.period = m);
    if n2 + n3 > 0 or n1 > 0 then
      cards := cards || jsonb_build_object('key', 'fees', 'value', n1, 'base', n2 + n3);
    end if;

  elsif b.type = 'food' then
    has_data := exists (select 1 from public.food_order o where o.business_id = b.id)
             or exists (select 1 from public.tiffin_subscriber s where s.business_id = b.id);
    -- Orders with pickup this month (so far, pre-orders included) vs the whole of last month.
    select count(*) filter (where o.pickup_on between m and m_end), count(*) filter (where o.pickup_on between prev and prev_end)
      into n1, n2
      from public.food_order o where o.business_id = b.id and o.pickup_on between prev and m_end;
    cards := cards || jsonb_build_object('key', 'orders', 'value', n1, 'prev', n2);
    -- Most ordered item this month (by quantity; ties by name).
    select l.item_name, sum(l.qty)::int into t_name, t_qty
      from public.food_order_line l join public.food_order o on o.id = l.order_id
     where o.business_id = b.id and o.pickup_on between m and m_end
     group by l.item_name order by sum(l.qty) desc, l.item_name limit 1;
    if t_name is not null then cards := cards || jsonb_build_object('key', 'top', 'item', t_name, 'value', t_qty); end if;
    -- Not marked paid: this month's orders already picked up (pickup on or before today), in paise.
    select count(distinct o.id), coalesce(sum(l.price_paise * l.qty), 0)
      into n1, n2
      from public.food_order o join public.food_order_line l on l.order_id = o.id
     where o.business_id = b.id and o.paid_at is null and o.pickup_on between m and upto;
    cards := cards || jsonb_build_object('key', 'unpaid', 'value', n2, 'count', n1);
    -- Tiffin subscribers on `upto` (only when she runs a tiffin plan).
    if exists (select 1 from public.tiffin_plan p where p.business_id = b.id) then
      select count(*) into n1 from public.tiffin_subscriber s
       where s.business_id = b.id and s.start_on <= upto and (s.ends_on is null or s.ends_on >= upto);
      cards := cards || jsonb_build_object('key', 'tiffin', 'value', n1);
    end if;

  elsif b.type in ('service', 'made') then
    has_data := exists (select 1 from public.catalog_job j where j.business_id = b.id);
    select count(*) filter (where j.job_on between m and m_end), count(*) filter (where j.job_on between prev and prev_end)
      into n1, n2
      from public.catalog_job j where j.business_id = b.id and j.job_on between prev and m_end;
    cards := cards || jsonb_build_object('key', 'jobs', 'value', n1, 'prev', n2);
    select l.item_name, sum(l.qty)::int into t_name, t_qty
      from public.catalog_job_line l join public.catalog_job j on j.id = l.job_id
     where j.business_id = b.id and j.job_on between m and m_end
     group by l.item_name order by sum(l.qty) desc, l.item_name limit 1;
    if t_name is not null then cards := cards || jsonb_build_object('key', 'top', 'item', t_name, 'value', t_qty); end if;
    select count(distinct j.id), coalesce(sum(l.price_paise * l.qty), 0)
      into n1, n2
      from public.catalog_job j join public.catalog_job_line l on l.job_id = j.id
     where j.business_id = b.id and j.paid_at is null and j.job_on between m and upto;
    cards := cards || jsonb_build_object('key', 'unpaid', 'value', n2, 'count', n1);
  end if;

  return jsonb_build_object('type', b.type, 'month', m, 'prev', prev, 'upto', upto, 'empty', not has_data,
                            'cards', case when has_data then cards else '[]'::jsonb end);
end;
$$;
revoke execute on function public.host_insights(uuid, date) from public, anon;
grant execute on function public.host_insights(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Growth tips
-- ---------------------------------------------------------------------------
create table public.growth_tip (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  title_en text not null check (char_length(btrim(title_en)) between 3 and 80),
  body_en text not null check (char_length(btrim(body_en)) between 3 and 400),
  title_hi text not null check (char_length(btrim(title_hi)) between 3 and 80),
  body_hi text not null check (char_length(btrim(body_hi)) between 3 and 400),
  status text not null default 'draft' check (status in ('draft', 'published')),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
alter table public.growth_tip enable row level security;
revoke all on public.growth_tip from public, anon, authenticated, service_role;
grant select (slug, title_en, body_en, title_hi, body_hi, sort, status) on public.growth_tip to anon, authenticated;
create policy "anyone reads published tips" on public.growth_tip for select to anon, authenticated using (status = 'published');

create or replace function public.admin_tips()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('slug', g.slug, 'title_en', g.title_en, 'body_en', g.body_en, 'title_hi', g.title_hi,
                                        'body_hi', g.body_hi, 'status', g.status, 'updated_at', g.updated_at,
                                        'published_at', g.published_at)
                     order by g.sort, g.slug)
      from public.growth_tip g), '[]'::jsonb);
end;
$$;
revoke execute on function public.admin_tips() from public, anon;
grant execute on function public.admin_tips() to authenticated;

create or replace function public.admin_tip_status(p_slug text, p_publish boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.growth_tip
     set status = case when p_publish then 'published' else 'draft' end,
         published_at = case when p_publish then coalesce(published_at, now()) else null end,
         updated_at = now()
   where slug = p_slug and status <> case when p_publish then 'published' else 'draft' end
  returning id into v_id;
  if v_id is null then return; end if;
  perform private.audit((select auth.uid()), case when p_publish then 'tip.published' else 'tip.unpublished' end, 'tip:' || v_id);
end;
$$;
revoke execute on function public.admin_tip_status(text, boolean) from public, anon;
grant execute on function public.admin_tip_status(text, boolean) to authenticated;

create or replace function public.admin_tip_save(p_slug text, p_title_en text, p_body_en text, p_title_hi text, p_body_hi text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.growth_tip
     set title_en = btrim(p_title_en), body_en = btrim(p_body_en), title_hi = btrim(p_title_hi), body_hi = btrim(p_body_hi),
         updated_at = now()
   where slug = p_slug
  returning id into v_id;
  if v_id is null then raise exception 'no such tip' using errcode = 'P0002'; end if;
  perform private.audit((select auth.uid()), 'tip.edited', 'tip:' || v_id);
end;
$$;
revoke execute on function public.admin_tip_save(text, text, text, text, text) from public, anon;
grant execute on function public.admin_tip_save(text, text, text, text, text) to authenticated;

-- 8 drafts (Q5): practical habits only. No statistics, no "hosts who do X earn Y", no quotes. Aditya publishes.
insert into public.growth_tip (slug, sort, title_en, body_en, title_hi, body_hi) values
  ('share-after-first', 10,
   'Share your page after your first class',
   'Once the first class or order has gone well, share your page link in your tower''s WhatsApp group. Neighbours trust what they can see is already running.',
   'पहली क्लास के बाद अपना पेज शेयर करें',
   'पहली क्लास या ऑर्डर अच्छे से हो जाए, तो अपने टावर के WhatsApp ग्रुप में पेज का लिंक शेयर करें। जो चीज़ चल रही दिखती है, उस पर पड़ोसी भरोसा करते हैं।'),
  ('reply-within-a-day', 20,
   'Reply to a trial or order within a day',
   'A quick yes or no, even "not this week", keeps a neighbour from going elsewhere. Your Today screen shows what is waiting.',
   'ट्रायल या ऑर्डर का जवाब एक दिन में दें',
   'जल्दी हाँ या ना, चाहे "इस हफ़्ते नहीं" ही हो, पड़ोसी को कहीं और जाने से रोकता है। Today स्क्रीन पर दिखता है कि क्या बाकी है।'),
  ('mark-same-day', 30,
   'Mark attendance the same day',
   'Marking right after class takes a minute and keeps your fees and your monthly numbers right. Parents also see it on their side.',
   'अटेंडेंस उसी दिन लगाएँ',
   'क्लास के तुरंत बाद लगाने में एक मिनट लगता है, और फ़ीस व महीने के नंबर सही रहते हैं। पेरेंट्स को भी अपनी तरफ़ दिखता है।'),
  ('send-monthly-summary', 40,
   'Send a short monthly note',
   'In the first week of the month, copy your summary and send it to parents or regular customers. A short thank-you keeps them coming back.',
   'हर महीने एक छोटा नोट भेजें',
   'महीने के पहले हफ़्ते में अपना summary कॉपी करके पेरेंट्स या रेगुलर ग्राहकों को भेजें। एक छोटा सा धन्यवाद उन्हें जोड़े रखता है।'),
  ('clear-photo', 50,
   'Use one clear, bright photo',
   'Take it in daylight, near a window, showing the work or the food. No children''s faces. One good photo says more than five dark ones.',
   'एक साफ़, रोशन फ़ोटो लगाएँ',
   'दिन की रोशनी में, खिड़की के पास, काम या खाने की फ़ोटो लें। बच्चों के चेहरे नहीं। एक अच्छी फ़ोटो पाँच धुँधली फ़ोटो से बेहतर है।'),
  ('say-the-when', 60,
   'Say exactly when',
   'Write days and times, like "Mon, Wed · 5–6 PM", or "order by 8 PM for next day". Clear times mean fewer messages asking.',
   'साफ़ लिखें कि कब',
   'दिन और समय लिखें, जैसे "सोम, बुध · शाम 5–6" या "अगले दिन के लिए रात 8 बजे तक ऑर्डर"। साफ़ समय से पूछने वाले मैसेज कम आते हैं।'),
  ('mark-paid-promptly', 70,
   'Mark paid when the money comes',
   'Tap Paid as soon as UPI or cash arrives. Then your Payments list only shows who really still owes, and reminders go to the right people.',
   'पैसा आते ही "पेमेंट मिल गई" लगाएँ',
   'UPI या कैश आते ही Paid दबाएँ। तब Payments लिस्ट में सिर्फ़ वही दिखेंगे जिनका सच में बाकी है, और रिमाइंडर सही लोगों को जाएगा।'),
  ('price-with-your-time', 80,
   'Count your time in your price',
   'Add up materials, your hours and costs like electricity. "Help me set a price" next to the price box does the sum for you.',
   'दाम में अपना समय भी जोड़ें',
   'सामान, अपने घंटे और बिजली जैसे खर्च जोड़ें। दाम वाले बॉक्स के पास "दाम तय करने में मदद" यह हिसाब कर देता है।');
