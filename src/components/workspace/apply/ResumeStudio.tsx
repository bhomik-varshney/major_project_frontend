import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Download, MoreHorizontal, PenLine } from "lucide-react";
import { api } from "@/services/api/client";
import type { Application } from "@/services/api/application-types";
import type { TailoredResume } from "@/services/api/resume-tailoring-types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ErrorNotice } from "../shared";
import {
  ActionBar,
  DrawerSection,
  IssueCard,
  StatusPill,
  TechnicalDetails,
  VersionMenu,
  WhyButton,
  type Tone,
} from "../kit";
import { downloadBlob, sentence, words } from "../kit-utils";
import { PreviewPane } from "./PreviewPane";

const TONE: Record<string, Tone> = {
  needs_review: "warn",
  approved: "good",
  attached: "good",
  failed: "bad",
  validation_failed: "bad",
  cancelled: "neutral",
};

/** Tailor, preview, approve and attach a one-page resume, without leaving the job. */
export function ResumeStudio({ app, onChange }: { app: Application; onChange: () => void }) {
  const cache = useQueryClient();
  const [selected, setSelected] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [allowTrim, setAllowTrim] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const versions = useQuery({
    queryKey: ["opportunity", "resumes", app.id],
    queryFn: () => api.tailoredResumes(app.id),
    refetchInterval: (q) => (q.state.data?.some((r) => r.operation_active) ? 1500 : false),
  });
  const list = versions.data ?? [];
  const resume = list.find((r) => r.id === selected) ?? list[0];

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    setError(undefined);
    try {
      await task();
      setReviewed(false);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
      await cache.invalidateQueries({ queryKey: ["opportunity", "resumes", app.id] });
      onChange();
    }
  }
  const start = () =>
    run(async () => {
      const latest = await api.application(app.id);
      const row = await api.startResumeTailoring(app.id, {
        expected_application_revision: latest.revision,
        template: "supplied-navy-v1",
        input_mode: "confirmed_profile",
        use_ai: useAI,
        allow_external_processing: useAI,
        allow_trim: allowTrim,
        regenerate_section: "all",
        edits: {},
      });
      setSelected(row.id);
    });
  const act = (action: "approve" | "attach" | "cancel" | "compile") =>
    run(async () => {
      if (!resume) return;
      const latest = await api.application(app.id);
      await api.tailoredResumeAction(resume.id, {
        action,
        expected_revision: resume.revision,
        expected_application_revision: latest.revision,
        reviewed,
      });
    });
  const download = (kind: "pdf" | "source") =>
    resume &&
    void api
      .tailoredResumeArtifact(resume.id, kind)
      .then((b) =>
        downloadBlob(b, `tailored-resume-v${resume.version}.${kind === "pdf" ? "pdf" : "tex"}`),
      )
      .catch(setError);

  const report = resume?.data.report;
  const overflow = resume?.error_code === "resume_insufficient_space";
  const pages = resume?.data.render?.quality?.page_count;
  const qualityIssues = resume?.data.render?.quality?.issues ?? [];
  const longest = (resume?.data.draft?.entries ?? [])
    .flatMap((e) => e.bullets.map((b) => ({ entry: e.title, text: b.text })))
    .sort((a, b) => b.text.length - a.text.length)
    .slice(0, 3);

  return (
    <div className="k-studio">
      <div className="k-studio-head">
        <div className="k-studio-title">
          <h3>Tailored resume</h3>
          {resume && (
            <StatusPill
              tone={resume.operation_active ? "active" : (TONE[resume.status] ?? "neutral")}
            >
              {sentence(resume.status)}
            </StatusPill>
          )}
        </div>
        <div className="k-studio-tools">
          {list.length > 1 && (
            <VersionMenu
              label="Resume version"
              versions={list}
              value={resume?.id}
              onChange={setSelected}
              tone={(st) => TONE[st] ?? "neutral"}
            />
          )}
          {resume && (
            <WhyButton
              title="How this resume was tailored"
              description="Entries are selected and ordered by ID from your confirmed facts. Wording is never invented."
            >
              <ResumeWhy resume={resume} />
            </WhyButton>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger className="k-icon-btn" aria-label="More resume options">
              <MoreHorizontal size={15} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={!resume?.pdf_available} onSelect={() => download("pdf")}>
                <Download size={14} /> Download PDF
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!resume?.source_available}
                onSelect={() => download("source")}
              >
                <Download size={14} /> Download LaTeX source
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/resume-tailoring" search={{ application: app.id }}>
                  <PenLine size={14} /> Advanced editor (section edits, templates)
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ActionBar
        note={
          resume?.status === "attached"
            ? "Attached. Select it in the Apply step's form to send it."
            : "Approve the exact version you reviewed. Your original resume is never changed."
        }
      >
        <fieldset disabled={busy || !!resume?.operation_active} className="contents">
          {resume?.status === "needs_review" && (
            <label className="k-check">
              <input
                type="checkbox"
                checked={reviewed}
                onChange={(e) => setReviewed(e.target.checked)}
              />
              I reviewed the facts, order and one-page PDF.
            </label>
          )}
          {resume?.operation_active && (
            <button type="button" className="k-btn" onClick={() => void act("cancel")}>
              Cancel
            </button>
          )}
          {(!resume ||
            ["failed", "attached", "cancelled", "validation_failed"].includes(resume.status)) && (
            <>
              <label className="k-check">
                <input
                  type="checkbox"
                  checked={useAI}
                  onChange={(e) => setUseAI(e.target.checked)}
                />
                Use AI agents (Groq)
              </label>
              <label
                className="k-check"
                title="Only if layout steps cannot fit one page. The removal is listed in Why?"
              >
                <input
                  type="checkbox"
                  checked={allowTrim}
                  onChange={(e) => setAllowTrim(e.target.checked)}
                />
                Allow trimming the least relevant project
              </label>
              <button
                type="button"
                className={`k-btn ${resume ? "" : "is-primary"}`}
                onClick={() => void start()}
              >
                {resume ? "Create another version" : "Tailor my resume"}
              </button>
            </>
          )}
          {resume?.status === "needs_review" && (
            <button
              type="button"
              className="k-btn is-primary"
              disabled={!reviewed}
              onClick={() => void act("approve")}
            >
              Approve resume
            </button>
          )}
          {resume?.status === "approved" && (
            <button type="button" className="k-btn is-primary" onClick={() => void act("attach")}>
              Attach to application
            </button>
          )}
        </fieldset>
      </ActionBar>

      <div className="k-studio-grid">
        <PreviewPane
          identity={
            resume?.preview_available
              ? `${resume.id}:${resume.revision}`
              : resume?.draft_preview_available
                ? `${resume.id}:${resume.revision}:draft`
                : null
          }
          load={
            resume?.preview_available
              ? () => api.tailoredResumeArtifact(resume.id, "preview")
              : resume?.draft_preview_available
                ? () => api.tailoredResumeArtifact(resume.id, "draft-preview")
                : null
          }
          busy={resume?.operation_active ? `${sentence(resume.stage || "Tailoring")}…` : null}
          label="Tailored resume preview"
          banner={
            resume?.draft_preview_available ? (
              <span className="k-preview-flag is-bad">
                {overflow
                  ? `Draft · page 1 of ${pages ?? 2} — does not fit one page`
                  : "Draft · failed PDF quality checks"}
              </span>
            ) : resume?.status === "attached" ? (
              <span className="k-preview-flag is-good">Attached to this application</span>
            ) : null
          }
          empty={<p>Your one-page tailored resume will appear here.</p>}
        />

        <div className="k-studio-side">
          {error ? <ErrorNotice error={error} /> : null}
          {!resume && !versions.isPending && (
            <div className="k-side-intro">
              <p>
                Agents rank your confirmed entries against this job, order them and pick the
                strongest bullets. Nothing is rewritten; it must fit one page.
              </p>
            </div>
          )}
          {overflow && resume && (
            <IssueCard tone="bad" title="Your content does not fit on one page">
              <p>
                All internships, projects and skills are kept, so the layout overflowed after{" "}
                {resume.data.render?.attempts.length ?? 3} attempts. Shorten the longest bullets in
                your profile, or tick “Allow trimming the least relevant project” and create another
                version.
              </p>
              {longest.length > 0 && (
                <ul className="k-mini-list">
                  {longest.map((b, i) => (
                    <li key={i}>
                      <b>{b.entry}</b> · {b.text.length} characters
                    </li>
                  ))}
                </ul>
              )}
              <div className="k-issue-actions">
                <Link to="/profile" className="k-btn">
                  Edit bullets in profile
                </Link>
                <Link to="/resume-tailoring" search={{ application: app.id }} className="k-btn">
                  Edit this version
                </Link>
              </div>
            </IssueCard>
          )}
          {resume?.status === "failed" && !overflow && (
            <IssueCard tone="bad" title="This version did not pass the PDF checks">
              <p>
                {qualityIssues.length
                  ? `Failed checks: ${qualityIssues.map(words).join(", ")}.`
                  : resume.error_code
                    ? sentence(resume.error_code)
                    : "Create another version to try again."}{" "}
                Nothing was approved or attached. Create another version, or open the advanced
                editor to adjust it.
              </p>
            </IssueCard>
          )}
          {report && (
            <>
              {report.keywords_addressed.length > 0 && (
                <section className="k-side-block">
                  <h4>Job keywords covered</h4>
                  <div className="k-chips">
                    {report.keywords_addressed.map((k) => (
                      <span key={k} className="k-chip is-good">
                        {k}
                      </span>
                    ))}
                  </div>
                </section>
              )}
              <section className="k-side-block">
                <h4>Order on the page</h4>
                <ol className="k-order">
                  {report.selected
                    .filter((s) => s.section !== "skills")
                    .map((s) => (
                      <li key={s.id}>
                        <span>{s.title}</span>
                        <small>{words(s.section)}</small>
                      </li>
                    ))}
                </ol>
                {report.selected.some((s) => s.section === "skills") && (
                  <p className="k-subtle">
                    Skills:{" "}
                    {report.selected
                      .filter((s) => s.section === "skills")
                      .map((s) => s.title)
                      .join(", ")}
                  </p>
                )}
              </section>
              {report.warnings.length > 0 && <p className="k-note-warn">{report.warnings[0]}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ResumeWhy({ resume }: { resume: TailoredResume }) {
  const r = resume.data.report;
  const plan = r?.relevance_plan ?? resume.data.catalog?.relevance_plan;
  const q = resume.data.render?.quality;
  const last = resume.data.render?.attempts.at(-1);
  return (
    <>
      {plan && (
        <DrawerSection title="Job requirements and your evidence">
          <ul className="k-list">
            {plan.required.map((req) => (
              <li key={req.skill}>
                <StatusPill tone={req.status === "supported" ? "good" : "warn"}>
                  {words(req.status)}
                </StatusPill>
                <span>{req.skill}</span>
                <small>
                  {req.evidence.length} source{req.evidence.length === 1 ? "" : "s"}
                </small>
              </li>
            ))}
          </ul>
          <p className="k-subtle">{plan.message}</p>
        </DrawerSection>
      )}
      {r && (
        <DrawerSection title="Why each entry is placed where it is">
          <ul className="k-list">
            {r.selected.map((s) => (
              <li key={s.id}>
                <span>
                  <b>{s.title}</b> — {s.reason}
                </span>
                <small>relevance {Math.round(s.relevance * 100)}%</small>
              </li>
            ))}
          </ul>
        </DrawerSection>
      )}
      {r && r.omitted.length > 0 && (
        <DrawerSection title="Left out">
          <ul className="k-list">
            {r.omitted.map((o) => (
              <li key={o.id}>
                <span>
                  <b>{o.title}</b> — {o.reason}
                </span>
              </li>
            ))}
          </ul>
        </DrawerSection>
      )}
      {(resume.data.render?.corrections?.length || last?.layout) && (
        <DrawerSection title="Adjustments to fit one page">
          {last?.layout && (
            <p>
              Final layout: {last.layout.margin_in}in margins · {last.layout.body_font_pt}pt text
              {last.layout.merged_skills ? " · skill groups paired" : ""} · attempt {last.attempt}
            </p>
          )}
          <ul className="k-list">
            {(resume.data.render?.corrections ?? []).map((c, i) => (
              <li key={i}>{c.reason}</li>
            ))}
          </ul>
        </DrawerSection>
      )}
      {q && (
        <DrawerSection title="PDF checks">
          <p>
            {q.page_count} page{q.page_count === 1 ? "" : "s"} · {q.body_font_pt ?? "–"}pt body ·
            selectable text {q.selectable_text ? "yes" : "no"} · fonts embedded{" "}
            {q.fonts_embedded ? "yes" : "no"}
          </p>
          {q.issues.length > 0 && (
            <p className="text-[var(--tone-bad)]">Issues: {q.issues.map(words).join(", ")}</p>
          )}
          <p className="k-subtle">{q.ats_observations}</p>
        </DrawerSection>
      )}
      {resume.data.provider?.agents && (
        <DrawerSection title="Agents">
          <ul className="k-list">
            {resume.data.provider.agents.map((a) => (
              <li key={a.name}>
                <StatusPill tone={a.status === "completed" ? "good" : "neutral"}>
                  {words(a.status)}
                </StatusPill>
                <span>{a.name}</span>
              </li>
            ))}
          </ul>
        </DrawerSection>
      )}
      <TechnicalDetails
        label="Tailoring audit data"
        data={{
          validation: resume.data.validation,
          render: resume.data.render,
          history: resume.data.history,
          tasks: resume.tasks,
        }}
      />
    </>
  );
}
