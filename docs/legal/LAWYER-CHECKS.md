# Questions for a lawyer (pilot-1)

Written by Claude for Aditya, 11 Dec 2026 (S7c). These notes never appear on a page. Each one: **clause** (where it lives) · **question** · **why it matters**. Items 1–9 come from Legal Pack v0.2; items 10–22 are new, found while checking the text against the code. Most DPDP Rules apply from May 2027. The pages are written to the full standard from now.

| # | Clause | Question | Why it matters |
|---|---|---|---|
| 1 | Terms §1, Contact | Must an individual operator publish a postal address? Is a tower-level address ("Tower B2, Tulip Violet…") enough, with no flat number? | IT Rules 2021 r.3(2) grievance officer details; the operator's own safety in a small society |
| 2 | Terms §3 | Does Aangan keep intermediary safe harbour (IT Act s.2(1)(w), s.79) given the fact-badges, the bio sentence ideas and the concierge drafts that Aditya types from noticeboard flyers? | Drafting content can make an intermediary a publisher |
| 3 | Terms (food, deferred) | Does "order on WhatsApp, never in the app" keep Aangan outside "facilitating orders" under FSSAI e-commerce guidance? (Question also sent to FSSAI.) | Food pages can't go live until this is answered (S11) |
| 4 | Terms (reviews, deferred) | Defamation exposure and limits of moderation for reviews (S10) | Reviews aren't built; the clause is held back until they are |
| 5 | Terms §11 | Is the liability clause enforceable against residents who pay nothing? Is a free user a "consumer" under the Consumer Protection Act 2019, s.2(7)? | Sets how much risk Aditya personally carries |
| 6 | Terms §13 | No arbitration clause (it would cost a resident more than a small claim is worth). Confirm courts at Gurugram is fine | Dispute route |
| 7 | Privacy §2 (attendance) | Verifiable parental consent under DPDP s.9(3): is the parent's "Yes, this is my child" via the invite link enough? | Children's data is the highest-risk data we hold |
| 8 | Privacy §2 (complaints) | Lawful basis for complaint records: legitimate use under s.7 (compliance with law)? | Basis for keeping complaints at all |
| 9 | Contact | Is a 6-hour first response on child-safety reports achievable for a part-time operator, and does publishing it create a duty Aangan can't meet? | A missed published promise is worse than a modest one |
| 10 | Privacy §4 "A child on a host's list" | A host can add a child (first name optional, age band) before the parent confirms (**host only** state). Is that lawful under DPDP s.9 without verifiable parental consent, given the host is told to add only parents who agreed (Terms §5)? Who is the Data Fiduciary for host-only records: the host or Aangan? | Host-only records exist the moment a host builds her roster |
| 11 | Privacy §5 (fees) | Fee rows have no end date. After the 90-day child purge they stay with names removed. Is "kept for the host's records" a valid purpose under s.8(7), or do we need a deletion date (v0.2 proposed 30 days after the host closes)? | Retention without an end date |
| 12 | Privacy §7 | No access log of who viewed which record (DPDP Rules r.6 reasonable safeguards / r.8 logs). The admin log covers admin actions only, and marking paid isn't logged | Possible gap when the Rules apply |
| 13 | Privacy §8 | No self-service deletion or export yet. Requests are done by hand within 15 days (deleting a user in the Supabase dashboard cascades their rows). Is a manual process acceptable at pilot scale? | Rights must be "easy" to use |
| 14 | Privacy §5 | Complaints and the typed flat number on a flat-check request have no fixed retention period. What periods should we publish? | Retention must be stated |
| 15 | Privacy §5/§6 | Deleting a phone sign-in from Firebase is best effort (we call the delete; Google keeps its own logs). Is saying so enough? | We can't promise what a provider does |
| 16 | Privacy §6 | PostHog sees visitors' IP addresses (until "Discard client IP data" is switched on) and page titles that can hold a page name. Is notice enough, or must we stop it first? | IP is personal data |
| 17 | Privacy §6 | Data outside India: GitHub (encrypted backups), Google (Firebase, Gmail), Sentry, PostHog. s.16 allows transfer except to notified countries. Is the notice wording enough? | Cross-border transfer |
| 18 | Privacy §4, Terms §5 | Any signed-in account can get a host's mobile number by tapping WhatsApp on a live page. Hosts are told in the Terms. Is notice enough, or do hosts need a separate opt-in? | Host's number reaches strangers in the society |
| 19 | Privacy §4 | Hosts see parents' full numbers and can export them to Excel. Once exported, Aangan can't control it. Is a Terms duty on the host enough? | Data leaves our control |
| 20 | Privacy §5 (backups) | Deleted data can stay inside encrypted backups for up to 30 days. Acceptable as stated? | Erasure requests vs backups |
| 21 | Terms §5 | The Host Agreement (incl. the Food Seller Declaration) is deferred to S11/S12. Is the short "If you run a page" section enough for class hosts during the pilot? | Hosts' duties during M2 |
| 22 | Consent | Accounts that agreed to `draft-1` are not asked to accept `pilot-1`. The terms only got clearer and no new data use was added. Is re-consent needed? | Privacy §9 promises to ask when a change needs new consent |
