import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, MoreHorizontal, RefreshCw, ShieldCheck } from "lucide-react";
import { api } from "@/services/api/client";
import type { Application, ApplicationAction } from "@/services/api/application-types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApplicationPresentation } from "../ApplicationPresentation";
import { ApplicationMcpFrame, type McpFrameState } from "../ApplicationMcpFrame";
import { ErrorNotice } from "../shared";
import {
  ActionBar,
  DrawerSection,
  IssueCard,
  Spinner,
  StatusPill,
  TechnicalDetails,
  WhyButton,
  type StepItem,
  type Tone,
} from "../kit";
import { sentence, statusTone, words } from "../kit-utils";

const SUBMITTED = new Set([
  "submitted_by_user",
  "tracking_active",
  "recruiter_review",
  "assessment",
  "interview",
  "offer",
  "accepted",
  "rejected",
  "withdrawn",
  "closed",
]);
const PREFILLED = new Set(["prefill_complete", "needs_submission_approval", ...SUBMITTED]);

/** The six-stage path every application follows, derived from its saved state. */
function stages(record: Application): StepItem[] {
  const m = record.milestones;
  const s = record.status;
  const st = (done: boolean, now: boolean): StepItem["state"] =>
    done ? "done" : now ? "now" : "todo";
  const reviewed = !!record.draft?.validation.ready_for_prefill;
  return [
    {
      id: "prepare",
      label: "Prepare",
      state: st(!!record.draft, ["job_selected", "preparing"].includes(s)),
    },
    {
      id: "review",
      label: "Review in form",
      state: st(
        !!record.approval?.["approved_at"] || PREFILLED.has(s) || s === "approved_for_prefill",
        !!record.draft && !reviewed,
      ),
    },
    {
      id: "approve",
      label: "Approve",
      state: st(
        s === "approved_for_prefill" || PREFILLED.has(s) || s === "prefilling",
        !!record.draft && reviewed,
      ),
    },
    {
      id: "prefill",
      label: "Prefill via MCP",
      state: st(
        !!m["prefill_completed_at"] || PREFILLED.has(s),
        s === "prefilling" || s === "partially_completed",
      ),
    },
    {
      id: "submit",
      label: "Submit yourself",
      state: st(
        !!m["submitted_by_user_at"] || SUBMITTED.has(s),
        s === "needs_submission_approval" || s === "prefill_complete",
      ),
    },
    {
      id: "track",
      label: "Tracking",
      state: st(!!m["tracking_started_at"], s === "submitted_by_user"),
    },
  ];
}

const MORE: [string, string, boolean][] = [
  ["prepare", "Prepare a fresh draft", false],
  ["retry", "Retry preparation with current facts", false],
  ["retry_prefill", "Retry skipped prefill work", true],
  ["reconcile", "Reconcile previous action", true],
  ["resume", "Reconnect after completing manual step", true],
  ["pause", "Pause workflow", true],
  ["open_external", "Open portal session", true],
  ["generate_preview", "Regenerate preview", false],
  ["cancel", "Cancel workflow", false],
];

export function ApplyStep({ record, refresh }: { record: Application; refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [pending, setPending] = useState<{
    action: string;
    extra: Partial<ApplicationAction>;
  } | null>(null);
  const [approval, setApproval] = useState(false);
  const [submission, setSubmission] = useState(false);
  const [reference, setReference] = useState("");
  const [frame, setFrame] = useState<{ state: McpFrameState; error?: unknown }>({
    state: "loading",
  });
  const [attempt, setAttempt] = useState(0);

  const surface = useQuery({
    queryKey: ["application-surface", record.id, record.revision],
    queryFn: ({ signal }) => api.applicationSurface(record.id, signal),
    enabled: !!record.draft,
    placeholderData: (previous) => previous,
  });
  const allowed = (a: string) => record.allowed_actions.includes(a);

  // Fallback: retry the portal automatically while it is unreachable.
  useEffect(() => {
    if (frame.state !== "unavailable") return;
    const t = setTimeout(() => setAttempt((n) => n + 1), 15_000);
    return () => clearTimeout(t);
  }, [frame.state, attempt]);

  async function act(action: string, extra: Partial<ApplicationAction> = {}, accepted = false) {
    if (extra.confirmed && !accepted) {
      setPending({ action, extra });
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await api.applicationAction(record.id, {
        action,
        expected_revision: record.revision,
        ...extra,
      });
      setApproval(false);
      setSubmission(false);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
      refresh();
    }
  }

  // Non-demo adapters only ever receive values the user approved.
  const frameData =
    surface.data && record.provider !== "demo"
      ? {
          ...surface.data,
          preview: surface.data.preview
            ? {
                ...surface.data.preview,
                sections: surface.data.preview.sections.map((section) => ({
                  ...section,
                  entries: [],
                  links: [],
                  fields: section.fields.map((f) => ({
                    ...f,
                    display_value: f.approved ? f.display_value : null,
                    answer: null,
                  })),
                })),
              }
            : null,
          fields: surface.data.fields.map((f) => ({ ...f, value: f.approved ? f.value : null })),
        }
      : surface.data;

  const v = record.draft?.validation;
  const primary = primaryAction(record);
  const more = MORE.filter(([a]) => allowed(a) && a !== primary?.action);

  return (
    <div className="k-apply">
      <ConfirmDialog
        pending={pending}
        record={record}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const next = pending;
          setPending(null);
          if (next) void act(next.action, next.extra, true);
        }}
      />

      <div className="k-apply-head">
        <div className="k-apply-status">
          <span aria-label="Application state">
            <StatusPill tone={statusTone(record.status)}>{sentence(record.status)}</StatusPill>
          </span>
          {record.operation_active && <Spinner label={sentence(record.stage || "Working")} />}
          {record.is_demo && (
            <span className="k-subtle">Mock portal · no employer is contacted</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <WhyButton
            label="How this was prepared"
            title="How this application was prepared"
            description="Every field comes from your confirmed profile or from you. Agents propose; you approve."
          >
            <AuditContent record={record} />
          </WhyButton>
          <button
            type="button"
            className="k-icon-btn"
            onClick={refresh}
            aria-label="Refresh application"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      <StageLine steps={stages(record)} />

      <Issues record={record} />
      {error ? <ErrorNotice error={error} /> : null}

      <ActionBar
        note={
          v && !SUBMITTED.has(record.status) ? (
            <>
              <ShieldCheck size={13} className="inline text-[var(--tone-good)]" />{" "}
              {v.missing_required.length
                ? `${v.missing_required.length} required field${v.missing_required.length === 1 ? "" : "s"} still need you`
                : v.unreviewed_fields.length
                  ? `${v.unreviewed_fields.length} filled field${v.unreviewed_fields.length === 1 ? "" : "s"} to review`
                  : "Ready · nothing is sent until you approve"}
            </>
          ) : (
            "Submission is never automatic."
          )
        }
      >
        <fieldset disabled={busy || record.operation_active} className="contents">
          {primary?.action === "approve_prefill" && (
            <label className="k-check">
              <input
                type="checkbox"
                checked={approval}
                onChange={(e) => setApproval(e.target.checked)}
              />
              I approve this exact reviewed draft and selected documents for{" "}
              {record.is_demo ? "local demo" : "configured adapter"} prefill only.
            </label>
          )}
          {primary?.action === "record_submission" && (
            <>
              <label className="k-check">
                <input
                  type="checkbox"
                  checked={submission}
                  onChange={(e) => setSubmission(e.target.checked)}
                />
                {record.is_demo
                  ? "I completed this demo and want to record a simulated application."
                  : "I personally submitted this application on the external site."}
              </label>
              <input
                className="k-input"
                aria-label={
                  record.is_demo ? "Demo reference (optional)" : "Submission reference (optional)"
                }
                placeholder="Reference (optional)"
                value={reference}
                maxLength={160}
                onChange={(e) => setReference(e.target.value)}
              />
            </>
          )}
          {more.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger className="k-btn" aria-label="More application actions">
                <MoreHorizontal size={15} /> More
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {more.map(([action, title, confirm]) => (
                  <DropdownMenuItem
                    key={action}
                    onSelect={() => void act(action, confirm ? { confirmed: true } : {})}
                  >
                    {title}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {!record.is_demo && record.milestones["external_url"]?.startsWith("https://") && (
            <a
              className="k-btn"
              href={record.milestones["external_url"]}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
            >
              Open external form <ExternalLink size={13} />
            </a>
          )}
          {primary && (
            <button
              type="button"
              className="k-btn is-primary"
              disabled={
                (primary.action === "approve_prefill" &&
                  (!approval || !v?.ready_for_prefill || record.stale)) ||
                (primary.action === "record_submission" && !submission)
              }
              onClick={() =>
                void act(
                  primary.action,
                  primary.action === "record_submission"
                    ? { confirmed: true, reference }
                    : primary.confirm
                      ? { confirmed: true }
                      : {},
                )
              }
            >
              {primary.label(record)}
            </button>
          )}
        </fieldset>
      </ActionBar>

      {!record.draft ? (
        <div className="k-empty">
          {record.operation_active ? (
            <Spinner label="Mapping your confirmed facts onto the application form…" />
          ) : (
            <>
              <h3>Prepare the application form</h3>
              <p>
                The application portal is read over MCP and each field is mapped to a fact you
                confirmed. Nothing is filled or sent yet.
              </p>
            </>
          )}
        </div>
      ) : (
        <>
          {frame.state === "unavailable" && (
            <IssueCard
              tone="bad"
              title="The application portal is unreachable"
              actions={
                <button type="button" className="k-btn" onClick={() => setAttempt((n) => n + 1)}>
                  <RefreshCw size={13} /> Retry now
                </button>
              }
            >
              <p>
                The form is only edited through the portal's MCP app. Your saved review is safe and
                nothing was sent. Retrying automatically every 15 seconds. Below is a read-only copy
                of what will be submitted.
              </p>
            </IssueCard>
          )}
          {frame.state === "loading" && <Spinner label="Opening the application portal…" />}
          {surface.data && (
            <div className={frame.state === "unavailable" ? "hidden" : "k-mcp"}>
              <ApplicationMcpFrame
                key={record.id}
                id={record.id}
                data={frameData!}
                attempt={attempt}
                onReview={refresh}
                onState={(state, e) => setFrame({ state, error: e })}
              />
            </div>
          )}
          {surface.isError && (
            <ErrorNotice error={surface.error} retry={() => void surface.refetch()} />
          )}
          {frame.state === "unavailable" && record.draft.preview && (
            <ApplicationPresentation
              preview={record.draft.preview}
              edit={() => setAttempt((n) => n + 1)}
            />
          )}
        </>
      )}
    </div>
  );
}

type Primary = { action: string; label: (r: Application) => string; confirm: boolean };
const PRIMARY: Primary[] = [
  { action: "approve_prefill", label: () => "Approve prefill snapshot", confirm: true },
  { action: "prefill", label: () => "Prefill approved fields through MCP", confirm: true },
  {
    action: "approve_submission",
    label: () => "I reviewed the prefilled form — continue",
    confirm: true,
  },
  {
    action: "record_submission",
    label: (r) => (r.is_demo ? "Record demo completion" : "Record my submission"),
    confirm: true,
  },
  { action: "start_tracking", label: () => "Activate application tracking", confirm: false },
  { action: "prepare", label: () => "Prepare application", confirm: false },
  { action: "retry", label: () => "Retry preparation with current facts", confirm: false },
];
function primaryAction(record: Application) {
  return PRIMARY.find(
    (p) =>
      record.allowed_actions.includes(p.action) &&
      !(p.action === "prepare" && record.draft && !record.stale),
  );
}

/** One quiet line instead of a second stepper: where this application is now. */
function StageLine({ steps }: { steps: StepItem[] }) {
  const current = Math.max(
    0,
    steps.findIndex((s) => s.state !== "done"),
  );
  const done = steps.every((s) => s.state === "done");
  return (
    <div className="k-stageline" aria-label="Application stages">
      <span className="k-stageline-dots" aria-hidden="true">
        {steps.map((s) => (
          <i key={s.id} data-state={s.state} />
        ))}
      </span>
      <span>
        {done ? (
          "All stages complete"
        ) : (
          <>
            Stage {current + 1} of {steps.length} · <b>{steps[current]!.label}</b>
            {steps[current + 1] ? <> · next: {steps[current + 1]!.label}</> : null}
          </>
        )}
      </span>
    </div>
  );
}

function Issues({ record }: { record: Application }) {
  return (
    <>
      {record.stale && (
        <IssueCard tone="warn" title="Your profile changed since this draft">
          <p>
            Prepare a fresh draft (More → Prepare a fresh draft) so the form uses your current
            confirmed facts.
          </p>
        </IssueCard>
      )}
      {record.recovery.reconcile_required && (
        <IssueCard tone="bad" title="The last portal action has an uncertain outcome">
          <p>Reconcile its receipt (More → Reconcile previous action) before retrying prefill.</p>
        </IssueCard>
      )}
      {record.status === "partially_completed" && (
        <IssueCard tone="warn" title="Partial prefill preserved">
          <p>
            Some fields or uploads were skipped. Retrying sends only the unfinished work (More →
            Retry skipped prefill work).
          </p>
        </IssueCard>
      )}
      {record.status === "waiting_for_user" && (
        <IssueCard tone="warn" title="The portal is waiting for you">
          <p>
            Complete the manual step it asked for (for example signing in), then choose More →
            Reconnect after completing manual step.
          </p>
        </IssueCard>
      )}
      {record.error_code && record.status !== "partially_completed" && (
        <IssueCard tone="bad" title={`Stopped: ${words(record.error_code)}`}>
          <p>
            Inspect any existing portal prefill before retrying. Details are under “How this was
            prepared”.
          </p>
        </IssueCard>
      )}
    </>
  );
}

function ConfirmDialog({
  pending,
  record,
  onCancel,
  onConfirm,
}: {
  pending: { action: string } | null;
  record: Application;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={!!pending} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirm: {words(pending?.action ?? "")}</AlertDialogTitle>
          <AlertDialogDescription>
            {record.is_demo
              ? "This is a local mock application. "
              : "This uses your configured application adapter. "}
            {pending?.action === "record_submission"
              ? "Confirm that you personally completed the submission. This is your report, not independent verification."
              : "Review the fields, attachments and destination first. Nothing here submits an application automatically."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Go back</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Confirm action</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function AuditContent({ record }: { record: Application }) {
  const audit = useQuery({
    queryKey: ["application-audit", record.id, record.revision],
    queryFn: ({ signal }) => api.applicationAudit(record.id, signal),
  });
  const tools = useQuery({
    queryKey: ["application-tools", record.id],
    queryFn: ({ signal }) => api.applicationTools(record.id, signal),
    retry: false,
  });
  const ms = Object.entries(record.milestones).filter(([k, val]) => k.endsWith("_at") && val);
  return (
    <>
      <DrawerSection title="Agents and steps">
        <ul className="k-list">
          {record.tasks.map((t, i) => (
            <li key={`${t.name}-${i}`}>
              <StatusPill
                tone={t.status === "completed" ? "good" : t.status === "failed" ? "bad" : "neutral"}
              >
                {words(t.status)}
              </StatusPill>
              <span>{words(t.name)}</span>
              <small>{words(t.method)}</small>
            </li>
          ))}
          {!record.tasks.length && <li>No steps recorded yet.</li>}
        </ul>
        {record.draft && (
          <p className="k-subtle mt-2">
            Optional six-agent AI review:{" "}
            {String(record.draft.ai_review["status"] ?? "not_selected").replaceAll("_", " ")}.
          </p>
        )}
      </DrawerSection>
      {record.draft && (
        <DrawerSection title="Portal connection (MCP)">
          <p aria-label="MCP connection status">
            {words(record.draft.connection.status)} · {words(record.draft.connection.form_source)}
          </p>
          <TechnicalDetails
            data={tools.data ?? tools.error ?? "Loading…"}
            label="Discovered MCP tools"
          />
        </DrawerSection>
      )}
      {record.draft && (
        <DrawerSection title="Job requirements used">
          <p>
            <b>Required:</b>{" "}
            {record.draft.requirements.required_skills.join(", ") || "Not specified"}
          </p>
          <p>
            <b>Your matching skills:</b>{" "}
            {record.draft.requirements.matched_skills.join(", ") || "None recorded"}
          </p>
          <p>
            <b>No evidence yet:</b>{" "}
            {record.draft.requirements.missing_skill_evidence.join(", ") || "None"}
          </p>
        </DrawerSection>
      )}
      {ms.length > 0 && (
        <DrawerSection title="Milestones">
          <ul className="k-list">
            {ms.map(([k, val]) => (
              <li key={k}>
                <span>{sentence(k.replace(/_at$/, ""))}</span>
                <small>{new Date(String(val)).toLocaleString()}</small>
              </li>
            ))}
          </ul>
        </DrawerSection>
      )}
      {record.warnings.length > 0 && (
        <DrawerSection title="Warnings">
          <ul className="k-list">
            {record.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </DrawerSection>
      )}
      <TechnicalDetails
        label="Application audit data"
        data={{
          persisted_audit: audit.data,
          approval: record.approval,
          receipt: record.receipt,
          validation: record.draft?.validation,
          ai_review: record.draft?.ai_review,
          match_context: record.match_context,
        }}
      />
    </>
  );
}
