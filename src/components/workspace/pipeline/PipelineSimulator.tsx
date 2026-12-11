import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { api } from "@/services/api/client";
import type { ObservatoryAgent } from "@/services/api/observatory-types";
import { usePrefersReducedMotion } from "@/components/careeros/demo";
import { KIND_LABEL, PIPELINES, type Pipeline } from "./data";
import { Scene } from "./scenes";

const STEP_MS = 5200;
const HOLD_MS = 900;
const STORAGE_KEY = "ascendra.how-it-works.open";

function readOpen() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}
function writeOpen(value: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch {
    /* storage unavailable: preference simply isn't remembered */
  }
}

/** Shares the cache entry the Overview observatory already polls. */
function useLatestRun(pipeline: Pipeline) {
  const query = useQuery({
    queryKey: ["nexus", "observatory"],
    queryFn: ({ signal }) => api.observatory(signal),
    retry: false,
    refetchInterval: 30_000,
    enabled: pipeline.agents.length > 0,
  });
  const agents = (query.data?.agents || []).filter((a) => pipeline.agents.includes(a.id));
  const rank = (a: ObservatoryAgent) =>
    a.status === "Active" || a.status === "Retrying"
      ? 0
      : a.status === "Waiting for approval"
        ? 1
        : a.status === "Failed"
          ? 2
          : a.status === "Idle"
            ? 9
            : 3;
  return [...agents].sort((a, b) => rank(a) - rank(b))[0];
}

function LiveRun({ pipeline }: { pipeline: Pipeline }) {
  const run = useLatestRun(pipeline);
  if (!pipeline.agents.length) return null;
  if (!run || run.status === "Idle")
    return <span className="pl-live is-idle">No run yet · showing sample data</span>;
  const tone =
    run.status === "Active" || run.status === "Retrying"
      ? "is-active"
      : run.status === "Failed"
        ? "is-failed"
        : run.status === "Waiting for approval"
          ? "is-waiting"
          : "is-done";
  return (
    <Link
      to={run.href.split("?")[0] as "/dashboard"}
      className={`pl-live ${tone}`}
      title={run.task}
    >
      <i />
      <span className="truncate">
        Your latest run · <b>{run.status}</b>
        <span className="hidden xl:inline"> · {run.task}</span>
      </span>
    </Link>
  );
}

export function PipelineSimulator({ route }: { route: string }) {
  const pipeline = PIPELINES[route];
  const reduced = usePrefersReducedMotion();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const frame = useRef<number>(0);

  useEffect(() => setOpen(readOpen()), []);
  // A new tab starts its own walkthrough from the first step.
  useEffect(() => {
    setIndex(0);
    setProgress(0);
    setPlaying(readOpen());
  }, [route]);

  const steps = pipeline?.steps || [];
  const last = steps.length - 1;
  const rail = useRef<HTMLOListElement>(null);

  // Keep the current step visible in the (horizontally scrolling) rail without moving the page.
  useEffect(() => {
    const list = rail.current;
    const item = list?.children[index] as HTMLElement | undefined;
    if (!list || !item || !open) return;
    const left = item.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft || left + item.offsetWidth > list.scrollLeft + list.clientWidth)
      list.scrollTo({ left: left - 12, behavior: reduced ? "auto" : "smooth" });
  }, [index, open, reduced]);

  useEffect(() => {
    if (!open || !playing || !steps.length) return;
    if (reduced) {
      setProgress(1);
      const t = setTimeout(() => {
        if (index < last) setIndex(index + 1);
        else setPlaying(false);
      }, 3500 / speed);
      return () => clearTimeout(t);
    }
    let prev = performance.now();
    let held = 0;
    let local = progress;
    const tick = (now: number) => {
      const dt = now - prev;
      prev = now;
      if (local < 1) {
        local = Math.min(1, local + (dt * speed) / STEP_MS);
        setProgress(local);
      } else {
        held += dt;
        if (held >= HOLD_MS / speed) {
          if (index < last) {
            setIndex(index + 1);
            setProgress(0);
          } else setPlaying(false);
          return;
        }
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
    // progress is read once as the resume point; re-running on every frame would restart the loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, playing, index, speed, reduced, last]);

  if (!pipeline) return null;
  const step = steps[index];

  const go = (i: number) => {
    setIndex(Math.max(0, Math.min(last, i)));
    setProgress(reduced ? 1 : 0);
  };
  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    writeOpen(next);
    if (next) {
      setPlaying(true);
      if (index === last && progress >= 1) go(0);
    } else setPlaying(false);
  };
  const play = () => {
    if (index === last && progress >= 1) go(0);
    setPlaying(!playing);
  };

  return (
    <section
      className={`pl-panel ${open ? "is-open" : ""}`}
      aria-label={`How it works: ${pipeline.title}`}
    >
      <div className="pl-head">
        <span className="pl-head-icon">
          <Workflow className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="pl-eyebrow">How it works</p>
          <h2>{pipeline.title}</h2>
        </div>
        <LiveRun pipeline={pipeline} />
        <button type="button" className="pl-toggle" onClick={toggleOpen} aria-expanded={open}>
          {open ? "Hide" : "Watch it run"}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      <ol className="pl-rail" aria-label="Pipeline steps" ref={rail}>
        {steps.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              className={`pl-step is-${s.kind} ${i === index && open ? "is-current" : ""} ${open && i < index ? "is-done" : ""}`}
              aria-current={i === index && open ? "step" : undefined}
              onClick={() => {
                if (!open) {
                  setOpen(true);
                  writeOpen(true);
                }
                go(i);
                setPlaying(false);
              }}
            >
              <span className="pl-step-n">{i + 1}</span>
              <span className="pl-step-t">{s.title}</span>
              {i === index && open && (
                <i className="pl-step-progress" style={{ width: `${progress * 100}%` }} />
              )}
            </button>
          </li>
        ))}
      </ol>

      {open && step && (
        <div className="pl-body">
          <p className="pl-summary">{pipeline.summary}</p>
          <div className="pl-stage">
            <div className="pl-canvas">
              <Scene step={step} p={progress} index={index} />
              <span className="pl-sample">Sample data · real pipeline</span>
            </div>
            <aside className="pl-inspector" aria-live="polite">
              <span className={`pl-kind is-${step.kind}`}>{KIND_LABEL[step.kind]}</span>
              <h3>{step.agent}</h3>
              <dl>
                <div>
                  <dt>Method</dt>
                  <dd>{step.method}</dd>
                </div>
                <div>
                  <dt>Input → Output</dt>
                  <dd>
                    {step.input}
                    <ArrowRight className="mx-1 inline h-3 w-3 text-accent" />
                    {step.output}
                  </dd>
                </div>
              </dl>
              <p className="pl-guard">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                {step.guard}
              </p>
            </aside>
          </div>
          <div className="pl-controls">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Previous step"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="pl-play"
              onClick={play}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              disabled={index === last}
              aria-label="Next step"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                go(0);
                setPlaying(true);
              }}
              aria-label="Restart"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <span className="pl-count">
              Step {index + 1} of {steps.length}
            </span>
            <div className="pl-speed" role="group" aria-label="Speed">
              {[1, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={speed === s ? "is-on" : ""}
                  onClick={() => setSpeed(s)}
                  aria-pressed={speed === s}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
