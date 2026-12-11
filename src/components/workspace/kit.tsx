/**
 * Shared building blocks for the redesigned workspace tabs.
 * Everything explanatory lives behind <WhyButton>, so the main view stays calm
 * while the evidence, audits and raw data remain one click away.
 */
import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Info,
  Loader2,
  OctagonAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type Tone = "good" | "warn" | "bad" | "info" | "neutral" | "active";

export function StatusPill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`k-pill is-${tone}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

export type StepState = "done" | "now" | "todo" | "blocked";
export type StepItem = { id: string; label: string; state: StepState; hint?: string };

/** Numbered stepper. With `onSelect` it becomes navigation (e.g. the job hub). */
export function Stepper({
  steps,
  current,
  onSelect,
  label,
  compact = false,
}: {
  steps: StepItem[];
  current?: string;
  onSelect?: (id: string) => void;
  label: string;
  compact?: boolean;
}) {
  return (
    <ol className={`k-stepper ${compact ? "is-compact" : ""}`} aria-label={label}>
      {steps.map((s, i) => {
        const body = (
          <>
            <span className="k-step-dot" aria-hidden="true">
              {s.state === "done" ? (
                <Check size={12} />
              ) : s.state === "blocked" ? (
                <X size={12} />
              ) : (
                i + 1
              )}
            </span>
            <span className="k-step-text">
              <span>{s.label}</span>
              {s.hint && <small>{s.hint}</small>}
            </span>
            <span className="sr-only">
              {s.state === "done"
                ? "done"
                : s.state === "now"
                  ? "in progress"
                  : s.state === "blocked"
                    ? "blocked"
                    : "not started"}
            </span>
          </>
        );
        return (
          <li key={s.id} data-state={s.state} data-current={current === s.id || undefined}>
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(s.id)}
                aria-current={current === s.id ? "step" : undefined}
              >
                {body}
              </button>
            ) : (
              <div aria-current={current === s.id ? "step" : undefined}>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const ISSUE_ICON = { warn: AlertTriangle, bad: OctagonAlert, info: Info, good: Check };

/** A problem stated as: what happened, why, and what to do next. */
export function IssueCard({
  tone = "warn",
  title,
  children,
  actions,
}: {
  tone?: "warn" | "bad" | "info" | "good";
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const Icon = ISSUE_ICON[tone];
  return (
    <div className={`k-issue is-${tone}`} role={tone === "bad" ? "alert" : "status"}>
      <Icon size={17} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <strong>{title}</strong>
        {children && <div className="k-issue-body">{children}</div>}
        {actions && <div className="k-issue-actions">{actions}</div>}
      </div>
    </div>
  );
}

/** Opens a side drawer with the explanation behind something on screen. */
export function WhyButton({
  title,
  description,
  children,
  label = "Why?",
  className = "",
}: {
  title: string;
  description?: string;
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`k-why ${className}`} onClick={() => setOpen(true)}>
        <Sparkles size={12} aria-hidden="true" />
        {label}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="k-drawer w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <p className="k-eyebrow">Explainability</p>
            <SheetTitle className="font-display text-3xl font-normal">{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </SheetHeader>
          <div className="k-drawer-body">{open && children}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function DrawerSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="k-drawer-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

/** Raw data for auditors, collapsed by default. */
export function TechnicalDetails({
  data,
  label = "Technical details",
}: {
  data: unknown;
  label?: string;
}) {
  return (
    <details className="k-tech">
      <summary>{label}</summary>
      <pre aria-label={label}>{JSON.stringify(data, null, 2)}</pre>
    </details>
  );
}

/** Sticky bar holding the one primary action of a view. */
export function ActionBar({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="k-actionbar">
      {note && <p className="k-actionbar-note">{note}</p>}
      <div className="k-actionbar-buttons">{children}</div>
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <p className="k-loading" role="status">
      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
      {label}
    </p>
  );
}

/** Styled version picker (replaces the native select). */
export function VersionMenu({
  versions,
  value,
  onChange,
  label,
  tone,
}: {
  versions: { id: string; version: number; status: string }[];
  value: string | undefined;
  onChange: (id: string) => void;
  label: string;
  tone: (status: string) => Tone;
}) {
  const current = versions.find((v) => v.id === value) ?? versions[0];
  if (!current) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="k-version" aria-label={label}>
        Version {current.version}
        <ChevronDown size={13} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {versions.map((v) => (
          <DropdownMenuItem
            key={v.id}
            onSelect={() => onChange(v.id)}
            className="justify-between gap-6"
          >
            <span>Version {v.version}</span>
            <StatusPill tone={tone(v.status)}>{v.status.replaceAll("_", " ")}</StatusPill>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
