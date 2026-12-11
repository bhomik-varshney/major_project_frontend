import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Check } from "lucide-react";
import { api } from "@/services/api/client";
import type { Application } from "@/services/api/application-types";
import { ErrorNotice } from "../shared";
import { StatusPill } from "../kit";
import { sentence, statusTone, words } from "../kit-utils";

const OUTCOMES = [
  "recruiter_review",
  "assessment",
  "interview",
  "offer",
  "accepted",
  "rejected",
  "withdrawn",
  "closed",
];

export function TrackStep({ record, refresh }: { record: Application; refresh: () => void }) {
  const [kind, setKind] = useState("note");
  const [note, setNote] = useState("");
  const [due, setDue] = useState("");
  const [next, setNext] = useState("interview");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const timeline = useQuery({
    queryKey: ["application-timeline", record.id, record.revision],
    queryFn: ({ signal }) => api.applicationTimeline(record.id, signal),
  });
  const locked = busy || record.operation_active;

  async function add() {
    setBusy(true);
    setError(undefined);
    try {
      await api.applicationTracking(record.id, {
        expected_revision: record.revision,
        kind,
        text: note,
        ...(kind === "status" ? { status: next } : {}),
        ...(due && kind !== "status" && kind !== "note"
          ? { due_at: new Date(due).toISOString() }
          : {}),
      });
      setNote("");
      setDue("");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
      refresh();
    }
  }

  const open = record.tracking.tasks.filter((t) => !t.completed);
  // Collapse runs of progress ticks ("Completed 7 of 10") and repeated states into one entry.
  const events = [...(timeline.data ?? [])].reverse().filter((e, i, list) => {
    const prev = list[i - 1];
    if (!prev) return true;
    const key = (x: typeof e) => `${x.type}|${x.payload.kind ?? ""}|${x.payload.status ?? ""}`;
    return key(prev) !== key(e) || !!e.payload.text;
  });

  return (
    <div className="k-track">
      <div className="k-track-main">
        <div className="k-apply-status">
          <span aria-label="Application state">
            <StatusPill tone={statusTone(record.status)}>{sentence(record.status)}</StatusPill>
          </span>
        </div>
        <section className="k-card">
          <h3>Add an update</h3>
          <fieldset disabled={locked} className="k-form-grid">
            <label>
              Timeline entry
              <select
                aria-label="Timeline entry"
                className="k-input"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="note">Note</option>
                <option value="deadline">Deadline</option>
                <option value="follow_up">Follow-up</option>
                <option value="interview">Interview stage</option>
                <option value="status">Outcome / status</option>
              </select>
            </label>
            {kind === "status" ? (
              <label>
                New application status
                <select
                  aria-label="New application status"
                  className="k-input"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                >
                  {OUTCOMES.map((s) => (
                    <option key={s} value={s}>
                      {sentence(s)}
                    </option>
                  ))}
                </select>
              </label>
            ) : kind !== "note" ? (
              <label>
                Due date and time
                <input
                  type="datetime-local"
                  className="k-input"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </label>
            ) : (
              <span />
            )}
            <label className="col-span-full">
              Note or stage details
              <textarea
                className="k-input"
                rows={3}
                maxLength={2000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <div className="col-span-full flex justify-end">
              <button
                type="button"
                className="k-btn is-primary"
                disabled={
                  (kind === "note" && !note) || (!["note", "status"].includes(kind) && !due)
                }
                onClick={() => void add()}
              >
                Add timeline entry
              </button>
            </div>
          </fieldset>
          {error ? <ErrorNotice error={error} /> : null}
        </section>

        <section className="k-card">
          <h3>Follow-ups and deadlines</h3>
          {!record.tracking.tasks.length && (
            <p className="k-subtle">No follow-ups or deadlines yet.</p>
          )}
          <ul className="k-tasks">
            {[...open, ...record.tracking.tasks.filter((t) => t.completed)].map((task) => (
              <li key={task.id} data-done={task.completed || undefined}>
                <CalendarClock size={15} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <strong>{task.text || sentence(task.kind)}</strong>
                  <small>
                    {sentence(task.kind)} · {new Date(task.due_at).toLocaleString()}
                  </small>
                </div>
                {task.completed ? (
                  <StatusPill tone="good">Done</StatusPill>
                ) : (
                  <button
                    type="button"
                    className="k-btn"
                    disabled={locked}
                    onClick={() => {
                      setBusy(true);
                      void api
                        .completeApplicationTask(record.id, task.id, record.revision)
                        .catch(setError)
                        .finally(() => {
                          setBusy(false);
                          refresh();
                        });
                    }}
                  >
                    <Check size={13} /> Mark complete
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="k-card k-track-timeline" aria-label="Application timeline">
        <h3>Timeline</h3>
        {timeline.isError && (
          <ErrorNotice error={timeline.error} retry={() => void timeline.refetch()} />
        )}
        <ol className="k-timeline">
          {events.map((e) => (
            <li key={e.seq}>
              <i aria-hidden="true" />
              <div>
                <strong>
                  {sentence(e.payload.kind || e.payload.status || e.type.toLowerCase())}
                </strong>
                {e.payload.text && (
                  <p className="whitespace-pre-wrap break-words">{e.payload.text}</p>
                )}
                {e.payload.message && <p className="k-subtle">{e.payload.message}</p>}
                {e.payload.total !== undefined && (
                  <p className="k-subtle">
                    Completed {e.payload.completed} of {e.payload.total}
                  </p>
                )}
                {e.payload.due_at && (
                  <p className="text-accent">
                    Scheduled {new Date(e.payload.due_at).toLocaleString()}
                  </p>
                )}
                <time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString()}</time>
              </div>
            </li>
          ))}
          {!events.length && <li className="k-subtle">No events yet.</li>}
        </ol>
        <p className="k-subtle">{words(record.lifecycle_status)}</p>
      </section>
    </div>
  );
}
