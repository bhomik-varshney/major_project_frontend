import { test, expect, type Page, type FrameLocator } from "@playwright/test";
const base = process.env["E2E_API_BASE_URL"] || "http://localhost:8000/api/v1";
const headers = { "X-Workspace-Client": "careeros-web" };
const FRAME = 'iframe[title="Application form (MCP app)"]';

type Record = {
  id: string;
  job_id: string;
  revision: number;
  draft: {
    fields: { id: string; value: unknown }[];
    form: { fields: { id: string; label: string; type: string }[] };
  };
};

async function confirmProfile(page: Page, graduate: boolean) {
  await page.goto("/profile");
  await page.getByLabel("Full name", { exact: true }).fill("Application Example");
  await page.getByLabel("Email address", { exact: true }).fill("applicant@example.com");
  await page.getByLabel("Your skills", { exact: true }).fill("Python, SQL");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Your profile has been saved.");
  await page.getByLabel("I have reviewed the saved facts and confirm they are accurate.").check();
  await page.getByRole("button", { name: "Confirm profile facts" }).click();
  await expect(page.getByText("Current facts confirmed", { exact: true })).toBeVisible();
  if (!graduate) return;
  const current = await (await page.request.get(`${base}/profile`, { headers })).json();
  const updated = await page.request.put(`${base}/profile`, {
    headers,
    data: {
      expected_revision: current.revision,
      name: "Application Example",
      email: "applicant@example.com",
      location: "Bengaluru, India",
      skills: ["Python", "SQL", "NLP"],
      career_objective: "Build reliable AI applications.",
      education: [
        {
          institution: "Example Engineering University",
          qualification: "B.Tech Computer Engineering",
          start_year: "2023",
          end_year: "2027",
        },
        {
          institution: "Example Senior School",
          qualification: "Senior Secondary XII",
          end_year: "2023",
        },
      ],
      experience: [
        {
          organization: "Example Software",
          role: "Developer Intern",
          description: "Built mobile components.",
          technologies: ["React Native"],
        },
      ],
      projects: [
        {
          name: "Career Helper",
          description: "Built a retrieval service.",
          technologies: ["Python", "SQL"],
          repository: "https://github.com/student/career-helper",
        },
      ],
      links: ["https://github.com/student", "https://kaggle.com/student"],
    },
  });
  expect(updated.ok()).toBe(true);
  const verified = await page.request.post(`${base}/profile/verify`, {
    headers,
    data: { expected_revision: (await updated.json()).revision, confirmed: true },
  });
  expect(verified.ok()).toBe(true);
}

/** Saved job → job workspace Apply step → create → prepare → MCP form is shown. */
async function start(page: Page, useAI = false, scenario = "standard", graduate = false) {
  await confirmProfile(page, graduate || scenario === "graduate");
  const result = await page.request.get(
    `${base}/jobs?category=backend&location=Bengaluru&availability=active&page_size=1`,
    { headers },
  );
  const job = (await result.json()).items[0];
  expect((await page.request.put(`${base}/matching/bookmarks/${job.id}`, { headers })).ok()).toBe(
    true,
  );
  // Old deep links forward into the job workspace.
  await page.goto(`/applications?job=${job.id}`);
  await expect(page).toHaveURL(/\/opportunities\?.*step=apply/);
  await page.getByLabel("Mock form scenario", { exact: true }).selectOption(scenario);
  if (useAI)
    await page.getByLabel("Allow optional six-agent Groq review.", { exact: false }).check();
  await page.getByRole("button", { name: "Create application draft", exact: true }).click();
  await expect(page.getByLabel("Application state")).toContainText("Job selected");
  await page.getByRole("button", { name: "Prepare application", exact: true }).click();
  await expect(page.getByLabel("Application state")).not.toContainText(/Job selected|Preparing/, {
    timeout: 45000,
  });
  const list = await (await page.request.get(`${base}/applications`, { headers })).json();
  return list.items[0] as Record;
}

async function form(page: Page) {
  const frame = page.frameLocator(FRAME);
  await expect(frame.getByText("Application form · via MCP", { exact: true })).toBeVisible({
    timeout: 30000,
  });
  return frame;
}

/** Review every populated field inside the MCP app and save. */
async function review(page: Page, record: Record) {
  const frame = await form(page);
  await frame.getByRole("radio", { name: "Yes", exact: true }).check();
  for (const field of record.draft.fields) {
    const spec = record.draft.form.fields.find((s) => s.id === field.id)!;
    if (spec.type === "file") continue;
    if ((field.value !== null && field.value !== "") || field.id === "work_permission") {
      const box = frame.getByLabel(`Reviewed ${spec.label}`, { exact: true });
      if (!(await box.isChecked())) await box.check();
    }
  }
  await frame.getByRole("button", { name: "Save review", exact: true }).click();
  await expect(frame.getByText("Review saved", { exact: false })).toBeVisible();
  return frame;
}

async function more(page: Page, item: string) {
  await page.getByRole("button", { name: "More application actions" }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

async function openTrack(page: Page) {
  await page
    .getByRole("list", { name: "Steps for this job" })
    .getByRole("button", { name: /Track/ })
    .click();
}

test("the form appears only through the MCP app; the full lifecycle is tracked in the job workspace", async ({
  page,
}) => {
  test.setTimeout(150000);
  const record = await start(page);
  const before = await (await page.request.get(`${base}/profile`, { headers })).json();
  // No host-side editable form exists.
  await expect(page.getByLabel("Email address", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Approve prefill snapshot" })).toBeDisabled();
  await review(page, record);
  await page
    .getByLabel("I approve this exact reviewed draft and selected documents", { exact: false })
    .check();
  await page.getByRole("button", { name: "Approve prefill snapshot" }).click();
  await page.getByRole("button", { name: "Confirm action", exact: true }).click();
  await expect(page.getByLabel("Application state")).toContainText("Approved for prefill");
  await page.getByRole("button", { name: "Prefill approved fields through MCP" }).click();
  await page.getByRole("button", { name: "Confirm action", exact: true }).click();
  await expect(page.getByLabel("Application state")).toContainText(
    /Prefill complete|Needs submission approval/,
    {
      timeout: 45000,
    },
  );
  await page.getByRole("button", { name: "I reviewed the prefilled form", exact: false }).click();
  await page.getByRole("button", { name: "Confirm action", exact: true }).click();
  await expect(page.getByRole("button", { name: "Record demo completion" })).toBeDisabled();
  await page
    .getByLabel("I completed this demo and want to record a simulated application.")
    .check();
  await page.getByRole("button", { name: "Record demo completion" }).click();
  await page.getByRole("button", { name: "Confirm action", exact: true }).click();
  await page.getByRole("button", { name: "Activate application tracking" }).click();
  await expect(page.getByLabel("Application state")).toContainText("Tracking active");

  await openTrack(page);
  await page.getByLabel("Timeline entry", { exact: true }).selectOption("interview");
  await page.getByLabel("Due date and time", { exact: true }).fill("2027-01-15T10:00");
  await page
    .getByLabel("Note or stage details", { exact: true })
    .fill("Technical interview — synthetic example");
  await page.getByRole("button", { name: "Add timeline entry" }).click();
  await expect(page.getByLabel("Application state")).toContainText("Interview");
  await expect(
    page.getByText("Technical interview — synthetic example", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Timeline entry", { exact: true }).selectOption("follow_up");
  await page.getByLabel("Due date and time", { exact: true }).fill("2027-01-22T10:00");
  await page
    .getByLabel("Note or stage details", { exact: true })
    .fill("Synthetic recruiter follow-up");
  await page.getByRole("button", { name: "Add timeline entry", exact: true }).click();
  await page.getByRole("button", { name: "Mark complete", exact: true }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Synthetic recruiter follow-up" }).first(),
  ).toContainText("Done");
  for (const state of ["offer", "accepted"]) {
    await page.getByLabel("Timeline entry", { exact: true }).selectOption("status");
    await page.getByLabel("New application status", { exact: true }).selectOption(state);
    await page.getByRole("button", { name: "Add timeline entry" }).click();
    await expect(page.getByLabel("Application state")).toContainText(new RegExp(state, "i"));
  }
  // Explainability: the audit stays one click away.
  await page
    .getByRole("list", { name: "Steps for this job" })
    .getByRole("button", { name: /Apply/ })
    .click();
  await page.getByRole("button", { name: "How this was prepared" }).click();
  await page.getByText("Application audit data", { exact: true }).click();
  await expect(page.getByLabel("Application audit data")).toContainText('"submitted": false');
  await page.keyboard.press("Escape");
  expect(await (await page.request.get(`${base}/profile`, { headers })).json()).toEqual(before);
  // The tracker shows it under Closed and links back to the job workspace.
  await page.goto("/applications");
  await expect(page.getByRole("region", { name: "Closed" })).toContainText(/Accepted/);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  void record;
});

test("MCP app saves edits as application-only input and can never submit", async ({ page }) => {
  test.setTimeout(90000);
  const record = await start(page);
  const frame = await form(page);
  await frame.getByLabel("Email address", { exact: true }).fill("updated@example.com");
  await frame.getByLabel("Email address", { exact: true }).blur();
  await frame.getByRole("button", { name: "Save review", exact: true }).click();
  await expect(frame.getByText("Review saved", { exact: false })).toBeVisible();
  await expect(frame.getByLabel("Email address", { exact: true })).toHaveValue(
    "updated@example.com",
  );
  const updated = await (
    await page.request.get(`${base}/applications/${record.id}`, { headers })
  ).json();
  expect(updated.approval).toEqual({});
  expect(updated.status).toBe("needs_user_review");
  expect(updated.draft.fields.find((f: { id: string }) => f.id === "contact_email").source).toBe(
    "user_input",
  );
  expect(
    (
      await page.request.post(`${base}/applications/${record.id}/mcp/call`, {
        headers,
        data: { name: "submit_application", expected_revision: updated.revision },
      })
    ).status(),
  ).toBe(422);
  await page.getByRole("button", { name: "How this was prepared" }).click();
  await page.getByText("Discovered MCP tools", { exact: true }).click();
  await expect(page.getByLabel("Discovered MCP tools")).toContainText("prefill_application");
});

test("duplicates are explicit and an unreachable portal falls back to a read-only preview with retry", async ({
  page,
}) => {
  test.setTimeout(90000);
  const record = await start(page);
  const duplicate = await page.request.post(`${base}/applications`, {
    headers,
    data: { job_id: record.job_id },
  });
  expect(duplicate.status()).toBe(409);
  await page.route("**/mcp/resource", (r) =>
    r.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "application_app_unavailable", message: "Portal unavailable." },
      }),
    }),
  );
  await page.reload();
  await expect(
    page.getByText("The application portal is unreachable", { exact: true }),
  ).toBeVisible({
    timeout: 30000,
  });
  await expect(page.locator(FRAME)).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Application preview", exact: true }),
  ).toBeVisible();
  await page.unroute("**/mcp/resource");
  await page.getByRole("button", { name: "Retry now", exact: true }).click();
  await form(page);
  await expect(
    page.getByText("The application portal is unreachable", { exact: true }),
  ).toHaveCount(0);
});

test("optional six-agent review failure retains the draft and cancellation permits an explicit retry", async ({
  page,
}) => {
  test.setTimeout(120000);
  const record = await start(page, true);
  await page.getByRole("button", { name: "How this was prepared" }).click();
  await expect(
    page.getByText("Optional six-agent AI review: unavailable", { exact: false }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await more(page, "Cancel workflow");
  await expect(page.getByLabel("Application state")).toContainText("Cancelled");
  await page.getByRole("button", { name: "Retry preparation with current facts" }).click();
  await expect(page.getByLabel("Application state")).toContainText("Needs user review", {
    timeout: 45000,
  });
  expect(
    (await (await page.request.get(`${base}/applications/${record.id}`, { headers })).json())
      .receipt,
  ).toEqual({});
});

test("partial stdio prefill preserves safe work and explicitly retries skipped controls", async ({
  page,
}) => {
  test.setTimeout(150000);
  const record = await start(page, false, "partial");
  await review(page, record);
  await page
    .getByLabel("I approve this exact reviewed draft and selected documents", { exact: false })
    .check();
  for (const name of ["Approve prefill snapshot", "Prefill approved fields through MCP"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("button", { name: "Confirm action", exact: true }).click();
  }
  await expect(page.getByLabel("Application state")).toContainText("Partially completed", {
    timeout: 45000,
  });
  await expect(page.getByText("Partial prefill preserved", { exact: true })).toBeVisible();
  await more(page, "Retry skipped prefill work");
  await page.getByRole("button", { name: "Confirm action", exact: true }).click();
  await expect(page.getByLabel("Application state")).toContainText(
    /Prefill complete|Needs submission approval/,
    {
      timeout: 45000,
    },
  );
  const current = await (
    await page.request.get(`${base}/applications/${record.id}`, { headers })
  ).json();
  expect(current.receipt.submitted).toBe(false);
  expect(current.milestones.submitted_by_user_at).toBeUndefined();
});

test("authentication fallback reconnects only after an explicit manual-step confirmation", async ({
  page,
}) => {
  test.setTimeout(90000);
  await start(page, false, "authentication");
  await expect(page.getByLabel("Application state")).toContainText("Waiting for user");
  await expect(page.getByText("The portal is waiting for you", { exact: true })).toBeVisible();
  await more(page, "Reconnect after completing manual step");
  await page.getByRole("button", { name: "Go back", exact: true }).click();
  await expect(page.getByLabel("Application state")).toContainText("Waiting for user");
  await more(page, "Reconnect after completing manual step");
  await page.getByRole("button", { name: "Confirm action", exact: true }).click();
  await expect(page.getByLabel("Application state")).toContainText("Needs user review", {
    timeout: 45000,
  });
  await page.getByRole("button", { name: "How this was prepared" }).click();
  await expect(page.getByLabel("MCP connection status")).toContainText("connected");
});

test("opening a portal session does not mark prefill or submission", async ({ page }) => {
  test.setTimeout(90000);
  const record = await start(page);
  await more(page, "Open portal session");
  await page.getByRole("button", { name: "Confirm action", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`${base}/applications/${record.id}`, { headers })).json())
          .milestones.external_form_opened_at,
    )
    .toBeTruthy();
  const current = await (
    await page.request.get(`${base}/applications/${record.id}`, { headers })
  ).json();
  expect(current.receipt).toEqual({});
  expect(current.milestones.prefill_completed_at).toBeUndefined();
  expect(current.milestones.submitted_by_user_at).toBeUndefined();
});

test("graduate application renders readable sections inside the MCP app", async ({ page }) => {
  test.setTimeout(120000);
  const record = await start(page, false, "graduate");
  const frame: FrameLocator = await form(page);
  await expect(frame.getByLabel("Institution", { exact: true })).toHaveValue(
    "Example Engineering University",
  );
  await expect(frame.getByLabel("GitHub URL", { exact: true })).toHaveValue(
    "https://github.com/student",
  );
  const body = frame.locator("body");
  await expect(body).toContainText("Developer Intern");
  await expect(body).toContainText("Career Helper");
  expect(await body.innerText()).not.toMatch(
    /confirmed_profile\.|"organization"\s*:|"institution"\s*:/,
  );
  const current = await (
    await page.request.get(`${base}/applications/${record.id}`, { headers })
  ).json();
  expect(current.draft.preview.engine).toBe("local_mcp");
  expect(current.receipt).toEqual({});
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
