import { useEffect, useRef, useState } from "react";
import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";
import type { McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import { api } from "@/services/api/client";
import type { ApplicationSurface } from "@/services/api/application-types";

type StyleVariables = NonNullable<NonNullable<McpUiHostContext["styles"]>["variables"]>;

/** Ascendra tokens mapped onto the standard MCP Apps style variables. */
function hostContext(): McpUiHostContext {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const theme = document.documentElement.dataset["theme"] === "light" ? "light" : "dark";
  const mix = (a: string, b: string, p: number) => `color-mix(in oklch, ${v(a)} ${p}%, ${v(b)})`;
  return {
    theme,
    displayMode: "inline",
    availableDisplayModes: ["inline"],
    styles: {
      variables: {
        "--color-background-primary": mix("--charcoal", "--background", 72),
        "--color-background-secondary": v("--card"),
        "--color-background-tertiary": v("--background"),
        "--color-background-info": `color-mix(in oklch, ${v("--burgundy")} 30%, transparent)`,
        "--color-text-primary": v("--foreground"),
        "--color-text-secondary": v("--muted-foreground"),
        "--color-text-info": v("--rose-gold"),
        "--color-text-success": v("--tone-good"),
        "--color-text-warning": v("--tone-warn"),
        "--color-text-danger": v("--tone-bad"),
        "--color-border-primary": v("--border"),
        "--color-ring-primary": v("--rose"),
        "--font-sans": v("--font-sans"),
        "--border-radius-lg": "12px",
        // The spec type lists every key; unset keys fall back to the app's defaults.
      } as unknown as StyleVariables,
    },
  };
}

export type McpFrameState = "loading" | "connected" | "unavailable";

/**
 * Hosts the application MCP App. The resource is fetched over real MCP stdio and rendered
 * in an opaque-origin sandbox with a strict CSP. The frame may only read state and save a
 * review; approval, prefill and submission stay with the host.
 */
export function ApplicationMcpFrame({
  id,
  data,
  onReview,
  onState,
  attempt = 0,
}: {
  id: string;
  data: ApplicationSurface;
  onReview: () => void;
  onState?: (state: McpFrameState, error?: unknown) => void;
  /** Changing this re-fetches the resource (used by retry). */
  attempt?: number;
}) {
  const [html, setHtml] = useState("");
  const [connected, setConnected] = useState(false);
  const [height, setHeight] = useState(560);
  const frame = useRef<HTMLIFrameElement>(null);
  const bridge = useRef<AppBridge | null>(null);
  const latest = useRef(data);
  latest.current = data;
  const onChange = useRef(onReview);
  onChange.current = onReview;
  const report = useRef(onState);
  report.current = onState;

  useEffect(() => {
    const controller = new AbortController();
    setHtml("");
    setConnected(false);
    report.current?.("loading");
    void api
      .applicationResource(id, controller.signal)
      .then((r) => {
        if (!r.mime_type.startsWith("text/html;profile=mcp-app"))
          throw new Error("The application portal returned an unsupported interface.");
        if (!/<head[\s>]/i.test(r.html))
          throw new Error("The application portal interface cannot be isolated safely.");
        // Enforce network/navigation isolation even for an operator-installed app.
        const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'">`;
        setHtml(r.html.replace(/<head[^>]*>/i, (head) => head + csp));
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) report.current?.("unavailable", e);
      });
    return () => {
      controller.abort();
      void bridge.current?.close();
      bridge.current = null;
    };
  }, [id, attempt]);

  const encoded = JSON.stringify(data);
  useEffect(() => {
    if (connected)
      void bridge.current
        ?.notification({
          method: "ui/notifications/tool-result",
          params: { content: [{ type: "text", text: encoded }] },
        })
        .catch((e: unknown) => report.current?.("unavailable", e));
  }, [encoded, connected]);

  // Follow the workspace theme toggle.
  useEffect(() => {
    if (!connected) return;
    const observer = new MutationObserver(() => bridge.current?.setHostContext(hostContext()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    return () => observer.disconnect();
  }, [connected]);

  async function connect() {
    if (!frame.current?.contentWindow || bridge.current) return;
    const app = new AppBridge(
      null,
      { name: "ascendra-workspace", version: "2.0.0" },
      { serverTools: {}, sandbox: { permissions: {} } },
      { hostContext: hostContext() },
    );
    bridge.current = app;
    app.onsizechange = ({ height: next }) => {
      if (typeof next === "number" && next > 0) setHeight(Math.ceil(next));
    };
    app.oncalltool = async (params) => {
      const name = params.name;
      if (name !== "application_state" && name !== "review_application")
        return {
          content: [
            {
              type: "text" as const,
              text: "Not permitted. Approval and submission happen in the workspace.",
            },
          ],
          isError: true,
        };
      const args = params.arguments ?? {};
      try {
        const result = await api.applicationTool(id, {
          name,
          expected_revision: Number(args["expected_revision"]),
          fields: args["fields"] as Parameters<typeof api.applicationTool>[1]["fields"],
          ...(Array.isArray(args["documents"])
            ? {
                documents: args["documents"] as Parameters<
                  typeof api.applicationTool
                >[1]["documents"],
              }
            : {}),
        });
        if (name === "review_application") onChange.current();
        return result;
      } catch (e) {
        return {
          content: [
            {
              type: "text" as const,
              text: e instanceof Error ? e.message : "The review could not be saved.",
            },
          ],
          isError: true,
        };
      }
    };
    try {
      await app.connect(
        new PostMessageTransport(frame.current.contentWindow, frame.current.contentWindow),
      );
      setConnected(true);
      report.current?.("connected");
      await app.notification({
        method: "ui/notifications/tool-result",
        params: { content: [{ type: "text", text: JSON.stringify(latest.current) }] },
      });
    } catch (e) {
      report.current?.("unavailable", e);
    }
  }

  if (!html) return null;
  return (
    <iframe
      ref={frame}
      title="Application form (MCP app)"
      srcDoc={html}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      className="k-mcp-frame"
      style={{ height }}
      onLoad={() => void connect()}
    />
  );
}
