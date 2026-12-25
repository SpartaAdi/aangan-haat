import { randomMobile } from "./helpers";
import { addDays, istToday, q, sql, uuid } from "./phone-helpers";

/** Redesign R2b · the set-up shared by r2b-fees.spec.ts and r2b-card.spec.ts: pages, batches, students, orders, tiffin. */
export const TODAY = istToday();
export const MONTH = `${TODAY.slice(0, 7)}-01`;
/** The first of the month before. */
export const BEFORE = `${addDays(MONTH, -1).slice(0, 7)}-01`;
export const NAMES = ["Aarav", "Aanya", "Diya", "Ishaan", "Kabir", "Myra", "Reyansh", "Saanvi", "Tara", "Vihaan", "Zoya", "Advik"];
const EVERY = "{1,2,3,4,5,6,7}";
const tower = (code: string) => `(select id from public.tower where code = '${code}')`;

export const newPage = (owner: string, type: "class" | "food" | "service" | "made", category: string, name: string, upi: string | null = null) =>
  uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at, upi_id${type === "food" ? ", fssai_no, fssai_status" : ""})
         values ('${owner}', '${type}', '${category}', ${q(name)}, 'tower', ${tower("B2")}, '{everyone}', 'Small groups of five to eight.', 'After 5 PM', now(), 'live', now(), ${upi ? q(upi) : "null"}${type === "food" ? ", '12345678901234', 'checked'" : ""}) returning id`),
  );
export const newBatch = (biz: string, name: string, o: { fee?: number; cap?: number; from?: string; to?: string; days?: string; cycle?: string } = {}) =>
  uuid(
    sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
         values ('${biz}', ${q(name)}, '${o.days ?? EVERY}', '${o.from ?? "17:00"}', '${o.to ?? "18:00"}', '5-7', ${o.cap ?? 14}, ${o.fee ?? 1500}, '${o.cycle ?? "monthly"}') returning id`),
  );
export const newStudent = (biz: string, batch: string, child: string, o: { parent?: string | null; joined?: string; status?: string; profile?: string; phone?: string } = {}) => {
  const phone = o.phone ?? randomMobile();
  const id = uuid(
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
           values ('${biz}', '${phone}', ${o.parent === null ? "null" : q(o.parent ?? `Parent ${child}`)}, ${q(child)}, '5-7', ${o.profile ? `'${o.profile}'` : "null"}, '${o.profile ? "parent_confirmed" : "host_only"}') returning id)
         insert into public.enrollment (batch_id, student_id, joined_on, status) select '${batch}', s.id, '${o.joined ?? addDays(TODAY, -40)}', '${o.status ?? "active"}' from s returning id`),
  );
  return { id, phone };
};
/** A month's fee as the app would have written it. `kept` = while that month ran, so it counts as an earlier month. */
export const newDue = (biz: string, enrollment: string, period: string, amount: number) =>
  uuid(sql(`insert into public.due (business_id, enrollment_id, period, base, amount, status, created_at) values ('${biz}', '${enrollment}', '${period}', ${amount}, ${amount}, 'due', '${period}'::date + interval '10 days') returning id`));
export const newOrder = (biz: string, name: string, item: string, qty: number, paise: number, on: string, paid: string | null = null) => {
  const id = uuid(sql(`insert into public.food_order (business_id, customer_name, tower_id, customer_flat, pickup_on, status, paid_method, paid_at) values ('${biz}', ${q(name)}, ${tower("B4")}, '304', '${on}', 'open', ${paid ? `'${paid}'` : "null"}, ${paid ? "now()" : "null"}) returning id`));
  sql(`insert into public.food_order_line (order_id, item_name, qty, price_paise, sort) values ('${id}', ${q(item)}, ${qty}, ${paise}, 0)`);
  return id;
};
export const newJob = (biz: string, name: string, item: string, qty: number, paise: number, on: string) => {
  const id = uuid(sql(`insert into public.catalog_job (business_id, customer_name, tower_id, job_on, status) values ('${biz}', ${q(name)}, ${tower("B5")}, '${on}', 'open') returning id`));
  sql(`insert into public.catalog_job_line (job_id, item_name, qty, price_paise, sort) values ('${id}', ${q(item)}, ${qty}, ${paise}, 0)`);
  return id;
};
/** A tiffin plan with its customers; the month's dues are made when somebody looks, as in the app. */
export const newTiffin = (biz: string, plan: string, paise: number, people: string[]) => {
  const id = uuid(sql(`insert into public.tiffin_plan (business_id, name, meals_per_day, days, price_paise) values ('${biz}', ${q(plan)}, 1, '{1,2,3,4,5}', ${paise}) returning id`));
  return people.map((n) => uuid(sql(`insert into public.tiffin_subscriber (plan_id, business_id, first_name, tower_id, flat, start_on) values ('${id}', '${biz}', ${q(n)}, ${tower("B7")}, '304', '${MONTH}') returning id`)));
};
/** What the database says about one month: "paid upi 1350". */
export const dueOf = (enrollment: string, period = MONTH) => sql(`select concat_ws(' ', status, paid_method, amount, case when parent_said_at is not null then 'said' end) from public.due where enrollment_id = '${enrollment}' and period = '${period}'`);
