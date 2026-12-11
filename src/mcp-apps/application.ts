/**
 * Ascendra application form — an MCP App (ui://ascendra/application).
 *
 * This is the only place an application form is shown or edited. It runs inside a
 * sandboxed iframe with no network access and talks to the host only through the
 * MCP Apps bridge. It can read the application surface and call `review_application`;
 * approval, prefill and submission stay with the host and the human.
 */
import {
  App,
  PostMessageTransport,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import type { ApplicationSurface } from "../services/api/application-types";
import type { PreviewField, RepeatedEntry } from "../services/api/application-preview-types";

type Value = string | boolean | string[] | null;
type DocOption = {
  id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  kind: "tailored_resume" | "cover_letter" | "confirmed_resume" | "upload";
  role: "resume" | "cover_letter" | "supporting";
};
type Surface = ApplicationSurface & {
  document_options?: DocOption[];
  documents?: { document_id: string; role: DocOption["role"] }[];
};

const root = document.getElementById("app")!;
const app = new App(
  { name: "ascendra-application-form", version: "2.0.0" },
  { availableDisplayModes: ["inline"] },
  { autoResize: true },
);

/* --------------------------------- styles -------------------------------- */
// Host style variables (MCP Apps spec) drive the palette; fallbacks match Ascendra dark.
const css = `
:root{color-scheme:dark;
--bg:var(--color-background-primary,#16151b);--raised:var(--color-background-secondary,#1d1c23);
--sunk:var(--color-background-tertiary,#111015);--text:var(--color-text-primary,#f5f2ef);
--muted:var(--color-text-secondary,#8a8a95);--line:var(--color-border-primary,rgba(255,255,255,.09));
--accent:var(--color-ring-primary,#e08aa1);--accent-text:var(--color-text-info,#ffc7d1);
--accent-bg:var(--color-background-info,rgba(123,30,43,.35));--good:var(--color-text-success,#9bd4a8);
--warn:var(--color-text-warning,#e9c37c);--bad:var(--color-text-danger,#f0918f);
--radius:var(--border-radius-lg,12px);--sans:var(--font-sans,"Manrope",ui-sans-serif,system-ui,sans-serif)}
:root[data-theme=light]{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:13.5px/1.6 var(--sans)}
#app{padding:22px 22px 0}
h1,h2,h3,h4,p{margin:0}
.head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px}
.eyebrow{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--accent)}
h1{font-family:"Instrument Serif",Georgia,serif;font-weight:400;font-size:22px;line-height:1.2;margin-top:4px}
.sub{color:var(--muted);font-size:12.5px;margin-top:2px}
.badge{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:99px;padding:3px 10px;font-size:11px;color:var(--muted)}
.badge.mock{border-color:color-mix(in oklch,var(--warn) 45%,transparent);color:var(--warn)}
.summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-top:16px}
.stat{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--raised)}
.stat b{display:block;font-size:20px;font-weight:500}
.stat span{font-size:11.5px;color:var(--muted)}
.stat.good b{color:var(--good)}.stat.warn b{color:var(--warn)}.stat.bad b{color:var(--bad)}
.progress{height:4px;border-radius:4px;background:var(--line);margin-top:14px;overflow:hidden}
.progress i{display:block;height:100%;background:linear-gradient(90deg,var(--good),var(--accent));transition:width .3s}
.locked{margin-top:14px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;color:var(--muted);font-size:12.5px;background:var(--sunk)}
section.card{margin-top:16px;border:1px solid var(--line);border-radius:var(--radius);background:var(--raised);overflow:hidden}
section.card>header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 16px;border-bottom:1px solid var(--line)}
section.card>header h2{font-size:14px;font-weight:600}
section.card>header span{font-size:11.5px;color:var(--muted)}
.field{display:grid;grid-template-columns:minmax(150px,220px) minmax(0,1fr);gap:6px 18px;padding:14px 16px;border-top:1px solid var(--line)}
.field:first-of-type{border-top:0}
.field>label,.field>.label{font-size:12.5px;padding-top:9px}
.req{color:var(--accent)}
.control{min-width:0;display:grid;gap:7px}
input,textarea,select{width:100%;font:inherit;color:var(--text);background:var(--sunk);border:1px solid var(--line);border-radius:9px;padding:9px 11px;outline:none;transition:border-color .2s}
input:focus,textarea:focus,select:focus{border-color:var(--accent)}
input:disabled,textarea:disabled,select:disabled{opacity:.75}
textarea{min-height:96px;resize:vertical}
input[type=checkbox],input[type=radio]{width:16px;height:16px;padding:0;accent-color:var(--accent)}
.radios{display:flex;flex-wrap:wrap;gap:14px;padding-top:7px}
.radios label{display:flex;align-items:center;gap:7px}
.readonly{padding:9px 11px;border-radius:9px;background:var(--sunk);border:1px dashed var(--line);white-space:pre-wrap;overflow-wrap:anywhere}
.readonly.empty{color:var(--muted)}
.meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.chip{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);border-radius:99px;padding:1px 8px;font-size:10.5px;color:var(--muted);white-space:nowrap}
.chip.safe{color:var(--good);border-color:color-mix(in oklch,var(--good) 40%,transparent)}
.chip.you{color:var(--warn);border-color:color-mix(in oklch,var(--warn) 40%,transparent)}
.chip.na{color:var(--bad);border-color:color-mix(in oklch,var(--bad) 40%,transparent)}
.chip.opt{color:var(--muted)}
.chip.sens{color:var(--accent-text);border-color:color-mix(in oklch,var(--accent) 40%,transparent)}
.approve{display:inline-flex;align-items:center;gap:7px;margin-left:auto;font-size:12px;cursor:pointer}
.why{font:inherit;font-size:11.5px;color:var(--accent-text);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.whybox{border-left:2px solid var(--accent);padding:6px 0 6px 12px;font-size:12px;color:var(--muted);display:grid;gap:6px}
.whybox b{color:var(--text);font-weight:500}
.ghost,.primary{font:inherit;font-size:12.5px;border-radius:9px;padding:9px 15px;cursor:pointer;border:1px solid var(--line);background:transparent;color:var(--text)}
.ghost:hover{border-color:var(--accent)}
.primary{border-color:transparent;background:linear-gradient(145deg,var(--accent-text),var(--accent));color:#16151b;font-weight:600}
button:disabled{opacity:.45;cursor:not-allowed}
details.ref{padding:10px 16px 14px;border-top:1px solid var(--line)}
details.ref summary{cursor:pointer;font-size:12px;color:var(--muted)}
.entries{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:8px;margin-top:10px}
.entry{border:1px solid var(--line);border-radius:9px;padding:10px 12px;background:var(--sunk);font-size:12px}
.entry h4{font-size:12.5px;font-weight:600}
.entry p{color:var(--muted)}
.doc{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:12px 16px;border-top:1px solid var(--line)}
.doc:first-of-type{border-top:0}
.doc .name{flex:1;min-width:180px;display:grid}
.doc .name small{color:var(--muted);font-size:11px}
.doc select{width:auto}
.empty-docs{padding:14px 16px;color:var(--muted);font-size:12.5px}
footer.bar{position:sticky;bottom:0;margin:18px -22px 0;padding:12px 22px;display:flex;flex-wrap:wrap;align-items:center;gap:10px;border-top:1px solid var(--line);background:color-mix(in oklch,var(--bg) 92%,transparent);backdrop-filter:blur(10px)}
footer.bar .note{flex:1;min-width:200px;font-size:12px;color:var(--muted)}
footer.bar .note.ok{color:var(--good)}footer.bar .note.err{color:var(--bad)}
@media (max-width:620px){#app{padding:16px 14px 0}.field{grid-template-columns:1fr}.field>label,.field>.label{padding-top:0}footer.bar{margin:18px -14px 0;padding:12px 14px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;
const style = document.createElement("style");
style.textContent = css;
document.head.append(style);

/* --------------------------------- state --------------------------------- */

let state: Surface | null = null;
let fingerprint = "";
let values: Record<string, { value: Value; approved: boolean; changed: boolean }> = {};
let docs: { document_id: string; role: DocOption["role"] }[] = [];
let docsChanged = false;
let notice: { text: string; tone: "" | "ok" | "err" } = { text: "", tone: "" };
let saving = false;
const openWhy = new Set<string>();
/** Applications that already received the attachment suggestion this session. */
const suggestedFor = new Set<string>();

const words = (v: string) => v.replaceAll("_", " ");
const isEmpty = (v: Value) => v === null || v === "" || (Array.isArray(v) && !v.length);
const show = (v: Value) =>
  isEmpty(v)
    ? ""
    : Array.isArray(v)
      ? v.join(", ")
      : typeof v === "boolean"
        ? v
          ? "Yes"
          : "No"
        : v;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string | null | false)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) if (c) node.append(c);
  return node;
}

/**
 * Plain-language classification of a field, from the backend preview status
 * (ready, safe_to_prefill, generated_draft, user_confirmation_required, sensitive,
 * missing, conflict, unsupported). `group` drives the summary counters.
 */
type Kind = { cls: "safe" | "you" | "opt" | "na"; text: string };
function classify(field: PreviewField, spec: { type: string } | undefined): Kind {
  const present = !isEmpty(field.display_value);
  if (spec?.type === "file")
    return field.status === "ready"
      ? { cls: "safe", text: "Attached" }
      : field.required
        ? { cls: "you", text: "Choose below" }
        : { cls: "opt", text: "Optional" };
  if (spec?.type === "unsupported" || field.status === "unsupported")
    return { cls: "na", text: "Complete on the portal" };
  if (field.status === "conflict") return { cls: "you", text: "Choose one" };
  if (present) {
    if (field.status === "completed") return { cls: "safe", text: "Prefilled" };
    if (field.status === "prefilling") return { cls: "safe", text: "Prefilling" };
    if (field.status === "failed" || field.status === "rejected")
      return { cls: "na", text: "Not accepted by portal" };
    if (field.status === "ready" || (!editable() && field.approved))
      return { cls: "safe", text: "Reviewed" };
    if (field.status === "safe_to_prefill") return { cls: "safe", text: "Filled from profile" };
    if (field.status === "generated_draft") return { cls: "you", text: "Draft · confirm" };
    return { cls: "you", text: "Confirm this" };
  }
  if (field.required) return { cls: "you", text: "Needs you" };
  return { cls: "opt", text: "Optional" };
}

function editable() {
  return !!state?.actions.includes("review_application");
}

/* -------------------------------- render --------------------------------- */

function render(force = false) {
  if (!state) return;
  const data = state;
  const next = JSON.stringify([
    data.revision,
    data.status,
    data.actions,
    data.preview?.content_hash,
    data.documents,
  ]);
  if (!force && next === fingerprint) return;
  if (next !== fingerprint) {
    // A new server revision replaces local edits.
    values = {};
    for (const f of data.fields)
      values[f.id] = { value: null, approved: f.approved, changed: false };
    for (const section of data.preview?.sections ?? [])
      for (const f of section.fields)
        if (values[f.field_id]) values[f.field_id]!.value = f.display_value;
    docs = (data.documents ?? []).map((d) => ({ ...d }));
    docsChanged = false;
    if (!saving && notice.tone !== "ok") notice = { text: "", tone: "" };
    // Suggest this job's approved tailored resume and letter; nothing is saved until you do.
    const suggested = (data.document_options ?? []).filter(
      (o) => o.kind === "tailored_resume" || o.kind === "cover_letter",
    );
    if (
      !docs.length &&
      suggested.length &&
      data.actions.includes("review_application") &&
      !suggestedFor.has(data.application_id)
    ) {
      suggestedFor.add(data.application_id);
      docs = suggested.map((o) => ({ document_id: o.id, role: o.role }));
      docsChanged = true;
      notice = {
        text: "Your approved resume and letter for this job are pre-selected. Save review to confirm.",
        tone: "",
      };
    }
  }
  fingerprint = next;
  const preview = data.preview;
  root.replaceChildren();
  if (!preview) {
    root.append(
      el("p", { class: "eyebrow" }, "Application form · MCP"),
      el("h1", {}, "Preparing your application"),
      el(
        "p",
        { class: "sub" },
        "The form appears here once the draft is prepared from your confirmed profile.",
      ),
    );
    return;
  }

  const all = preview.sections.flatMap((s) => s.fields);
  const counted = all.map(
    (f) =>
      classify(
        f,
        data.form.fields.find((s) => s.id === f.field_id),
      ).cls,
  );
  const reviewable = all.filter((f) => {
    const spec = data.form.fields.find((s) => s.id === f.field_id);
    return spec && spec.type !== "file" && spec.type !== "unsupported";
  });
  const reviewed = reviewable.filter((f) => values[f.field_id]?.approved).length;

  root.append(
    el(
      "div",
      { class: "head" },
      el(
        "div",
        {},
        el("p", { class: "eyebrow" }, "Application form · via MCP"),
        el("h1", {}, `${preview.company} application portal`),
        el("p", { class: "sub" }, `${preview.title} · fill, review, then approve in the workspace`),
      ),
      preview.is_mock
        ? el("span", { class: "badge mock" }, "Mock portal · no employer is contacted")
        : null,
    ),
    el(
      "div",
      { class: "summary" },
      stat(counted.filter((c) => c === "safe").length, "ready from your profile", "good"),
      stat(counted.filter((c) => c === "you").length, "need your input", "warn"),
      stat(counted.filter((c) => c === "opt" || c === "na").length, "optional or manual", ""),
      stat(`${reviewed}/${reviewable.length}`, "reviewed", ""),
    ),
    (() => {
      const bar = el("div", { class: "progress", "aria-hidden": "true" }, el("i"));
      (bar.firstChild as HTMLElement).style.width =
        `${reviewable.length ? (reviewed / reviewable.length) * 100 : 0}%`;
      return bar;
    })(),
  );
  if (!editable())
    root.append(
      el(
        "p",
        { class: "locked", role: "status" },
        `Locked · ${words(data.status)}. This snapshot is approved or in progress; edits open again if you prepare a fresh draft.`,
      ),
    );

  for (const section of preview.sections) root.append(renderSection(section, data));
  root.append(renderDocuments(data));
  root.append(renderFooter(reviewable));
}

function stat(value: number | string, label: string, tone: string) {
  return el("div", { class: `stat ${tone}` }, el("b", {}, String(value)), el("span", {}, label));
}

function renderSection(
  section: NonNullable<Surface["preview"]>["sections"][number],
  data: Surface,
) {
  const fields = section.fields.filter((f) => data.form.fields.some((s) => s.id === f.field_id));
  if (!fields.length && !section.entries.length && !section.links.length) return "";
  const card = el(
    "section",
    { class: "card", "aria-label": section.label },
    el(
      "header",
      {},
      el("h2", {}, section.label),
      el(
        "span",
        {},
        fields.length
          ? `${fields.length} field${fields.length === 1 ? "" : "s"}`
          : "Reference only",
      ),
    ),
  );
  for (const field of fields) card.append(renderField(field, data));
  if (section.entries.length || section.links.length)
    card.append(renderEntries(section.entries, section.links));
  return card;
}

function renderField(field: PreviewField, data: Surface) {
  const spec = data.form.fields.find((s) => s.id === field.field_id)!;
  const current = values[spec.id] ?? {
    value: field.display_value,
    approved: field.approved,
    changed: false,
  };
  const kind = classify(field, spec);
  const row = el("div", { class: "field" });
  const id = `f-${spec.id}`;
  const labelText = `${spec.label}`;
  const canEdit = editable() && spec.type !== "file" && spec.type !== "unsupported";

  if (spec.type === "radio" && canEdit) {
    row.append(
      el(
        "span",
        { class: "label", id: `${id}-label` },
        labelText,
        spec.required ? el("span", { class: "req" }, " *") : null,
      ),
    );
  } else {
    row.append(
      el(
        "label",
        { for: id },
        labelText,
        spec.required ? el("span", { class: "req" }, " *") : null,
      ),
    );
  }

  const control = el("div", { class: "control" });
  if (canEdit) control.append(input(spec, current.value, id));
  else
    control.append(
      el(
        "div",
        {
          class: `readonly ${isEmpty(current.value) ? "empty" : ""}`,
          id,
          "aria-label": spec.label,
        },
        spec.type === "file"
          ? field.status === "ready"
            ? "Attached · see Attachments below"
            : "Choose a document in Attachments below"
          : show(current.value) || field.reason || "Not provided",
      ),
    );

  const meta = el(
    "div",
    { class: "meta" },
    el("span", { class: `chip ${kind.cls}` }, kind.text),
    field.source_label && spec.type !== "file"
      ? el("span", { class: "chip" }, field.source_label)
      : null,
    field.sensitive ? el("span", { class: "chip sens" }, "Sensitive · never inferred") : null,
  );
  const why = el(
    "button",
    { type: "button", class: "why", "aria-expanded": String(openWhy.has(spec.id)) },
    "Why?",
  );
  why.onclick = () => {
    if (openWhy.has(spec.id)) openWhy.delete(spec.id);
    else openWhy.add(spec.id);
    render(true);
  };
  meta.append(why);
  if (spec.type !== "file" && spec.type !== "unsupported") {
    const box = el("input", {
      type: "checkbox",
      "aria-label": `Reviewed ${spec.label}`,
    }) as HTMLInputElement;
    box.checked = current.approved;
    box.disabled = !editable();
    box.onchange = () => {
      values[spec.id] = { ...current, approved: box.checked, changed: true };
      render(true);
    };
    meta.append(el("label", { class: "approve" }, box, "Reviewed"));
  }
  control.append(meta);

  if (openWhy.has(spec.id)) {
    const box = el(
      "div",
      { class: "whybox" },
      el("p", {}, el("b", {}, "Status: "), words(field.status)),
      el("p", {}, el("b", {}, "Source: "), field.source_label || "No profile source"),
      el("p", {}, el("b", {}, "Confidence: "), `${Math.round(field.confidence * 100)}%`),
      field.reason ? el("p", {}, el("b", {}, "Note: "), field.reason) : null,
      field.evidence.length
        ? el("p", {}, el("b", {}, "Evidence: "), field.evidence.join("; "))
        : null,
    );
    if (field.answer?.detailed) {
      box.append(el("p", {}, el("b", {}, "Draft answer: "), field.answer.detailed));
      if (field.answer.evidence.length)
        box.append(el("p", {}, el("b", {}, "Grounded in: "), field.answer.evidence.join("; ")));
      if (canEdit) {
        const use = el("button", { type: "button", class: "ghost" }, "Use this draft");
        use.onclick = () => {
          values[spec.id] = { value: field.answer!.detailed, approved: false, changed: true };
          render(true);
        };
        box.append(use);
      }
    }
    control.append(box);
  }
  row.append(control);
  return row;
}

function input(spec: ApplicationSurface["form"]["fields"][number], value: Value, id: string) {
  const update = (next: Value) => {
    values[spec.id] = { value: next, approved: false, changed: true };
    // Re-render lazily so typing keeps focus; the summary refreshes on blur.
  };
  if (spec.type === "radio") {
    const group = el("div", {
      class: "radios",
      role: "radiogroup",
      "aria-labelledby": `${id}-label`,
    });
    for (const option of spec.options) {
      const radio = el("input", {
        type: "radio",
        name: spec.id,
        value: option,
      }) as HTMLInputElement;
      radio.checked = value === option;
      radio.onchange = () => {
        update(option);
        render(true);
      };
      group.append(el("label", {}, radio, option));
    }
    return group;
  }
  if (spec.type === "select" || spec.type === "multiselect") {
    const select = el("select", { id, "aria-label": spec.label }) as HTMLSelectElement;
    select.multiple = spec.type === "multiselect";
    if (!select.multiple) select.append(el("option", { value: "" }, "Choose…"));
    for (const option of spec.options) {
      const node = el("option", { value: option }, option) as HTMLOptionElement;
      node.selected = Array.isArray(value) ? value.includes(option) : value === option;
      select.append(node);
    }
    select.onchange = () => {
      update(select.multiple ? Array.from(select.selectedOptions, (o) => o.value) : select.value);
      render(true);
    };
    return select;
  }
  if (spec.type === "checkbox") {
    const box = el("input", { type: "checkbox", id, "aria-label": spec.label }) as HTMLInputElement;
    box.checked = value === true;
    box.onchange = () => {
      update(box.checked);
      render(true);
    };
    return box;
  }
  const node =
    spec.type === "textarea"
      ? (el("textarea", { id, "aria-label": spec.label }) as HTMLTextAreaElement)
      : (el("input", {
          id,
          type: spec.type === "date" ? "date" : spec.type,
          "aria-label": spec.label,
        }) as HTMLInputElement);
  node.value = String(show(value));
  node.oninput = () => update(node.value);
  node.onblur = () => render(true);
  return node;
}

function renderEntries(
  entries: RepeatedEntry[],
  links: { label: string; url: string; primary: boolean }[],
) {
  const box = el(
    "details",
    { class: "ref" },
    el(
      "summary",
      {},
      `Profile reference · ${entries.length + links.length} item${entries.length + links.length === 1 ? "" : "s"}`,
    ),
  );
  const grid = el("div", { class: "entries" });
  for (const entry of entries)
    grid.append(
      el(
        "article",
        { class: "entry" },
        el("h4", {}, entry.title),
        entry.subtitle ? el("p", {}, entry.subtitle) : null,
        ...Object.entries(entry.details).map(([k, v]) => el("p", {}, `${k}: ${v}`)),
        ...entry.bullets.map((b) => el("p", {}, `• ${b}`)),
      ),
    );
  for (const link of links)
    grid.append(el("article", { class: "entry" }, el("h4", {}, link.label), el("p", {}, link.url)));
  box.append(
    grid,
    el("p", { class: "sub" }, "Reference only. Only reviewed fields are sent during prefill."),
  );
  return box;
}

const KIND = {
  tailored_resume: "Tailored resume for this job",
  cover_letter: "Cover letter for this job",
  confirmed_resume: "Confirmed resume",
  upload: "Uploaded document",
};
const ROLE = { resume: "Resume", cover_letter: "Cover letter", supporting: "Supporting document" };

function renderDocuments(data: Surface) {
  const options = data.document_options ?? [];
  const card = el(
    "section",
    { class: "card", "aria-label": "Attachments" },
    el("header", {}, el("h2", {}, "Attachments"), el("span", {}, `${docs.length} selected`)),
  );
  if (!options.length) {
    card.append(
      el(
        "p",
        { class: "empty-docs" },
        "No documents available yet. Approve a tailored resume or cover letter in the job workspace, or confirm a resume in Documents.",
      ),
    );
    return card;
  }
  for (const option of options) {
    const selected = docs.find((d) => d.document_id === option.id);
    const box = el("input", {
      type: "checkbox",
      "aria-label": `Attach ${option.filename}`,
    }) as HTMLInputElement;
    box.checked = !!selected;
    box.disabled = !editable();
    box.onchange = () => {
      docs = box.checked
        ? [...docs, { document_id: option.id, role: option.role }]
        : docs.filter((d) => d.document_id !== option.id);
      docsChanged = true;
      render(true);
    };
    const row = el(
      "div",
      { class: "doc" },
      box,
      el(
        "div",
        { class: "name" },
        el("span", {}, option.filename),
        el(
          "small",
          {},
          `${KIND[option.kind]} · ${Math.max(1, Math.round(option.size_bytes / 1024))} KB`,
        ),
      ),
    );
    if (selected && option.kind === "upload") {
      const role = el("select", {
        "aria-label": `Role for ${option.filename}`,
      }) as HTMLSelectElement;
      for (const r of ["supporting", "cover_letter"] as const) {
        const o = el("option", { value: r }, ROLE[r]) as HTMLOptionElement;
        o.selected = selected.role === r;
        role.append(o);
      }
      role.disabled = !editable();
      role.onchange = () => {
        selected.role = role.value as DocOption["role"];
        docsChanged = true;
      };
      row.append(role);
    } else if (selected) row.append(el("span", { class: "chip safe" }, ROLE[selected.role]));
    card.append(row);
  }
  return card;
}

function renderFooter(reviewable: PreviewField[]) {
  const dirty = docsChanged || Object.values(values).some((v) => v.changed);
  const bar = el("footer", { class: "bar" });
  if (!editable()) {
    bar.append(
      el(
        "p",
        { class: "note", role: "status" },
        "Read-only · continue with the action below this form in the workspace.",
      ),
    );
    return bar;
  }
  const note = el(
    "p",
    { class: `note ${notice.tone}`, role: "status" },
    notice.text ||
      (dirty
        ? "Unsaved changes"
        : "Changes are saved to this application only; your profile is never edited."),
  );
  const approveAll = el(
    "button",
    { type: "button", class: "ghost" },
    "Mark profile-filled fields reviewed",
  ) as HTMLButtonElement;
  approveAll.disabled = !editable();
  approveAll.onclick = () => {
    for (const f of reviewable) {
      const spec = state!.form.fields.find((s) => s.id === f.field_id);
      if (classify(f, spec).text === "Filled from profile" && values[f.field_id])
        values[f.field_id] = { ...values[f.field_id]!, approved: true, changed: true };
    }
    render(true);
  };
  const save = el(
    "button",
    { type: "button", class: "primary" },
    saving ? "Saving…" : "Save review",
  ) as HTMLButtonElement;
  save.disabled = !editable() || saving || !dirty;
  save.onclick = () => void submit();
  bar.append(note, approveAll, save);
  return bar;
}

/* --------------------------------- save ---------------------------------- */

async function submit() {
  if (!state) return;
  saving = true;
  notice = { text: "", tone: "" };
  render(true);
  // Unchanged values are sent as stored so only real edits are marked as user input.
  const fields: Record<string, { value: Value; approved: boolean }> = {};
  for (const f of state.fields) {
    const local = values[f.id];
    const spec = state.form.fields.find((s) => s.id === f.id);
    if (!local || spec?.type === "file") continue;
    if (!local.changed) continue;
    const valueChanged = JSON.stringify(local.value) !== JSON.stringify(previewValue(f.id));
    fields[f.id] = { value: valueChanged ? local.value : f.value, approved: local.approved };
  }
  try {
    const result = await app.request(
      {
        method: "tools/call",
        params: {
          name: "review_application",
          arguments: {
            expected_revision: state.revision,
            fields,
            ...(docsChanged ? { documents: docs.map((d) => ({ ...d, approved: true })) } : {}),
          },
        },
      },
      CallToolResultSchema,
    );
    const text = result.content.find((c) => c.type === "text");
    if (result.isError) {
      notice = {
        text: text && "text" in text ? String(text.text) : "Could not save. Refresh and try again.",
        tone: "err",
      };
    } else {
      notice = { text: "Review saved. Approve it in the workspace when ready.", tone: "ok" };
      if (text && "text" in text) {
        state = JSON.parse(String(text.text)) as Surface;
        fingerprint = "";
      }
    }
  } catch {
    notice = {
      text: "Could not reach the workspace. Your edits are still here; try again.",
      tone: "err",
    };
  } finally {
    saving = false;
    render(true);
  }
}

function previewValue(id: string): Value {
  for (const s of state?.preview?.sections ?? [])
    for (const f of s.fields) if (f.field_id === id) return f.display_value;
  return null;
}

/* --------------------------------- bridge -------------------------------- */

function applyContext(ctx: McpUiHostContext | undefined) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset["theme"] = ctx.theme;
  }
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

app.addEventListener("hostcontextchanged", (ctx) => applyContext(ctx as McpUiHostContext));
app.addEventListener("toolresult", (result: unknown) => {
  const response = result as { content?: { type: string; text?: string }[] };
  try {
    const value = response.content?.find((c) => c.type === "text")?.text;
    if (!value) return;
    state = JSON.parse(value) as Surface;
    render();
  } catch {
    root.textContent = "This application could not be displayed. Refresh the workspace.";
  }
});
root.textContent = "Connecting to your workspace…";
void app
  .connect(new PostMessageTransport(window.parent, window.parent))
  .then(() => applyContext(app.getHostContext()));
