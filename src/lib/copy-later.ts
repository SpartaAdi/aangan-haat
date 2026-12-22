/** Copies text produced after an await. iPhone Safari needs the ClipboardItem-with-a-promise form for that. */
export async function copyLater(make: () => Promise<string | null>): Promise<boolean> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      let ok = true;
      const blob = make().then((s) => {
        if (!s) {
          ok = false;
          throw new Error("no text");
        }
        return new Blob([s], { type: "text/plain" });
      });
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return ok;
    }
    const s = await make();
    if (!s) return false;
    await navigator.clipboard.writeText(s);
    return true;
  } catch {
    return false;
  }
}
