import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { readImportFile, templateCsv, templateXlsx } = await import("./files");
const { parseSheet } = await import("./parse");
const { COLUMNS } = await import("./template");

const NOW = new Date("2026-11-30T10:00:00Z");
const buf = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

describe("import files", () => {
  it("the XLSX SAMPLE reads back into 3 good drafts (Hindi kept, phones whole)", async () => {
    const read = await readImportFile("aangan-import-SAMPLE.xlsx", await templateXlsx(true));
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.rows[0]).toEqual([...COLUMNS]);
    const r = parseSheet(read.rows, NOW);
    expect(r.file).toBeNull();
    expect(r.failed).toEqual([]);
    expect(r.ok.map((o) => o.data.contact_phone)).toEqual(["919000000001", "919000000002", "919000000003"]);
    expect(r.ok[1]?.data.business_name).toBe("SAMPLE गीता की रसोई");
  });

  it("the empty XLSX template has only the header", async () => {
    const read = await readImportFile("t.xlsx", await templateXlsx(false));
    expect(read.ok && parseSheet(read.rows, NOW).file).toEqual({ kind: "empty" });
  });

  it("CSV template and SAMPLE", async () => {
    expect(templateCsv(false)).toBe(`﻿${COLUMNS.join(",")}\r\n`);
    const read = await readImportFile("s.csv", buf(templateCsv(true)));
    expect(read.ok && parseSheet(read.rows, NOW).ok).toHaveLength(3);
  });

  it("refuses other file types, big files and junk", async () => {
    expect(await readImportFile("x.xls", buf("a"))).toEqual({ ok: false, problem: "bad_type" });
    expect(await readImportFile("x.csv", new ArrayBuffer(1_000_001))).toEqual({ ok: false, problem: "too_big" });
    expect(await readImportFile("x.xlsx", buf("not a zip"))).toEqual({ ok: false, problem: "unreadable" });
  });
});
