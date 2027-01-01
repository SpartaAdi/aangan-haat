/**
 * Every action the database can write to audit_log, for the /admin/audit filter (S10c: complete, and checked by
 * audit-actions.test.ts against every migration, so a new action can't be left out again).
 */
export const AUDIT_ACTIONS = [
  // S3a admin + flats
  "admin.granted", "mfa.enrolled",
  "verification.file_opened", "verification.file_deleted", "verification.approved", "verification.rejected", "verification.expired",
  // S3b concierge
  "import.batch_created", "draft.created", "draft.edited", "draft.deleted", "draft.expired",
  "claim.link_created", "contact.phone_opened", "claim.accepted", "claim.confirm_asked", "claim.rejected", "claim.approved", "claim.refused",
  "request.closed", "grievance.acknowledged", "grievance.replied", "grievance.resolved",
  // S4 pages + photos
  "page.published", "page.unpublished", "page.hidden", "page.paused", "page.resumed", "page.reopened", "page.closed",
  "page.closed_batches", "page.closed_deleted", "page.closed_invites", "page.draft_deleted", "page.location_fixed",
  "photo.approved", "photo.rejected", "photo.reviewed", "photo.file_deleted", "settings.photo_review",
  // S5 roster (counts in the "n" column, never names or numbers)
  "roster.exported", "roster.parent_confirmed", "roster.parent_left", "roster.parent_not_them", "roster.purged", "roster.test_backdated",
  // S6–S8 classes, fees, messages
  "attendance.purged", "makeup.added", "makeup.removed", "fees.exported",
  "batch.cancelled", "batch.holiday", "batch.time_weekly", "batch.extra_added", "batch.extra_removed", "batch.slot_added", "batch.slot_removed", "cancel.purged",
  // S13c run 2 (counts only, never a name)
  "waitlist.joined", "waitlist.left", "waitlist.child_withdrawn", "waitlist.offered", "waitlist.removed", "waitlist.enrolled", "waitlist.expired", "waitlist.purged",
  "fee.paused", "fee.unpaused",
  "message.sent", "message.purged", "notice.sent", "notice.cancelled", "notice.purged", "push.purged",
  // S9 discovery + ideas
  "demand.purged", "demand.deleted", "idea.published", "idea.unpublished", "idea.edited",
  // S10 trials
  "trial.offered", "trial.stopped", "trial.requested", "trial.accepted", "trial.declined", "trial.cancelled",
  "trial.expired", "trial.ended", "trial.class_off", "trial.enrolled", "trial.closed", "trial.wiped",
  // S11a food (counts and reason codes only; never a customer's name or flat)
  "fssai.submitted", "fssai.checked", "fssai.rejected", "food.declared", "food.exported", "food_order.purged", "menu_drop.ended", "tiffin.purged", "catalog.exported", "catalog_job.purged",
  // S13a growth tips
  "tip.published", "tip.unpublished", "tip.edited",
  // R4a becoming a host (ids only; a deleted half-finished sign-up is a number, never who)
  "page.sent", "page.accepted", "signup.expired",
  // F2: a host changed the name of a page that is or was live (the line names the page, never the words).
  "page.renamed",
  // S12a your data, your choice (ids and counts only; never who reported a page)
  "data.exported", "child.removed_by_parent", "trial.child_withdrawn",
  "account.delete_requested", "account.delete_cancelled", "account.deleted", "page.closed_for_delete", "account_deletion.purged",
  "page.reported", "page.report_paused", "page_report.closed", "grievance.purged", "help_request.purged", "page_report.purged",
  // S12b launch hardening
  "host_agreement.accepted",
  // S13e trust (switches, hide / show stars; never who rated)
  "settings.ratings", "settings.recommendations", "rating.stars_hidden", "rating.stars_shown",
  // S13b levels and badges (the switch; counts only: never a child, a level or who said yes)
  "settings.levels_badges", "progress.stopped", "progress.purged",
  // S13b run 2 (the switch only: a host's tags and offers are never logged)
  "settings.families_campaigns",
  // S13d1 events (the switch; counts only: never who is going)
  "settings.events", "event.added", "event.changed", "event.cancelled", "event_rsvp.purged",
  // S13d2 competitions (the switch; how many results were saved: never a child or a place)
  "settings.competitions", "event.results",
  // S13g2 (ids only: never a note's words or what a neighbour typed)
  "idea.created", "idea.deleted", "grievance.noted", "grievance.note_deleted", "guide.saved",
  // S13g2 run 2 (which month, nothing else)
  "rwa.report_opened",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export const isAuditAction = (a: string): a is AuditAction => (AUDIT_ACTIONS as readonly string[]).includes(a);
