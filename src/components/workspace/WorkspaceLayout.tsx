import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  CheckCheck,
  ChevronRight,
  Compass,
  FileText,
  LayoutDashboard,
  Menu,
  ChevronLeft,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { usePanelLight } from "@/hooks/use-panel-light";
import { AscendraMark } from "@/components/careeros/AscendraMark";
import { healthQuery, summaryQuery } from "@/services/api/queries";
import { api } from "@/services/api/client";
import { PipelineSimulator } from "./pipeline/PipelineSimulator";

/* Ordered as the career workflow: build the profile, find a direction, then apply. */
const navigation = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, group: "" },
  { to: "/profile", label: "My profile", icon: UserRound, group: "1 · Build your profile" },
  { to: "/documents", label: "Documents", icon: FileText, group: "1 · Build your profile" },
  {
    to: "/jobs",
    label: "Opportunities",
    icon: BriefcaseBusiness,
    group: "2 · Find your direction",
  },
  { to: "/matches", label: "My matches", icon: Target, group: "2 · Find your direction" },
  { to: "/skill-gaps", label: "Skill gaps", icon: Sparkles, group: "2 · Find your direction" },
  { to: "/opportunities", label: "Job workspace", icon: Compass, group: "3 · Apply" },
  { to: "/applications", label: "Applications", icon: CheckCheck, group: "3 · Apply" },
] as const;

/** Hub step → the pipeline that explains it. */
const STEP_PIPELINE: Record<string, string> = {
  fit: "/matches",
  gaps: "/skill-gaps",
  resume: "/resume-tailoring",
  letter: "/cover-letters",
  apply: "/applications",
  track: "/applications",
};

/** Observatory agent → the tab where its work happens. */
const AGENT_ROUTE: Record<string, string> = {
  resume: "/documents",
  search: "/matches",
  ranking: "/matches",
  gap: "/skill-gaps",
  // Tailoring and letters now live inside the job workspace.
  tailoring: "/opportunities",
  cover: "/opportunities",
  application: "/applications",
};

function useAgentActivity() {
  const observatory = useQuery({
    queryKey: ["nexus", "observatory"],
    queryFn: ({ signal }) => api.observatory(signal),
    retry: false,
    refetchInterval: 30_000,
  });
  const activity: Record<string, "active" | "waiting"> = {};
  for (const agent of observatory.data?.agents || []) {
    const route = AGENT_ROUTE[agent.id];
    if (!route) continue;
    if (agent.status === "Active" || agent.status === "Retrying") activity[route] = "active";
    else if (agent.status === "Waiting for approval" && !activity[route])
      activity[route] = "waiting";
  }
  return activity;
}

export function WorkspaceLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const hubStep = useRouterState({
    select: (state) => (state.location.search as { step?: string }).step,
  });
  // In the job workspace, "How it works" follows the step you are on.
  const explainRoute =
    pathname === "/opportunities" && hubStep && hubStep in STEP_PIPELINE
      ? STEP_PIPELINE[hubStep]!
      : pathname;
  const [open, setOpen] = useState(false);
  // Sidebar rail: your explicit choice wins; otherwise the job workspace gets the room.
  const [railPref, setRailPref] = useState<"rail" | "full" | null>(null);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ascendra.sidebar");
      if (saved === "rail" || saved === "full") setRailPref(saved);
    } catch {
      /* preference is optional */
    }
  }, []);
  const rail = railPref ? railPref === "rail" : pathname === "/opportunities";
  const toggleRail = () => {
    const next = rail ? "full" : "rail";
    setRailPref(next);
    try {
      localStorage.setItem("ascendra.sidebar", next);
    } catch {
      /* preference is optional */
    }
  };
  const health = useQuery(healthQuery);
  const summary = useQuery(summaryQuery);
  const [notifications, setNotifications] = useState(false);
  const root = usePanelLight();
  const activity = useAgentActivity();
  const page =
    navigation.find((item) => item.to === pathname)?.label ||
    ({
      "/settings": "Workspace settings",
      "/resume-tailoring": "Resume editor",
      "/cover-letters": "Cover letter editor",
    }[pathname] ??
      "Workspace");
  return (
    <div className={`career-workspace min-h-dvh bg-background ${rail ? "is-rail" : ""}`} ref={root}>
      <a className="career-skip" href="#workspace-main">
        Skip to content
      </a>
      {open && (
        <button
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <button
        type="button"
        className="career-rail-edge hidden lg:grid"
        onClick={toggleRail}
        aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
        title={rail ? "Expand sidebar" : "Collapse sidebar"}
      >
        {rail ? (
          <ChevronRight size={13} strokeWidth={2.2} aria-hidden="true" />
        ) : (
          <ChevronLeft size={13} strokeWidth={2.2} aria-hidden="true" />
        )}
      </button>
      <aside className={`career-sidebar ${open ? "is-open" : ""}`}>
        <div className="career-sidebar-head flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3" aria-label="Ascendra home">
            <AscendraMark size="workspace" />
            <span className="rail-hide font-display text-2xl tracking-tight">Ascendra</span>
          </Link>
          <button
            className="p-2 lg:hidden"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav aria-label="Student workspace" className="mt-9 flex-1 space-y-1">
          {navigation.map((item, i) => (
            <div key={item.to}>
              {item.group && item.group !== navigation[i - 1]?.group && (
                <p className="rail-hide mb-2 mt-6 px-3 text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
                  {item.group}
                </p>
              )}
              <Link
                to={item.to}
                onClick={() => setOpen(false)}
                className={`career-nav-link ${pathname === item.to ? "is-active" : ""}`}
                aria-current={pathname === item.to ? "page" : undefined}
                aria-label={item.label}
                title={rail ? item.label : undefined}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="rail-hide">{item.label}</span>
                {item.to === "/jobs" && (
                  <span className="rail-hide ml-auto text-[10px] text-accent">Demo</span>
                )}
                {activity[item.to] && (
                  <span
                    className={`career-nav-activity is-${activity[item.to]} ${item.to === "/jobs" ? "" : "ml-auto"}`}
                    title={activity[item.to] === "active" ? "Agent running" : "Waiting for you"}
                  />
                )}
                {pathname === item.to && !activity[item.to] && item.to !== "/jobs" && (
                  <ChevronRight className="rail-hide ml-auto h-3 w-3" />
                )}
              </Link>
            </div>
          ))}
        </nav>
        <div className="mt-8 space-y-1 border-t border-border pt-4">
          <Link
            to="/settings"
            onClick={() => setOpen(false)}
            className={`career-nav-link ${pathname === "/settings" ? "is-active" : ""}`}
            aria-current={pathname === "/settings" ? "page" : undefined}
            title={rail ? "Settings" : undefined}
          >
            <Settings2 className="h-4 w-4 shrink-0" />
            <span className="rail-hide">Settings</span>
          </Link>
          <p className="rail-hide flex items-center gap-2 px-3 pt-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
            Your facts. Your decisions.
          </p>
        </div>
        <Link
          to="/"
          className="rail-hide mt-4 flex items-center gap-2 px-3 text-xs text-muted-foreground"
        >
          <ArrowLeft className="h-3 w-3" />
          Back to home
          <ArrowUpRight className="ml-auto h-3 w-3" />
        </Link>
      </aside>
      <div className="career-content">
        <header className="career-topbar">
          <div className="flex items-center gap-3">
            <button
              className="grid h-9 w-9 place-items-center rounded-lg border border-border lg:hidden"
              aria-label="Open navigation"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="hidden text-xs text-muted-foreground sm:inline">Workspace</span>
            <ChevronRight className="hidden h-3 w-3 text-muted-foreground sm:block" />
            <span className="text-xs">{page}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-muted-foreground md:block">
              Local browser session
            </span>
            <button
              type="button"
              onClick={() => void health.refetch()}
              className="career-connection"
              aria-label="Check backend connection"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${health.isError ? "bg-rose-gold" : health.isPending ? "bg-muted-foreground" : "bg-emerald-300"}`}
              />
              {health.isPending ? "Connecting" : health.isError ? "Offline · retry" : "Connected"}
            </button>
            <ThemeToggle />
            <div className="relative">
              <button
                className="nexus-notification-button"
                onClick={() => setNotifications(!notifications)}
                aria-label="Notifications"
                aria-expanded={notifications}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setNotifications(false);
                }}
              >
                <Bell size={16} />
                {!!summary.data?.pending_approval_count && <i />}
              </button>
              {notifications && (
                <div className="nexus-notifications">
                  <strong>Your workspace updates</strong>
                  <p>
                    {summary.isPending
                      ? "Loading workspace updates…"
                      : summary.isError || summary.data?.pending_approval_count == null
                        ? "Approval status is unavailable. Open applications to retry."
                        : summary.data.pending_approval_count
                          ? `${summary.data.pending_approval_count} application reviews are waiting.`
                          : "No pending application approvals."}
                  </p>
                  <Link
                    to="/applications"
                    onClick={() => setNotifications(false)}
                    className="nexus-text-link"
                  >
                    Review applications
                    <ChevronRight size={12} />
                  </Link>
                  <button className="nexus-text-link mt-3" onClick={() => setNotifications(false)}>
                    Dismiss
                  </button>
                </div>
              )}
            </div>
            <Link
              to="/profile"
              className="grid h-8 w-8 place-items-center rounded-full border border-accent/20 bg-primary/20 text-[11px] text-accent"
              aria-label="Open your profile"
            >
              {summary.data?.candidate_name
                ?.split(/\s+/)
                .slice(0, 2)
                .map((s) => s[0])
                .join("") || "S"}
            </Link>
          </div>
        </header>
        <main id="workspace-main" className="career-main" tabIndex={-1}>
          <PipelineSimulator route={explainRoute} />
          <Outlet />
        </main>
        <footer className="career-workspace-footer">
          <span>Built for the next step.</span>
          <span>Ascendra · Your next chapter</span>
        </footer>
      </div>
    </div>
  );
}
