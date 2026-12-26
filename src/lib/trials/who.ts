import "server-only";
import { createHash } from "node:crypto";

/** Says whose waiting trial request it is (src/lib/trials/kept.ts), without writing the account's id onto the phone. */
export const phoneKey = (userId: string): string => createHash("sha256").update(`trial ${userId}`).digest("hex").slice(0, 12);
