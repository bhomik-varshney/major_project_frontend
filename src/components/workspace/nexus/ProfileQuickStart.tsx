import { useState, type CSSProperties, type DragEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, CheckCircle2, Loader2, UploadCloud } from "lucide-react";
import { api } from "@/services/api/client";
import type { Profile, Summary } from "@/services/api/types";
import { ErrorNotice } from "../shared";

const completionFields: [keyof Profile, string][] = [
  ["name", "Name"],
  ["email", "Email"],
  ["location", "Location"],
  ["career_objective", "Career objective"],
  ["education", "Education"],
  ["skills", "Skills"],
  ["projects", "Projects"],
  ["preferred_roles", "Preferred roles"],
  ["preferred_locations", "Preferred locations"],
  ["experience_level", "Experience level"],
];

/** Profile completeness plus resume upload, so the most common first step happens here. */
export function ProfileQuickStart({
  summary,
  profile,
}: {
  summary: Summary;
  profile: Profile | null | undefined;
}) {
  const cache = useQueryClient();
  const [state, setState] = useState<"idle" | "uploading" | "done">("idle");
  const [uploaded, setUploaded] = useState("");
  const [error, setError] = useState<unknown>();
  const [dragging, setDragging] = useState(false);
  const missing = profile
    ? completionFields
        .filter(([key]) => {
          const value = profile[key];
          return Array.isArray(value) ? value.length === 0 : !value;
        })
        .map(([, label]) => label)
    : completionFields.map(([, label]) => label);

  async function upload(file?: File) {
    if (!file) return;
    setState("uploading");
    setError(undefined);
    try {
      const doc = await api.upload(file);
      setUploaded(doc.filename);
      setState("done");
      void cache.invalidateQueries({ queryKey: ["career"] });
    } catch (e) {
      setError(e);
      setState("idle");
    }
  }
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void upload(event.dataTransfer.files[0]);
  };

  return (
    <section className="career-panel nexus-quickstart" aria-labelledby="quickstart-title">
      <div className="nexus-panel-head">
        <div>
          <p className="eyebrow">Your profile</p>
          <h2 id="quickstart-title">Your foundation</h2>
        </div>
        <Link to="/profile" className="nexus-text-link">
          Edit
          <ArrowUpRight size={13} />
        </Link>
      </div>
      <div className="nexus-quickstart-ring">
        <span
          className="nexus-ring"
          style={{ "--completion": `${summary.profile_completion}%` } as CSSProperties}
          role="img"
          aria-label={`Profile completion: ${summary.profile_completion}%`}
        >
          <span>{summary.profile_completion}%</span>
        </span>
        <div>
          <strong>
            {missing.length
              ? `${missing.length} ${missing.length === 1 ? "field" : "fields"} to add`
              : "Every field is filled in"}
          </strong>
          <p>
            {missing.length
              ? missing.slice(0, 4).join(", ") + (missing.length > 4 ? "…" : "")
              : summary.verification_state === "verified"
                ? "Facts confirmed by you."
                : "Confirm your facts before matching."}
          </p>
        </div>
      </div>
      <label
        htmlFor="nexus-resume-upload"
        className={`nexus-dropzone ${dragging ? "is-dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          id="nexus-resume-upload"
          type="file"
          accept=".pdf,.docx,.txt"
          className="sr-only"
          disabled={state === "uploading"}
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {state === "uploading" ? (
          <>
            <Loader2 size={20} className="animate-spin" aria-hidden="true" />
            <strong>Uploading…</strong>
          </>
        ) : state === "done" ? (
          <>
            <CheckCircle2 size={20} aria-hidden="true" />
            <strong>{uploaded} is saved</strong>
            <span>Next, extract its details and review them.</span>
          </>
        ) : (
          <>
            <UploadCloud size={20} aria-hidden="true" />
            <strong>Upload a resume</strong>
            <span>PDF, DOCX or TXT. Drop it here or choose a file.</span>
          </>
        )}
      </label>
      {state === "done" && (
        <Link to="/documents" className="btn-rose">
          Extract and review details
          <ArrowUpRight size={14} />
        </Link>
      )}
      {error ? <ErrorNotice error={error} /> : null}
    </section>
  );
}
