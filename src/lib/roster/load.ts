import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgeBand, FeeCycle } from "./batch-name";
import type { DayTimes, TimesBefore } from "./format";
import { daysOn, indiaToday, seatsLeftPerDay, busiestDay, type DaysPattern } from "@/lib/attendance/rules";

export type BatchRow = {
  id: string;
  name: string;
  days: number[];
  start_time: string;
  end_time: string;
  /** S6d: a different time on some weekdays ({"4": ["18:30","19:30"]}), else null. */
  day_times: DayTimes | null;
  /** R2b: this week's old times while a new weekly time waits for its Monday. */
  times_before: TimesBefore | null;
  /** S7: monthly fee by days a week ({"2": 1000, "3": 1300}), else null. */
  fee_by_days: Record<string, number> | null;
  age_band: AgeBand;
  /** S10d Part F: upper end of the age range, or null. */
  age_band_to: AgeBand | null;
  capacity: number;
  fee_amount: number;
  fee_cycle: FeeCycle;
  active: boolean;
  /** Seats taken = the busiest day's trial + active count (S6a). */
  live: number;
  seats_left: number;
};

export type RosterRow = {
  enrollment_id: string;
  status: "trial" | "active" | "left";
  joined_on: string;
  left_on: string | null;
  discount_pct: number | null;
  discount_off: number | null;
  discount_reason: string | null;
  /** The student's days now (S6a) — a subset of the batch's days. */
  days: number[];
  student: {
    id: string;
    parent_name: string | null;
    parent_phone: string;
    child_first_name: string | null;
    age_band: AgeBand;
    consent_state: "host_only" | "parent_confirmed";
    /** S8: the parent with this number said "Not us" (cleared when the number changes). */
    parent_not_them_at?: string | null;
  };
  invite: "ok" | "used" | "expired" | "revoked" | "locked" | null;
  /** S6b: make-ups this calendar month (India), up to today. */
  makeups_month: number;
};

const BATCH_COLS = "id, name, days, start_time, end_time, day_times, times_before, fee_by_days, age_band, age_band_to, capacity, fee_amount, fee_cycle, active, enrollment(status, enrollment_days(days, effective_from))";

type RawDays = { days: number[]; effective_from: string }[];
type RawBatch = Omit<BatchRow, "live" | "seats_left"> & { enrollment: { status: string; enrollment_days: RawDays }[] };

const patterns = (rows: RawDays | null | undefined): DaysPattern[] => (rows ?? []).map((r) => ({ days: r.days, from: r.effective_from }));
/** Days in force today (India), falling back to the batch's days. Same rule as SQL private.days_on. */
const currentDays = (rows: RawDays | null | undefined, batchDays: number[]): number[] => daysOn(patterns(rows), indiaToday()) ?? batchDays;

/** Seats are counted per day: the busiest day decides (same as SQL seats_left / public_page). */
function withSeats(b: RawBatch): BatchRow {
  const { enrollment, ...rest } = b;
  const students = enrollment.map((e) => ({ status: e.status, days: currentDays(e.enrollment_days, b.days) }));
  return { ...rest, live: busiestDay(students), seats_left: seatsLeftPerDay(b.capacity, students) };
}

/** The host's active batches (RLS: owner only), with live counts. */
export async function loadBatches(supabase: SupabaseClient, businessId: string): Promise<BatchRow[]> {
  const { data } = await supabase.from("batch").select(BATCH_COLS).eq("business_id", businessId).eq("active", true).order("start_time").order("name");
  return ((data ?? []) as unknown as RawBatch[]).map(withSeats);
}

export async function loadBatch(supabase: SupabaseClient, businessId: string, batchId: string): Promise<BatchRow | null> {
  const { data } = await supabase.from("batch").select(BATCH_COLS).eq("business_id", businessId).eq("id", batchId).maybeSingle();
  return data ? withSeats(data as unknown as RawBatch) : null;
}

/** Live (not purged) students of this business: for counts and for the paste preview. */
export async function loadStudentCount(supabase: SupabaseClient, businessId: string): Promise<number> {
  const { count } = await supabase.from("student").select("id", { count: "exact", head: true }).eq("business_id", businessId).is("purged_at", null);
  return count ?? 0;
}

const ROSTER_COLS =
  "id, batch_id, status, joined_on, left_on, discount_pct, discount_off, discount_reason, created_at, enrollment_days(days, effective_from), student:student_id!inner(id, parent_name, parent_phone, child_first_name, age_band, consent_state, purged_at, parent_not_them_at)";
type RawRoster = Omit<RosterRow, "enrollment_id" | "invite" | "student" | "days"> & { id: string; batch_id: string; student: RosterRow["student"]; enrollment_days: RawDays };

function rosterRows(rows: RawRoster[], invites: unknown, makeupRows: unknown, batchDays: (batchId: string) => number[]): RosterRow[] {
  const makeups = new Map<string, number>();
  for (const m of (makeupRows ?? []) as { enrollment_id: string }[]) makeups.set(m.enrollment_id, (makeups.get(m.enrollment_id) ?? 0) + 1);
  const inviteOf = new Map(((invites ?? []) as { student_id: string; state: RosterRow["invite"] }[]).map((i) => [i.student_id, i.state]));
  return rows.map((r) => ({
    enrollment_id: r.id,
    status: r.status,
    joined_on: r.joined_on,
    left_on: r.left_on,
    discount_pct: r.discount_pct,
    discount_off: r.discount_off,
    discount_reason: r.discount_reason,
    days: currentDays(r.enrollment_days, batchDays(r.batch_id)),
    student: r.student,
    invite: inviteOf.get(r.student.id) ?? null,
    makeups_month: makeups.get(r.id) ?? 0,
  }));
}

/** S6b: make-ups this month (owner reads attendance through RLS). */
const makeupsThisMonth = (supabase: SupabaseClient, batchIds: string[]) =>
  supabase.from("attendance").select("enrollment_id").in("batch_id", batchIds).eq("is_makeup", true).gte("session_date", `${indiaToday().slice(0, 7)}-01`).lte("session_date", indiaToday());

/** One batch's roster + who has a live invite link. Purged stubs never come back. */
export async function loadRoster(supabase: SupabaseClient, businessId: string, batchId: string, batchDays: number[]): Promise<RosterRow[]> {
  const [{ data }, { data: invites }, { data: makeups }] = await Promise.all([
    supabase.from("enrollment").select(ROSTER_COLS).eq("batch_id", batchId).is("student.purged_at", null).order("created_at"),
    supabase.rpc("roster_invite_status", { p_business: businessId }),
    makeupsThisMonth(supabase, [batchId]),
  ]);
  return rosterRows((data ?? []) as unknown as RawRoster[], invites, makeups, () => batchDays);
}

/** R2b · one student in one batch, for the student card opened from Fees or Today. null = not hers, or taken back. */
export async function loadRosterRow(supabase: SupabaseClient, enrollmentId: string): Promise<{ batchId: string; student: RosterRow["student"]; row: (businessId: string, batchDays: number[]) => Promise<RosterRow> } | null> {
  const { data } = await supabase.from("enrollment").select(ROSTER_COLS).eq("id", enrollmentId).is("student.purged_at", null).maybeSingle();
  if (!data) return null;
  const raw = data as unknown as RawRoster;
  return {
    batchId: raw.batch_id,
    student: raw.student,
    row: async (businessId, batchDays) => {
      const [{ data: invites }, { data: makeups }] = await Promise.all([supabase.rpc("roster_invite_status", { p_business: businessId }), makeupsThisMonth(supabase, [raw.batch_id])]);
      return rosterRows([raw], invites, makeups, () => batchDays)[0]!;
    },
  };
}

/** R2a · everyone in all active batches of one class page: the Students tab. The same rows as loadRoster, batch by batch. */
export async function loadPageRoster(supabase: SupabaseClient, businessId: string): Promise<{ batches: BatchRow[]; rows: Map<string, RosterRow[]> }> {
  const [batches, { data: invites }] = await Promise.all([loadBatches(supabase, businessId), supabase.rpc("roster_invite_status", { p_business: businessId })]);
  const rows = new Map<string, RosterRow[]>(batches.map((b) => [b.id, []]));
  if (!batches.length) return { batches, rows };
  const ids = batches.map((b) => b.id);
  const [{ data }, { data: makeups }] = await Promise.all([
    supabase.from("enrollment").select(ROSTER_COLS).in("batch_id", ids).is("student.purged_at", null).order("created_at"),
    makeupsThisMonth(supabase, ids),
  ]);
  const raw = (data ?? []) as unknown as RawRoster[];
  const days = new Map(batches.map((b) => [b.id, b.days]));
  rosterRows(raw, invites, makeups, (id) => days.get(id) ?? []).forEach((r, i) => rows.get(raw[i]!.batch_id)?.push(r));
  return { batches, rows };
}

export type KnownStudent = { studentId: string; phone: string; parentName: string | null; childName: string | null; batchIds: string[] };

/** Every live student of the business with the batches they're in now (paste preview: known / duplicates). */
export async function loadKnownStudents(supabase: SupabaseClient, businessId: string): Promise<KnownStudent[]> {
  const { data } = await supabase
    .from("student")
    .select("id, parent_phone, parent_name, child_first_name, enrollment(batch_id, status)")
    .eq("business_id", businessId)
    .is("purged_at", null)
    .limit(400);
  type Raw = { id: string; parent_phone: string; parent_name: string | null; child_first_name: string | null; enrollment: { batch_id: string; status: string }[] };
  return ((data ?? []) as unknown as Raw[]).map((s) => ({
    studentId: s.id,
    phone: s.parent_phone,
    parentName: s.parent_name,
    childName: s.child_first_name,
    batchIds: s.enrollment.filter((e) => e.status !== "left").map((e) => e.batch_id),
  }));
}

/** Your page card: active batches + live students (two head-only counts). */
export type BatchTime = { name: string; days: number[]; start_time: string; end_time: string; day_times: DayTimes | null; times_before: TimesBefore | null };

/** A class page's active batches' times — the only place a class's times live (S6b round 1). */
export async function loadBatchTimes(supabase: SupabaseClient, businessId: string): Promise<BatchTime[]> {
  const { data } = await supabase.from("batch").select("name, days, start_time, end_time, day_times, times_before").eq("business_id", businessId).eq("active", true).order("start_time").order("name");
  return (data ?? []) as BatchTime[];
}

export async function loadRosterCounts(supabase: SupabaseClient, businessId: string): Promise<{ batches: number; students: number }> {
  const [b, s] = await Promise.all([
    supabase.from("batch").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("active", true),
    loadStudentCount(supabase, businessId),
  ]);
  return { batches: b.count ?? 0, students: s };
}
