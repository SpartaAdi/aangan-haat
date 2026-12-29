import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dropPhotos, keepPhoto, keptPhotos } from "@/lib/onboarding/photos";

const start = vi.fn();
const submit = vi.fn();
vi.mock("@/app/host/actions", () => ({ photoStart: (...a: unknown[]) => start(...a), photoSubmit: (...a: unknown[]) => submit(...a) }));
const { sendPhotos, sendingNow } = await import("./send-photos");

const PAGE = "page-1";
const photo = (hash: string) => keepPhoto({ draft: PAGE, hash, large: new ArrayBuffer(8), small: new ArrayBuffer(4), width: 4, height: 3 });
let n = 0;

describe("R4a · a photo leaves the phone only when the server has it", () => {
  beforeEach(async () => {
    start.mockReset().mockImplementation(() => Promise.resolve({ ok: true, photoId: `p${++n}`, largeUrl: "/l", smallUrl: "/s" }));
    submit.mockReset().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    await photo("a");
    await photo("b");
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    await dropPhotos();
  });

  it("both arrive, one after the other, and are gone from the phone", async () => {
    expect(await sendPhotos([PAGE])).toBe(2);
    expect(start.mock.calls.map((c) => c[0])).toEqual(["a", "b"]);
    expect(start.mock.calls.every((c) => c[1] === PAGE)).toBe(true);
    expect(await keptPhotos(PAGE)).toEqual([]);
    const { round } = sendingNow();
    expect(sendingNow()).toEqual({ now: 0, total: 0, waiting: 0, problem: null, sent: 2, round });
  });
  it("no connection: both stay, the line says so, and Try again sends them", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await sendPhotos([PAGE])).toBe(0);
    expect(await keptPhotos(PAGE)).toHaveLength(2);
    expect(sendingNow()).toMatchObject({ waiting: 2, problem: "failed" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    expect(await sendPhotos([PAGE])).toBe(2);
    expect(await keptPhotos(PAGE)).toEqual([]);
  });
  it("the round goes up with every answer, so a screen can tell what arrived while it was open (the line that stays)", async () => {
    const before = sendingNow().round;
    await sendPhotos([PAGE]);
    expect(sendingNow()).toMatchObject({ sent: 2, round: before + 1 });
  });
  it("two calls at once (a double tap, two screens) send each photo once", async () => {
    await Promise.all([sendPhotos([PAGE]), sendPhotos([PAGE])]);
    expect(start).toHaveBeenCalledTimes(2);
    expect(submit).toHaveBeenCalledTimes(2);
  });
  it("the answer got lost but the server has the photo: it counts as sent, no error", async () => {
    submit.mockRejectedValueOnce(new TypeError("cut off"));
    await sendPhotos([PAGE]);
    expect(sendingNow()).toMatchObject({ waiting: 2, problem: "failed" });
    start.mockResolvedValueOnce({ ok: false, problem: "same" });
    expect(await sendPhotos([PAGE])).toBe(2);
    expect(sendingNow().problem).toBeNull();
  });
  it("too many today: the photos wait; a full page or one that wasn't accepted lets them go", async () => {
    start.mockResolvedValueOnce({ ok: false, problem: "busy" });
    await sendPhotos([PAGE]);
    expect(sendingNow()).toMatchObject({ waiting: 2, problem: "busy" });
    start.mockResolvedValue({ ok: false, problem: "six" });
    await sendPhotos([PAGE]);
    expect(sendingNow()).toMatchObject({ waiting: 0, problem: "six" });
  });
});
