/**
 * Every vendor sits behind an adapter (CLAUDE.md engineering rules).
 * In S1 only analytics and errors have real implementations; the rest are fakes until their segment.
 */
export * from "./auth";
export * from "./storage";
export * from "./messaging";
export * from "./push";
export * from "./analytics";
export * from "./errors";
export { sanitizeProps, sanitizePath, scrubString } from "./privacy";
