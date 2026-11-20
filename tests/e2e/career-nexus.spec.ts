import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

async function confirmedProfile(page: Page) {
  await page.goto("/profile");
  await page.getByLabel("Full name", { exact: true }).fill("Nexus Student");
  await page.getByLabel("Your skills", { exact: true }).fill("Python, SQL");
  await page.getByLabel("Preferred roles", { exact: true }).fill("Backend Intern");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Your profile has been saved.");
  await page.getByLabel("I have reviewed the saved facts and confirm they are accurate.").check();
  await page.getByRole("button", { name: "Confirm profile facts" }).click();
  await expect(page.getByText("Current facts confirmed", { exact: true })).toBeVisible();
  await page.goto("/dashboard");
}

test("empty Nexus shows actual empty states and eight idle agents", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Your career, connected." })).toBeVisible();
  await expect(page.getByText("Live state stream", { exact: true })).toBeVisible();
  await expect(page.locator(".nexus-agent")).toHaveCount(8);
  await expect(page.locator('.nexus-agent[data-state="Active"]')).toHaveCount(0);
  await expect(page.getByText("0 in your workspace", { exact: true })).toBeVisible();
  await expect(page.locator(".nexus-opportunity")).toHaveCount(0);
  await expect(page.getByText("Make room for the right possibility.")).toBeVisible();
});

test("career nodes show saved profile facts and restore keyboard focus", async ({ page }) => {
  await confirmedProfile(page);
  const node = page.getByRole("button", { name: "Explore Skills", exact: true });
  await node.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Python", { exact: true })).toBeVisible();
  await expect(dialog.getByText("SQL", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(node).toBeFocused();
  for (const label of ["Projects", "Experience", "Education", "Target roles", "Applications"]) {
    await page.getByRole("button", { name: `Explore ${label}`, exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
  }
  await expect(page.getByText("Backend Intern", { exact: true }).first()).toBeVisible();
});

for (const width of [1440, 834, 390])
  test(`Nexus and navigation fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Your career, connected." })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy();
    await page.getByRole("button", { name: "Explore Skills", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    if (width < 1024)
      await page.getByRole("button", { name: "Open navigation", exact: true }).click();
    await page
      .getByRole("navigation", { name: "Student workspace" })
      .getByRole("link", { name: "Documents", exact: true })
      .click();
    await expect(page).toHaveURL(/\/documents$/);
  });

test("reduced motion keeps the constellation usable without tilt", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dashboard");
  const hero = page.locator(".nexus-hero");
  await expect(hero).toBeVisible();
  await hero.hover({ position: { x: 50, y: 50 } });
  expect(await hero.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  await page.getByRole("button", { name: "Explore Projects", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("stream disconnection is explicit and refresh stays available", async ({ page }) => {
  await page.route("**/dashboard/events", (route) => route.abort());
  await page.goto("/dashboard");
  await expect(page.getByText("Reconnecting", { exact: true })).toBeVisible();
  await expect(page.locator(".nexus-agent")).toHaveCount(8);
  await expect(page.locator('.nexus-agent[data-state="Active"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Refresh agent state" })).toBeEnabled();
  await page.unroute("**/dashboard/events");
  await expect(page.getByText("Live state stream", { exact: true })).toBeVisible({
    timeout: 20000,
  });
});

test("SSE state events update all statuses, progress and expandable details", async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = async (input, init) => {
      if (!String(input).endsWith("/dashboard/events")) return original(input, init);
      const encoder = new TextEncoder();
      const names = [
        "Idle",
        "Queued",
        "Active",
        "Waiting for approval",
        "Completed",
        "Failed",
        "Retrying",
        "Cancelled",
      ];
      const body = new ReadableStream({
        start(controller) {
          const agents = names.map((status, i) => ({
            id: i === 2 ? "ranking" : `test-${i}`,
            name: `Test Agent ${i}`,
            status,
            task: "Recorded test task",
            progress: i === 2 ? 42 : null,
            updated_at: "2026-10-22T10:00:00Z",
            run_id: `run-${i}`,
            source: "saved_workflow_state",
            href: "/matches",
            events: [
              {
                type: "AGENT_STATE",
                message: "Recorded test event",
                timestamp: "2026-10-22T10:00:00Z",
              },
            ],
          }));
          const send = () =>
            controller.enqueue(
              encoder.encode(
                `event: STATE_SNAPSHOT\ndata: ${JSON.stringify({ type: "STATE_SNAPSHOT", snapshot: { agents } })}\n\n`,
              ),
            );
          send();
          const timer = setTimeout(() => {
            agents[2].status = "Completed";
            agents[2].progress = 100;
            send();
          }, 2000);
          init?.signal?.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              controller.close();
            },
            { once: true },
          );
        },
      });
      return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
    };
  });
  await page.goto("/dashboard");
  await expect(page.getByText("Live state stream", { exact: true })).toBeVisible();
  for (const state of [
    "Idle",
    "Queued",
    "Active",
    "Waiting for approval",
    "Completed",
    "Failed",
    "Retrying",
    "Cancelled",
  ])
    await expect(page.locator(`.nexus-agent[data-state="${state}"]`).first()).toBeVisible();
  const ranking = page.locator(".nexus-agent").filter({ hasText: "Test Agent 2" });
  await ranking.locator("summary").click();
  await expect(ranking.getByText("Recorded test event")).toBeVisible();
  await expect(ranking).toHaveAttribute("data-state", "Completed");
  await expect(ranking.getByRole("progressbar")).toHaveAttribute("value", "100");
});

test("all existing navigation routes remain reachable and notifications use saved approvals", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Your career, connected." })).toBeVisible();
  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  await expect(page.getByText("No pending application approvals.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  for (const [name, path] of [
    ["My profile", "profile"],
    ["Documents", "documents"],
    ["Job workspace", "opportunities"],
    ["Opportunities", "jobs"],
    ["My matches", "matches"],
    ["Skill gaps", "skill-gaps"],
    ["Applications", "applications"],
    ["Cover letters", "cover-letters"],
    ["Resume tailoring", "resume-tailoring"],
    ["Workspace settings", "settings"],
    ["Overview", "dashboard"],
  ]) {
    await page
      .getByRole("navigation", { name: "Student workspace" })
      .getByRole("link", { name, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
    await expect(page.locator("main h1")).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("current matches show grounded drawers and profile changes hide stale recommendations", async ({
  page,
}) => {
  test.setTimeout(90000);
  await confirmedProfile(page);
  await page.goto("/matches");
  await page.getByLabel("Minimum hybrid score", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Find Matching Jobs", exact: true }).click();
  await expect(page.getByRole("article").first()).toBeVisible({ timeout: 45000 });
  await page.goto("/dashboard");
  await expect(page.locator(".nexus-opportunity")).toHaveCount(3);
  await page.getByRole("button", { name: "Why this match?", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  for (const heading of [
    "Matching profile evidence",
    "Missing requirements",
    "Location compatibility",
    "Score explanation",
  ])
    await expect(dialog.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Open full matching audit" })).toHaveAttribute(
    "href",
    "/matches",
  );
  await page.keyboard.press("Escape");
  await page
    .getByRole("navigation", { name: "Student workspace" })
    .getByRole("link", { name: "My profile", exact: true })
    .click();
  await page.getByLabel("Your skills", { exact: true }).fill("Rust");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Your profile has been saved.");
  await page.goto("/dashboard");
  await expect(
    page.getByText("Your profile has changed. Run matching again for current recommendations.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".nexus-opportunity")).toHaveCount(0);
});
