import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { COUNTED_TOOLS, GATED_TOOLS, TOOL_FROM } from "@/lib/host/tools";
import { SCREENS } from "@/lib/onboarding/setup";
import {
  FAKE_CODE,
  FakeAnalyticsAdapter,
  FakeAuthAdapter,
  FakeErrorReporter,
  FakeMessagingAdapter,
  FakePushAdapter,
  FakeStorageAdapter,
  sanitizePath,
  sanitizeProps,
  scrubString,
} from "./index";
import { isPreviewHost, posthogConfig } from "./analytics/posthog-config";

describe("privacy scrubber — no child data, contacts or flats leave the phone", () => {
  it("drops child, flat, phone, name and free-text keys", () => {
    expect(
      sanitizeProps({
        category: "dance",
        child_first_name: "Aarav",
        childName: "Aarav",
        kidAgeBand: "5–7",
        age_band: "5–7",
        flat_no: "B2-102",
        phone: "9876543210",
        full_name: "Priya",
        note: "anything",
        count: 3,
        ok: true,
      }),
    ).toEqual({ category: "dance", count: 3, ok: true });
  });
  it("drops nested objects", () => {
    expect(sanitizeProps({ meta: { a: 1 }, list: [1] })).toEqual({});
  });
  it("scrubs phones, emails and flat numbers inside strings", () => {
    expect(scrubString("Call +91 98765 43210 or priya@example.com at B2-102")).toBe("Call [PHONE] or [EMAIL] at [FLAT]");
  });
  it("strips query strings and ids from paths", () => {
    expect(sanitizePath("/listing/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f?ref=wa")).toBe("/listing/:id");
    expect(sanitizePath("/claim/Ab3dE_fGh-1jKlMnOpQrStUvWxYz0123")).toBe("/claim/:id");
    expect(sanitizePath("/profile/help")).toBe("/profile/help");
  });
});

describe("fakes", () => {
  it("auth accepts only the fake code", async () => {
    const auth = new FakeAuthAdapter();
    await auth.sendEmailCode("a@example.com");
    expect(await auth.verifyEmailCode("a@example.com", "000000")).toEqual({ ok: false, reason: "wrong_code" });
    const ok = await auth.verifyEmailCode("a@example.com", FAKE_CODE);
    expect(ok.ok).toBe(true);
    expect(await auth.getSession()).not.toBeNull();
    await auth.signOut();
    expect(await auth.getSession()).toBeNull();
  });
  it("analytics fake records sanitised events", () => {
    const a = new FakeAnalyticsAdapter();
    a.track("trial_booked", { category: "dance", child_first_name: "Aarav" });
    expect(a.events).toEqual([{ event: "trial_booked", props: { category: "dance" } }]);
  });
  it("error fake scrubs the message", () => {
    const e = new FakeErrorReporter();
    e.capture(new Error("failed for 9876543210"), { flat: "B2-102", step: "otp" });
    expect(e.captured[0]).toEqual({ message: "failed for [PHONE]", context: { step: "otp" } });
  });
  it("messaging builds WhatsApp links", () => {
    const m = new FakeMessagingAdapter();
    expect(m.whatsappLink("Hi", "9876543210")).toBe("https://wa.me/919876543210?text=Hi");
  });
  it("storage and push fakes round-trip", async () => {
    const s = new FakeStorageAdapter();
    s.files.set("verification/u/a.jpg", new Blob(["x"]));
    expect(await s.signedReadUrl("verification", "u/a.jpg")).toMatchObject({ ok: true });
    s.failNextRemove = true;
    expect(await s.remove("verification", "u/a.jpg")).toMatchObject({ ok: false });
    expect(s.files.size).toBe(1);
    expect(await s.remove("verification", "u/a.jpg")).toEqual({ ok: true });
    expect(s.files.size).toBe(0);
    expect(await s.signedReadUrl("verification", "u/a.jpg")).toMatchObject({ ok: false });
    const p = new FakePushAdapter();
    const sub = await p.subscribe();
    expect(sub?.endpoint).toMatch(/^https:\/\/push\.example\.invalid\/fake\//);
    expect((await p.current())?.endpoint).toBe(sub?.endpoint);
    expect(p.permission()).toBe("granted");
    await p.unsubscribe();
    expect(await p.current()).toBeNull();
  });
});

describe("privacy scrubber — attendance (S6a)", () => {
  it("drops child name, attendance status, reason, session date, days and ids", () => {
    expect(
      sanitizeProps({
        child_first_name: "Aarav",
        attendance_status: "absent",
        status: "absent",
        absent_reason: "sick",
        reason: "sick",
        session_date: "2026-12-05",
        date: "2026-12-05",
        days: "1,3",
        enrollment_id: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f",
        batch_id: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f",
        marked: 1,
        screen: "attendance_sheet",
        count: 2,
      }),
    ).toEqual({ screen: "attendance_sheet", count: 2 });
  });
  it("scrubs dates and ids inside error text", () => {
    expect(scrubString("attendance_set failed for 8f14e45f-ceea-467a-9575-0a1b2c3d4e5f on 2026-12-05")).toBe("attendance_set failed for [ID] on [DATE]");
  });
  it("attendance pages never reach analytics with an id or a date", () => {
    expect(sanitizePath("/host/attendance/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f/2026-12-05/tell")).toBe("/host/attendance/:id/:id/tell");
  });
  it("attendance_marked is let through with no ids, counts or page address", () => {
    const cfg = posthogConfig("https://eu.i.posthog.com");
    const e = cfg.before_send({
      event: "attendance_marked",
      properties: { token: "k", distinct_id: "d", $lib: "web", $current_url: "https://x.app/host/attendance/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f/2026-12-05", present: 8, child: "Aarav" },
    });
    expect(e?.properties).toEqual({ token: "k", distinct_id: "d", $lib: "web" });
  });
  it("PostHog's own page address is scrubbed on every event", () => {
    const e = posthogConfig("https://eu.i.posthog.com").before_send({
      event: "$pageview",
      properties: { $current_url: "https://x.app/host/attendance/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f/2026-12-05?b=1" },
    });
    expect(e?.properties.$current_url).toBe("https://x.app/host/attendance/:id/:id");
  });
});

describe("privacy scrubber — parent notices and make-ups (S6b)", () => {
  it("drops notice kind / reason / dates / seen / make-up fields and ids", () => {
    expect(
      sanitizeProps({
        notice_kind: "absent",
        notice_id: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f",
        reason: "sick",
        reason_by: "parent",
        date_from: "2026-12-12",
        date_to: "2026-12-15",
        from: "2026-12-12",
        to: "2026-12-15",
        leave_days: 3,
        late: true,
        seen_at: "2026-12-10T10:00:00Z",
        is_makeup: true,
        makeups: 2,
        count: 1,
      }),
    ).toEqual({ count: 1 });
  });
  it("notice_sent keeps the kind only; makeup_added keeps nothing", () => {
    const cfg = posthogConfig("https://eu.i.posthog.com");
    const sent = cfg.before_send({
      event: "notice_sent",
      properties: { token: "k", distinct_id: "d", kind: "absent", reason: "sick", date_from: "2026-12-12", $current_url: "https://x.app/activities/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f" },
    });
    expect(sent?.properties).toEqual({ token: "k", distinct_id: "d", kind: "absent" });
    const mk = cfg.before_send({ event: "makeup_added", properties: { token: "k", distinct_id: "d", is_makeup: true, batch_id: "x" } });
    expect(mk?.properties).toEqual({ token: "k", distinct_id: "d" });
  });
  it("the class screen's address never reaches analytics with an id", () => {
    expect(sanitizePath("/activities/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f")).toBe("/activities/:id");
  });
});

describe("PostHog settings are locked down in code", () => {
  const cfg = posthogConfig("https://eu.i.posthog.com");
  it("loads no remote scripts and auto-tracks nothing", () => {
    expect(cfg.disable_external_dependency_loading).toBe(true);
    for (const k of ["autocapture", "capture_dead_clicks", "capture_heatmaps", "capture_performance", "capture_exceptions", "rageclick"] as const) {
      expect(cfg[k], k).toBe(false);
    }
    expect(cfg.disable_session_recording && cfg.disable_surveys && cfg.advanced_disable_flags).toBe(true);
  });
  it("only lets our own events through", () => {
    expect(cfg.before_send({ event: "$pageview", properties: {} })).not.toBeNull();
    // R4b: a preview carries the live app's key. A tester's taps there never count as the live app.
    expect(["aangan-haat-git-x-spartaadis-projects.vercel.app", "aanganhaat.com", "www.aanganhaat.com", "vercel.app.example.com"].map(isPreviewHost)).toEqual([true, false, false, false]);
    vi.stubGlobal("location", { hostname: "aangan-haat-1a2b-spartaadis-projects.vercel.app" });
    expect(cfg.before_send({ event: "$pageview", properties: {} })).toBeNull();
    vi.stubGlobal("location", { hostname: "aanganhaat.com" });
    expect(cfg.before_send({ event: "$pageview", properties: {} })).not.toBeNull();
    vi.unstubAllGlobals();
    expect(cfg.before_send({ event: "$autocapture", properties: { $el_text: "Priya" } })).toBeNull();
    expect(cfg.before_send({ event: "$dead_click", properties: {} })).toBeNull();
    expect(cfg.before_send({ event: "$web_vitals", properties: {} })).toBeNull();
  });
});

describe("privacy scrubber — messages and phone alerts (S8)", () => {
  it("drops message bodies, push endpoints and keys, cancelled days and holidays", () => {
    expect(
      sanitizeProps({
        body: "Class cancelled on Sat",
        endpoint: "https://fcm.googleapis.com/fcm/send/abc",
        p256dh: "BFake",
        auth: "FakeAuth",
        push_auth: "x",
        subscription_id: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f",
        holiday_from: "2026-12-24",
        cancelled_on: "2026-12-12",
        count: 3,
      }),
    ).toEqual({ count: 3 });
  });
  it("message_sent keeps kind and two counts only; push_enabled keeps nothing", () => {
    const cfg = posthogConfig("https://eu.i.posthog.com");
    const sent = cfg.before_send({
      event: "message_sent",
      properties: { token: "k", distinct_id: "d", kind: "cancel", n_app: 6, n_whatsapp: 3, body: "Hi parents", batch_id: "x" },
    });
    expect(sent?.properties).toEqual({ token: "k", distinct_id: "d", kind: "cancel", n_app: 6, n_whatsapp: 3 });
    const odd = cfg.before_send({ event: "message_sent", properties: { kind: "Aarav", n_app: "6", n_whatsapp: -1 } });
    expect(odd?.properties).toEqual({});
    const on = cfg.before_send({ event: "push_enabled", properties: { token: "k", distinct_id: "d", endpoint: "https://x" } });
    expect(on?.properties).toEqual({ token: "k", distinct_id: "d" });
  });
});

describe("privacy scrubber — discovery (S9)", () => {
  it("drops search and demand text keys whatever the event", () => {
    expect(sanitizeProps({ q: "dance for Aarav", query: "x", search: "x", term: "swimming", text: "call 9876543210", results: "0" })).toEqual({ results: "0" });
  });
  it("S9 events keep only their listed facts: never the text, ids or the search address", () => {
    const cfg = posthogConfig("https://eu.i.posthog.com");
    const s = cfg.before_send({
      event: "search_done",
      properties: { token: "k", $current_url: "https://x.app/search?q=dance+Aarav", results: "1-3", voice: true, q: "dance Aarav", id: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f" },
    });
    expect(s?.properties).toEqual({ token: "k", results: "1-3", voice: true });
    const f = cfg.before_send({ event: "filter_used", properties: { group: "age", value: "5-7" } });
    expect(f?.properties).toEqual({ group: "age" });
    const bad = cfg.before_send({ event: "filter_used", properties: { group: "Aarav" } });
    expect(bad?.properties).toEqual({});
    const d = cfg.before_send({ event: "demand_sent", properties: { text: "swimming for Riya B2-102", term: "swimming" } });
    expect(d?.properties).toEqual({});
    expect(cfg.before_send({ event: "listing_saved", properties: { business_id: "x", code: "abc123" } })?.properties).toEqual({});
  });
});


describe("R1 · new events and more_row_tap carry fixed words only (E.3)", () => {
  const send = (event: string, properties: Record<string, unknown>) =>
    posthogConfig("https://eu.i.posthog.com").before_send({ event, properties: { token: "k", distinct_id: "d", $current_url: "https://x.app/host/batches/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f", $pathname: "/p/ab12/neha-dance", ...properties } })?.properties;
  it("more_row_tap: the row's name, no address and no id", () => {
    expect(send("more_row_tap", { row: "tips" })).toEqual({ token: "k", distinct_id: "d", row: "tips" });
    expect(send("more_row_tap", { row: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f" })).toEqual({ token: "k", distinct_id: "d" });
  });
  it("prompt_shown: which card and which answer", () => {
    expect(send("prompt_shown", { prompt: "install", answer: "not_now", child: "Aarav" })).toEqual({ token: "k", distinct_id: "d", prompt: "install", answer: "not_now" });
    expect(send("prompt_shown", { prompt: "Aarav", answer: "yes" })).toEqual({ token: "k", distinct_id: "d", answer: "yes" });
  });
  it("fee_marked (R2b): how and where, never who or how much", () => {
    expect(send("fee_marked", { method: "upi", from: "today", name: "Aarav", amount: 1500, enrollment: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f" })).toEqual({ token: "k", distinct_id: "d", method: "upi", from: "today" });
    expect(send("fee_marked", { method: "Neha gave cash", from: "/host/fees" })).toEqual({ token: "k", distinct_id: "d" });
  });
  it("trial_requested (R3a): one of three fixed words and nothing more, whatever is handed over", () => {
    for (const from of ["link", "app", "unknown"])
      expect(send("trial_requested", { from, page: "reahv6", batch: "c2f4c721-df9a-45c8-a9f8-a4a4f5e565cc", child: "Kiara", age: "5-7", date: "2026-12-28", host: "Meera", $current_url: "https://aanganhaat.com/p/reahv6/meeras-kathak" })).toEqual({ token: "k", distinct_id: "d", from });
    expect(send("trial_requested", { from: "Kiara" })).toEqual({ token: "k", distinct_id: "d" });
  });
  it("R3a: the fixed words for \"from\" get through the whole adapter, for two events only; a leave date never does", () => {
    const seen = (event: string, props: Record<string, unknown>) => {
      const a = new FakeAnalyticsAdapter();
      a.track(event, props);
      return a.events[0]!.props;
    };
    for (const from of ["fees", "today", "card"]) expect(seen("fee_marked", { method: "upi", from })).toEqual({ method: "upi", from });
    for (const from of ["link", "app", "unknown"]) expect(seen("trial_requested", { from })).toEqual({ from });
    for (const from of ["2026-12-28", "Meera", "/p/abc", "fees today", "fees\n", "", 5, null, ["fees"]]) expect(seen("fee_marked", { from }), String(from)).toEqual({});
    expect(seen("trial_requested", { from: "fees", child: "Aarav", to: "2026-12-30", batch: "x" })).toEqual({});
    for (const event of ["notice_sent", "attendance_marked", "toString", "__proto__"]) expect(seen(event, { from: "today" }), event).toEqual({});
  });
  it("setup_step (R4a): the screen's name from our own list, nothing else; and Privacy names the count", () => {
    for (const step of [...SCREENS, "sent"]) expect(send("setup_step", { step, name: "Meera's Dance class", type: "food", page: "1f0c" })).toEqual({ token: "k", distinct_id: "d", step });
    for (const step of ["Dance class", "photos 2", "", 3, null, ["photos"]]) expect(send("setup_step", { step }), String(step)).toEqual({ token: "k", distinct_id: "d" });
    const a = new FakeAnalyticsAdapter();
    a.track("setup_step", { step: "photos", name: "Meera's Dance class" });
    expect(a.events[0]!.props, "our own scrubber lets the screen's name through").toEqual({ step: "photos" });
    expect(readFileSync("content/legal/launch-1/privacy.en.md", "utf8")).toContain("how far you got when setting up a page");
  });
  it("tool_turned_on (R4b): one of eight tools and one of our screens, nothing else; and Privacy names the count", () => {
    const seen = (props: Record<string, unknown>) => {
      const a = new FakeAnalyticsAdapter();
      a.track("tool_turned_on", props);
      return a.events[0]!.props;
    };
    expect(COUNTED_TOOLS).toHaveLength(8);
    for (const tool of COUNTED_TOOLS)
      for (const from of TOOL_FROM) {
        const props = { tool, screen: from, child: "Aarav", batch: "Kathak beginners", target: "8f14e45f-ceea-467a-9575-0a1b2c3d4e5f" };
        expect(send("tool_turned_on", props)).toEqual({ token: "k", distinct_id: "d", tool, screen: from });
        // Two layers: the scrubber lets both words through and blanks the id; the allowed list (above) then drops the rest.
        expect(seen(props), "our own scrubber").toEqual({ tool, screen: from, target: "[ID]" });
      }
    // A tool behind one of Aangan's own switches is never named, nor is anything typed.
    for (const tool of [...GATED_TOOLS, "Aarav", "", 3, null, ["poster"]]) expect(send("tool_turned_on", { tool, screen: "Aarav", from: "page" }), String(tool)).toEqual({ token: "k", distinct_id: "d" });
    expect(seen({ tool: "poster", from: "2026-12-28" })).toEqual({ tool: "poster" });
    expect(readFileSync("content/legal/launch-1/privacy.en.md", "utf8")).toContain("an extra tool turned on, which one and from which screen");
  });
  it("prompt_shown (R4b): \"Don't remind me\" is an answer of its own, still a fixed word", () => {
    expect(send("prompt_shown", { prompt: "tools", answer: "never", tool: "poster" })).toEqual({ token: "k", distinct_id: "d", prompt: "tools", answer: "never" });
  });
  it("help_opened: the screen's name", () => {
    expect(send("help_opened", { screen: "host-fees", text: "help me" })).toEqual({ token: "k", distinct_id: "d", screen: "host-fees" });
    expect(send("help_opened", { screen: "Neha Dance" })).toEqual({ token: "k", distinct_id: "d" });
  });
});
