"use server";

import { revalidatePath } from "next/cache";
import { isFamilyTag, RECORD_KINDS, type FamilyTag, type RecordKind } from "@/lib/families/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";

/** One tag on or off for the whole family (the database finds its other records). Answers the family's tags after the tap. */
export async function setTag(kind: RecordKind, id: string, tag: FamilyTag, on: boolean): Promise<{ ok: true; tags: FamilyTag[] } | { ok: false; gone: boolean }> {
  if (!(RECORD_KINDS as readonly unknown[]).includes(kind) || !isUuid(id) || !isFamilyTag(tag) || typeof on !== "boolean") return { ok: false, gone: false };
  try {
    const { data, error } = await (await createSupabaseServer()).rpc("family_tag_set", { p_kind: kind, p_id: id, p_tag: tag, p_on: on });
    if (error && error.code !== "55000") return { ok: false, gone: false };
    // Also for the Message button, which "Asked not to be messaged" takes away under Left.
    revalidatePath("/host/families");
    return Array.isArray(data) ? { ok: true, tags: data.filter(isFamilyTag) } : { ok: false, gone: true };
  } catch {
    return { ok: false, gone: false };
  }
}
