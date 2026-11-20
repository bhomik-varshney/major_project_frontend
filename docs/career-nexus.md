# Career Nexus workspace

The dashboard at `/dashboard` connects the current profile, matching run, skill-gap analysis and applications. It retains the existing workspace routes and backend workflows. No matching weights, application approvals, document sources or generated artifacts are changed by this redesign.

## Interface and data

- `CareerNexusHero` presents the saved candidate name, preferred roles, actual profile completion and six career dimensions. Node drawers show saved skills, projects, education, experience, preferred roles and application status counts. Unknown preferences stay empty. Confirmed and unconfirmed profiles have distinct descriptions.
- `NextBestMove` uses the highest-priority gap in the latest current analysis. It explains affected opportunities and required counts without presenting internal ranking formulas. Without a current analysis, it guides the user to profile review, pending application approvals or matching.
- `OpportunityOrbitCard` shows up to three saved recommendations from the latest current matching run. Drawers show actual skill evidence, missing requirements, location reasoning and score components. Calibrated percentages and raw hybrid scores are distinct. Synthetic sources remain labelled. Stale recommendations are hidden, with an action to rerun matching.
- `CareerTrajectory` links verification, discovery, gap analysis, preparation and tracking to existing pages. Dates come from recorded milestones; missing dates stay unknown.
- Notifications use saved approval counts. The sidebar keeps all existing destinations. The public landing page retains its existing identity.

The introduction, constellation, observatory and journey share the existing Instrument Serif / Manrope fonts and charcoal, burgundy, rose and ivory tokens. No external fonts, stock photos or screenshot backgrounds are added. Pointer lighting uses the existing delegated listener; hero tilt is capped at 0.6 degrees per axis. Reduced-motion users get a static alternative. Mobile replaces the orbital layout with six readable node buttons.

## Live observatory

The backend adds two authenticated, read-only endpoints to the existing dashboard router:

- `GET /api/v1/dashboard/observatory`: a snapshot of eight named workflow projections.
- `GET /api/v1/dashboard/events`: `text/event-stream`, using `STATE_SNAPSHOT` frames with a `snapshot` payload. `?follow=false` provides a bounded single-frame response for smoke tests.

The projection reads existing extraction, matching, skill-gap, application, cover-letter and tailoring records. Where available, it reuses the existing application AG-UI event history. Application preparation excludes cover-letter and tailoring events, so separate workflows do not borrow each other's progress. It returns only stage/status metadata, safe error codes, timestamps and bounded event descriptions; it excludes form values, candidate snapshots, resume text, document content and credentials. Ownership is enforced before streaming, and every source query is scoped to the current user.

The stream reads snapshots using short-lived database sessions every two seconds, emits only changed snapshots and sends keepalives otherwise. Connections rotate after 25 seconds. The frontend reconnects with bounded backoff, marks disconnected states as last known, uses saved-state refresh as a fallback, and detects a transport that stops sending keepalives after 12 seconds. Streams and timers are cancelled when the dashboard unmounts. Event updates invalidate existing data queries.

The observatory supports Idle, Queued, Active, Waiting for approval, Completed, Failed, Retrying and Cancelled. Review/retry links open the existing workflow; the dashboard never grants approval, triggers a retry or starts paid/external processing on its own. Progress percentages appear only when a recorded event provides valid `completed` and `total` values.

## Intentional limits

- Search and ranking are stages of the existing matching run, not independently running background services. Their state reflects those stages.
- The project has no separately persisted Career Orchestrator run. That row explicitly remains idle and explains the current architecture.
- Extraction, matching and gap analysis expose saved workflow states rather than fine-grained AG-UI events. Their live projections report that provenance. They do not invent event timestamps or percentage completion.
- The trajectory's application details use the existing paginated application list. A milestone outside that page may have no date until reviewed in Applications.
- Match estimates retain the existing experimental calibration; they are not hiring probabilities.

## Verification

See `career-nexus-verification.json` for final check results. Browser tests use an isolated backend/database and cover empty and populated profiles, keyboard focus return, all node drawers, all sidebar routes, desktop/tablet/mobile layout, reduced motion, all eight status labels, streamed state updates, disconnect/reconnect handling, match evidence and stale-profile results. The existing document, matching, application, cover-letter and tailoring browser suites are included in regression verification.

Local screenshots are stored under `/private/tmp/career-nexus/`; screenshots containing private workspace information are not committed. No private resume content is sent to an external provider by these checks.
