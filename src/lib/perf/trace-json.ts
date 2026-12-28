/**
 * The perf block's text (PerfTrace). A number from 1,000 on is written with a point, 231507 as 231.507e3: the same number
 * for JSON.parse, but four digits never stand side by side. A plain stopwatch value looked like a flat number by chance:
 * in CI run 429 (28 Dec 2026) the server was 231507 ms old, and the test that searches a host's page for "1507" fell.
 */
export const traceJson = (data: unknown) =>
  JSON.stringify(data)
    .replace(/(?<=[^\\]":)(\d+)(\d{3})(?=[,}])/g, "$1.$2e3") // a value, never inside a text (there a quote is \")
    .replace(/</g, "\\u003c");
