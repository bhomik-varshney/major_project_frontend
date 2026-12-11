import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Download, MoreHorizontal, PenLine } from "lucide-react";
import { api } from "@/services/api/client";
import type { Application } from "@/services/api/application-types";
import {
  letterSections,
  type CoverLetter,
  type CoverStart,
} from "@/services/api/cover-letter-types";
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
  WhyButton,
  type Tone,
} from "../kit";
import { downloadBlob, sentence, words } from "../kit-utils";
import { PreviewPane } from "./PreviewPane";

const TONE: Record<string, Tone> = {
  draft_ready: "warn",
  waiting_for_signature: "warn",
  preview_ready: "warn",
  approved: "good",
  attached: "good",
  failed: "bad",
};
const today = () => new Date().toLocaleDateString("en-CA");

/** Write, preview, approve and attach an evidence-linked cover letter for this job. */
export function LetterStudio({ app, onChange }: { app: Application; onChange: () => void }) {
  const cache = useQueryClient();
  const [selected, setSelected] = useState("");
  const [tone, setTone] = useState<CoverStart["tone"]>("formal");
  const [length, setLength] = useState<CoverStart["length"]>("standard");
  const [useAI, setUseAI] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const versions = useQuery({
    queryKey: ["opportunity", "letters", app.id],
    queryFn: () => api.coverLetters(app.id),
    refetchInterval: (q) => (q.state.data?.some((r) => r.operation_active) ? 1500 : false),
  });
  const list = versions.data ?? [];
  const letter = list.find((l) => l.id === selected) ?? list[0];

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
      await cache.invalidateQueries({ queryKey: ["opportunity", "letters", app.id] });
      onChange();
    }
  }
  const write = () =>
    run(async () => {
      const latest = await api.application(app.id);
      const row = await api.createCoverLetter(app.id, {
        expected_application_revision: latest.revision,
        document_date: today(),
        tone,
        length,
        use_ai: useAI,
        allow_external_processing: useAI,
        // Signatures are set up in the advanced editor; the quick path renders without one.
        include_signature: false,
        signature_approved: false,
        signature_width_mm: 38,
        regenerate_section: "all",
        user_text_confirmed: false,
      });
      setSelected(row.id);
    });
  const act = (action: "render" | "approve" | "attach" | "cancel") =>
    run(async () => {
      if (!letter) return;
      const latest = await api.application(app.id);
      await api.coverAction(letter.id, {
        action,
        expected_revision: letter.revision,
        expected_application_revision: latest.revision,
        reviewed,
        include_signature: letter.data.signature?.included ?? false,
        signature_approved: letter.data.signature?.approved_by_user ?? false,
        signature_width_mm: letter.data.signature?.width_mm ?? 38,
        ...(letter.signature_id ? { signature_id: letter.signature_id } : {}),
      });
    });
  const download = (kind: "pdf" | "source") =>
    letter &&
    void api
      .coverArtifact(letter.id, kind)
      .then((b) =>
        downloadBlob(b, `cover-letter-v${letter.version}.${kind === "pdf" ? "pdf" : "tex"}`),
      )
      .catch(setError);

  const content = letter?.data.content;
  const canRender =
    !!letter &&
    !letter.operation_active &&
    ["waiting_for_signature", "draft_ready", "failed"].includes(letter.status) &&
    !!letter.data.validation?.valid;

  return (
    <div className="k-studio">
      <div className="k-studio-head">
        <div className="k-studio-title">
          <h3>Cover letter</h3>
          {letter && (
            <StatusPill
              tone={letter.operation_active ? "active" : (TONE[letter.status] ?? "neutral")}
            >
              {sentence(letter.status)}
            </StatusPill>
          )}
        </div>
        <div className="k-studio-tools">
          {list.length > 1 && (
            <select
              className="k-select"
              aria-label="Letter version"
              value={letter?.id}
              onChange={(e) => setSelected(e.target.value)}
            >
              {list.map((l) => (
                <option key={l.id} value={l.id}>
                  Version {l.version} · {words(l.status)}
                </option>
              ))}
            </select>
          )}
          {letter && (
            <WhyButton
              title="How this letter was written"
              description="Every claim must point to confirmed evidence from your profile."
            >
              <LetterWhy letter={letter} />
            </WhyButton>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger className="k-icon-btn" aria-label="More letter options">
              <MoreHorizontal size={15} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                disabled={!letter?.preview_available}
                onSelect={() => download("pdf")}
              >
                <Download size={14} /> Download PDF
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!letter?.preview_available}
                onSelect={() => download("source")}
              >
                <Download size={14} /> Download LaTeX source
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/cover-letters" search={{ application: app.id }}>
                  <PenLine size={14} /> Advanced editor (signature, edit paragraphs)
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="k-studio-grid">
        <PreviewPane
          identity={letter?.preview_available ? `${letter.id}:${letter.revision}` : null}
          load={letter?.preview_available ? () => api.coverArtifact(letter.id, "preview") : null}
          busy={letter?.operation_active ? `${sentence(letter.stage || "Writing")}…` : null}
          label="Cover letter preview"
          banner={
            letter?.status === "attached" ? (
              <span className="k-preview-flag is-good">Attached to this application</span>
            ) : null
          }
          empty={
            <p>
              {canRender
                ? "The text is ready. Render the PDF to preview it."
                : "Your cover letter PDF will appear here."}
            </p>
          }
        />

        <div className="k-studio-side">
          {error ? <ErrorNotice error={error} /> : null}
          {!letter && !versions.isPending && (
            <div className="k-side-intro">
              <p>
                Three agents pick evidence from your confirmed profile, write the letter and check
                every claim. Choose a tone and length to begin.
              </p>
              <div className="k-form-grid">
                <label>
                  Tone
                  <select
                    className="k-input"
                    value={tone}
                    onChange={(e) => setTone(e.target.value as CoverStart["tone"])}
                  >
                    <option value="formal">Formal</option>
                    <option value="concise">Concise</option>
                    <option value="warm">Warm</option>
                  </select>
                </label>
                <label>
                  Length
                  <select
                    className="k-input"
                    value={length}
                    onChange={(e) => setLength(e.target.value as CoverStart["length"])}
                  >
                    <option value="short">Short</option>
                    <option value="standard">Standard</option>
                    <option value="expanded">Expanded</option>
                  </select>
                </label>
              </div>
            </div>
          )}
          {letter?.status === "failed" && (
            <IssueCard
              tone="bad"
              title={sentence(letter.stage || "The letter could not be prepared")}
            >
              <p>
                {letter.data.validation?.issues[0] ??
                  "Write a new version, or open the advanced editor to fix a paragraph."}
              </p>
            </IssueCard>
          )}
          {content && (
            <section className="k-side-block">
              <h4>The letter · {letter?.data.validation?.word_count ?? "–"} words</h4>
              <div className="k-letter">
                {letterSections
                  .filter((k) => content[k])
                  .map((k) => {
                    const claims = content.claims.filter((c) => c.section === k).length;
                    return (
                      <p key={k}>
                        {content[k]}
                        {claims > 0 && (
                          <span className="k-claim" title="Claims linked to evidence">
                            {claims} source{claims === 1 ? "" : "s"}
                          </span>
                        )}
                      </p>
                    );
                  })}
              </div>
            </section>
          )}
        </div>
      </div>

      <ActionBar
        note={
          letter?.status === "attached"
            ? "Attached. Select it in the Apply step's form to send it."
            : "Nothing is sent. You approve the exact PDF before it can be attached."
        }
      >
        <fieldset disabled={busy || !!letter?.operation_active} className="contents">
          {letter?.status === "preview_ready" && (
            <label className="k-check">
              <input
                type="checkbox"
                checked={reviewed}
                onChange={(e) => setReviewed(e.target.checked)}
              />
              I reviewed the letter and its PDF.
            </label>
          )}
          {letter?.operation_active && (
            <button type="button" className="k-btn" onClick={() => void act("cancel")}>
              Cancel
            </button>
          )}
          {(!letter || ["failed", "attached", "cancelled"].includes(letter.status)) && (
            <>
              <label className="k-check">
                <input
                  type="checkbox"
                  checked={useAI}
                  onChange={(e) => setUseAI(e.target.checked)}
                />
                Use AI agents (Groq)
              </label>
              <button
                type="button"
                className={`k-btn ${letter ? "" : "is-primary"}`}
                onClick={() => void write()}
              >
                {letter ? "Write another version" : "Write cover letter"}
              </button>
            </>
          )}
          {canRender && (
            <button type="button" className="k-btn is-primary" onClick={() => void act("render")}>
              Render PDF preview
            </button>
          )}
          {letter?.status === "preview_ready" && (
            <button
              type="button"
              className="k-btn is-primary"
              disabled={!reviewed}
              onClick={() => void act("approve")}
            >
              Approve letter
            </button>
          )}
          {letter?.status === "approved" && (
            <button type="button" className="k-btn is-primary" onClick={() => void act("attach")}>
              Attach to application
            </button>
          )}
        </fieldset>
      </ActionBar>
    </div>
  );
}

function LetterWhy({ letter }: { letter: CoverLetter }) {
  const plan = letter.data.plan;
  const content = letter.data.content;
  const evidence = new Map((plan?.evidence ?? []).map((e) => [e.id, e]));
  return (
    <>
      {plan && (
        <DrawerSection title="Evidence chosen for this job">
          <ul className="k-list">
            {plan.selected_evidence_ids.map((id) => {
              const e = evidence.get(id);
              return e ? (
                <li key={id}>
                  <span>
                    <b>{e.label}</b> — {e.text}
                  </span>
                  <small>{Math.round(e.relevance * 100)}%</small>
                </li>
              ) : null;
            })}
          </ul>
          {plan.missing.length > 0 && (
            <p className="k-subtle">
              Requirements without evidence (not claimed): {plan.missing.join(", ")}
            </p>
          )}
        </DrawerSection>
      )}
      {content && content.claims.length > 0 && (
        <DrawerSection title="Every claim and its source">
          <ul className="k-list">
            {content.claims.map((c) => (
              <li key={c.id}>
                <span>“{c.text}”</span>
                <small>
                  {c.evidence_ids.map((id) => evidence.get(id)?.label ?? id).join(", ")}
                </small>
              </li>
            ))}
          </ul>
        </DrawerSection>
      )}
      {letter.data.validation && (
        <DrawerSection title="Validation">
          <p>
            {letter.data.validation.valid ? "Passed" : "Needs attention"} · grounding{" "}
            {letter.data.validation.grounding}
          </p>
          {[...letter.data.validation.issues, ...letter.data.validation.warnings].map((w) => (
            <p key={w} className="k-subtle">
              {w}
            </p>
          ))}
        </DrawerSection>
      )}
      {letter.data.provider?.agents && (
        <DrawerSection title="Agents">
          <ul className="k-list">
            {letter.data.provider.agents.map((a) => (
              <li key={a.name}>
                <StatusPill tone={a.status === "completed" ? "good" : "neutral"}>
                  {words(a.status)}
                </StatusPill>
                <span>{a.name}</span>
              </li>
            ))}
          </ul>
          <p className="k-subtle">
            Engine: {letter.data.provider.engine}
            {letter.data.provider.model ? ` · ${letter.data.provider.model}` : ""} ·{" "}
            {words(letter.data.provider.status)}
          </p>
        </DrawerSection>
      )}
      <TechnicalDetails
        label="Letter audit data"
        data={{ render: letter.data.render, history: letter.data.history, tasks: letter.tasks }}
      />
    </>
  );
}
