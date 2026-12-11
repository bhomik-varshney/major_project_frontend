import { test, expect, type Page } from "@playwright/test";
const base = process.env["E2E_API_BASE_URL"] || "http://localhost:8000/api/v1";
const headers = { "X-Workspace-Client": "careeros-web" };

async function seed(page: Page, overflow = false) {
  await page.goto("/dashboard");
  expect((await page.request.post(`${base}/session`, { headers })).ok()).toBe(true);
  const long = (s: string) =>
    `${s} ${"Designed, implemented, benchmarked and documented a production feature with tests, monitoring, dashboards and runbooks across teams. ".repeat(3)}`;
  const created = await page.request.post(`${base}/profile`, {
    headers,
    data: {
      name: "Riya Sharma",
      email: "workspace@example.com",
      phone: "+91 9000000000",
      location: "Bengaluru, India",
      skills: ["Python", "SQL", "FastAPI", "Docker", "Git"],
      career_objective: "Backend engineering roles.",
      education: [
        {
          institution: "Example University",
          qualification: "B.Tech Computer Engineering",
          start_year: "2022",
          end_year: "2026",
        },
      ],
      experience: Array.from({ length: overflow ? 5 : 1 }, (_, i) => ({
        organization: `Example Labs ${i + 1}`,
        role: "Backend Intern",
        description: overflow
          ? long("Built services.")
          : "Built FastAPI services handling 2k requests per minute.",
        technologies: ["Python", "FastAPI"],
      })),
      projects: Array.from({ length: overflow ? 6 : 1 }, (_, i) => ({
        name: `Career Helper ${i + 1}`,
        description: overflow ? long("Retrieval service.") : "Retrieval service with SQL.",
        technologies: ["Python", "SQL"],
      })),
    },
  });
  expect(created.ok()).toBe(true);
  const verified = await page.request.post(`${base}/profile/verify`, {
    headers,
    data: { expected_revision: (await created.json()).revision, confirmed: true },
  });
  expect(verified.ok()).toBe(true);
  const job = (
    await (
      await page.request.get(
        `${base}/jobs?category=backend&location=Bengaluru&availability=active&page_size=1`,
        {
          headers,
        },
      )
    ).json()
  ).items[0];
  await page.request.put(`${base}/matching/bookmarks/${job.id}`, { headers });
  const app = await (
    await page.request.post(`${base}/applications`, { headers, data: { job_id: job.id } })
  ).json();
  return { job, app };
}

const steps = (page: Page) => page.getByRole("list", { name: "Steps for this job" });

test("resume and cover letter are tailored, previewed, approved and attached without leaving the job", async ({
  page,
}) => {
  test.setTimeout(240000);
  const { job, app } = await seed(page);
  await page.goto(`/opportunities?job=${job.id}&application=${app.id}&step=resume`);
  await page.getByRole("button", { name: "Tailor my resume" }).click();
  await expect(page.getByRole("img", { name: "Tailored resume preview" })).toBeVisible({
    timeout: 120000,
  });
  // The page preview opens enlarged in a dialog, can zoom, and closes with Escape.
  await page.getByRole("button", { name: "Enlarge tailored resume preview" }).click();
  const enlarged = page.getByRole("dialog");
  await expect(enlarged.getByRole("img", { name: /enlarged$/ })).toBeVisible();
  await enlarged.getByRole("button", { name: "Zoom in" }).click();
  await expect(enlarged.getByRole("button", { name: "Fit to screen" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(enlarged).toHaveCount(0);
  await page.getByLabel("I reviewed the facts, order and one-page PDF.").check();
  await page.getByRole("button", { name: "Approve resume" }).click();
  await page.getByRole("button", { name: "Attach to application" }).click();
  await expect(page.getByText("Attached to this application", { exact: true })).toBeVisible({
    timeout: 30000,
  });

  await steps(page)
    .getByRole("button", { name: /Letter/ })
    .click();
  await page.getByRole("button", { name: "Write cover letter" }).click();
  await expect(page.getByRole("img", { name: "Cover letter preview" })).toBeVisible({
    timeout: 120000,
  });
  await page.getByRole("button", { name: "Why?" }).click();
  await expect(page.getByText("Every claim and its source", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("I reviewed the letter and its PDF.").check();
  await page.getByRole("button", { name: "Approve letter" }).click();
  await page.getByRole("button", { name: "Attach to application" }).click();
  await expect(page.getByText("Attached to this application", { exact: true })).toBeVisible({
    timeout: 30000,
  });

  // Both documents are offered (and pre-selected) inside the MCP application form.
  await steps(page).getByRole("button", { name: /Apply/ }).click();
  await page.getByRole("button", { name: "Prepare application", exact: true }).click();
  const frame = page.frameLocator('iframe[title="Application form (MCP app)"]');
  const attachments = frame.getByRole("region", { name: "Attachments" });
  await expect(attachments).toContainText("Tailored resume for this job", { timeout: 45000 });
  await expect(attachments).toContainText("Cover letter for this job");
  await expect(attachments).toContainText("2 selected");
});

test("an overflowing resume shows its draft and the next step instead of an empty preview", async ({
  page,
}) => {
  test.setTimeout(180000);
  const { job, app } = await seed(page, true);
  await page.goto(`/opportunities?job=${job.id}&application=${app.id}&step=resume`);
  await page.getByRole("button", { name: "Tailor my resume" }).click();
  await expect(
    page.getByText("Your content does not fit on one page", { exact: true }),
  ).toBeVisible({
    timeout: 150000,
  });
  await expect(page.getByText(/Draft · page 1 of \d — does not fit one page/)).toBeVisible();
  await expect(page.getByRole("img", { name: "Tailored resume preview" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve resume" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Edit bullets in profile" })).toBeVisible();
});

test("switching steps keeps the scroll position instead of jumping to the top", async ({
  page,
}) => {
  test.setTimeout(120000);
  const { job, app } = await seed(page);
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto(`/opportunities?job=${job.id}&application=${app.id}&step=gaps`);
  const list = steps(page);
  await expect(list).toBeVisible();
  // Put the stepper near the top of the viewport, i.e. the page is scrolled down.
  await list.evaluate((el) =>
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 40),
  );
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(100);
  for (const name of [/Resume/, /Letter/, /Apply/, /Track/, /Fit/]) {
    await list.getByRole("button", { name }).click();
    await expect(page).toHaveURL(/step=/);
    await page.waitForTimeout(300);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(5);
  }
});
