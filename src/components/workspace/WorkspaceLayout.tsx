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
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import { usePanelLight } from "@/hooks/use-panel-light";
import { AscendraMark } from "@/components/careeros/AscendraMark";
import { healthQuery, summaryQuery } from "@/services/api/queries";

const navigation = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, group: "Your space" },
  { to: "/profile", label: "My profile", icon: UserRound, group: "Your space" },
  { to: "/documents", label: "Documents", icon: FileText, group: "Your space" },
  { to: "/opportunities", label: "Job workspace", icon: Compass, group: "Your workflow" },
  { to: "/applications", label: "Applications", icon: CheckCheck, group: "Your workflow" },
  { to: "/jobs", label: "Opportunities", icon: BriefcaseBusiness, group: "Tools" },
  { to: "/matches", label: "My matches", icon: Target, group: "Tools" },
  { to: "/skill-gaps", label: "Skill gaps", icon: Sparkles, group: "Tools" },
  { to: "/cover-letters", label: "Cover letters", icon: FileText, group: "Tools" },
  { to: "/resume-tailoring", label: "Resume tailoring", icon: FileText, group: "Tools" },
  { to: "/settings", label: "Workspace settings", icon: Settings2, group: "Tools" },
] as const;

export function WorkspaceLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const health = useQuery(healthQuery);
  const summary = useQuery(summaryQuery);
  const [notifications, setNotifications] = useState(false);
  const root = usePanelLight();
  const page = navigation.find((item) => item.to === pathname)?.label || "Workspace";
  return (
    <div className="career-workspace min-h-dvh bg-background" ref={root}>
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
      <aside className={`career-sidebar ${open ? "is-open" : ""}`}>
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <AscendraMark size="workspace" />
            <span className="font-display text-2xl tracking-tight">Ascendra</span>
          </Link>
          <button
            className="p-2 lg:hidden"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mb-8 mt-9 rounded-xl border border-border bg-secondary/50 p-3.5">
          <p className="text-xs font-medium">Student workspace</p>
          <p className="mt-1 text-xs text-muted-foreground">Your career, taking shape.</p>
        </div>
        <nav aria-label="Student workspace" className="flex-1 space-y-1">
          {navigation.map((item, i) => (
            <div key={item.to}>
              {item.group !== navigation[i - 1]?.group && (
                <p
                  className={`mb-3 px-3 text-[11px] uppercase tracking-[0.2em] text-muted-foreground ${i ? "mt-7" : ""}`}
                >
                  {item.group}
                </p>
              )}
              <Link
                to={item.to}
                onClick={() => setOpen(false)}
                className={`career-nav-link ${pathname === item.to ? "is-active" : ""}`}
                aria-current={pathname === item.to ? "page" : undefined}
                aria-label={item.label}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {item.to === "/jobs" && (
                  <span className="ml-auto text-[11px] text-accent">Demo</span>
                )}
                {"planned" in item && (
                  <span className="ml-auto text-[11px] text-muted-foreground/75">Soon</span>
                )}
                {pathname === item.to && <ChevronRight className="ml-auto h-3 w-3" />}
              </Link>
            </div>
          ))}
        </nav>
        <div className="mt-8 rounded-xl border border-accent/15 bg-primary/10 p-4">
          <ShieldCheck className="h-4 w-4 text-accent" />
          <p className="mt-3 text-xs">Your facts. Your decisions.</p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Review your profile before it powers your next move.
          </p>
        </div>
        <Link to="/" className="mt-6 flex items-center gap-2 px-2 text-xs text-muted-foreground">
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
