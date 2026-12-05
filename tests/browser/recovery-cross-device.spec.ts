import { test, expect, type BrowserContext } from "@playwright/test";
import { createHash, randomUUID, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

const origin = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

function createFixture() {
  if (!process.env.FLOWPLAN_DATA_DIR) throw new Error("FLOWPLAN_DATA_DIR is required");
  const db = new DatabaseSync(join(process.env.FLOWPLAN_DATA_DIR, "flowplan.sqlite"));
  db.exec("PRAGMA busy_timeout=5000;");
  const userId = randomUUID();
  const workspaceId = randomUUID();
  const spaceId = randomUUID();
  const pageId = randomUUID();
  const sessions = [randomBytes(32).toString("base64url"), randomBytes(32).toString("base64url")];
  try {
    db.prepare("INSERT INTO users(id,subject,name,email) VALUES(?,?,?,?)")
      .run(userId, `local:${userId}`, "Recovery Test User", `${userId}@example.test`);
    // The browser spec opens the real workspace UI; mark this synthetic test
    // account as onboarded so the first-run dialog doesn't block Resume.
    db.prepare("UPDATE users SET onboarded_at=? WHERE id=?").run(Date.now(), userId);
    db.prepare("INSERT INTO workspaces(id,name,created_by) VALUES(?,?,?)")
      .run(workspaceId, "UNPAUSE Engineering Test", userId);
    db.prepare("INSERT INTO members(workspace_id,user_id,role) VALUES(?,?,'owner')")
      .run(workspaceId, userId);
    db.prepare("INSERT INTO spaces(id,workspace_id,name,icon,visibility,owner_id) VALUES(?,?,?,'folder','team',?)")
      .run(spaceId, workspaceId, "Engineering", userId);
    db.prepare("INSERT INTO pages(id,workspace_id,space_id,title,kind,created_by) VALUES(?,?,?,?,'document',?)")
      .run(pageId, workspaceId, spaceId, "Sprint Planning", userId);
    db.prepare("INSERT INTO documents(page_id,html) VALUES(?, '<p></p>')").run(pageId);
    const insertSession = db.prepare("INSERT INTO sessions(token,user_id,groups_json,expires) VALUES(?,?,?,?)");
    for (const token of sessions) insertSession.run(hash(token), userId, "[]", Date.now() + 10 * 60_000);
  } catch (error) {
    db.close();
    throw error;
  }
  db.close();
  return {
    userId,
    workspaceId,
    pageId,
    sessions,
    cleanup() {
      const clean = new DatabaseSync(join(process.env.FLOWPLAN_DATA_DIR!, "flowplan.sqlite"));
      try {
        // workspaces.created_by has a restrictive foreign key, so remove the
        // fixture workspace before its owner. Its children cascade normally.
        clean.prepare("DELETE FROM workspaces WHERE id=?").run(workspaceId);
        clean.prepare("DELETE FROM users WHERE id=?").run(userId);
      }
      finally { clean.close(); }
    },
  };
}

async function signIn(context: BrowserContext, token: string) {
  await context.addCookies([{
    name: "flowplan_session",
    value: token,
    url: origin,
    httpOnly: true,
    sameSite: "Lax",
  }]);
}

test("a second authenticated device retrieves and restores the synchronized checkpoint", async ({ browser }, info) => {
  test.skip(!process.env.FLOWPLAN_DATA_DIR, "FLOWPLAN_DATA_DIR of the test server is required.");
  test.skip(info.project.name !== "desktop", "The two-device flow runs once.");
  test.setTimeout(120_000);

  const fixture = createFixture();
  const publicContext = await browser.newContext({ locale: "en-US", viewport: { width: 1440, height: 1000 } });
  const deviceA = await browser.newContext({ locale: "en-US" });
  const deviceB = await browser.newContext({ locale: "en-US" });
  try {
    const publicPage = await publicContext.newPage();
    await publicPage.goto(origin);
    await expect(publicPage.locator("#hero-headline")).toBeVisible();
    await expect(publicPage.locator("canvas").first()).toBeVisible({ timeout: 15_000 });
    await publicPage.screenshot({ path: join(info.outputDir, "unpause-landing.png") });

    await signIn(deviceA, fixture.sessions[0]);
    await signIn(deviceB, fixture.sessions[1]);
    await deviceA.addInitScript(() => localStorage.setItem("device-marker", "A"));
    await deviceB.addInitScript(() => localStorage.setItem("device-marker", "B"));

    const pageA = await deviceA.newPage();
    const pageB = await deviceB.newPage();
    // Stay outside the workspace until Device A has saved the chosen test
    // checkpoint, so the app's automatic initial capture doesn't race it.
    await pageA.goto(`${origin}/api/health`);
    await pageB.goto(`${origin}/api/health`);
    await expect(pageA.locator("body")).toBeVisible();
    await expect(pageB.locator("body")).toBeVisible();
    expect(await pageA.evaluate(() => localStorage.getItem("device-marker"))).toBe("A");
    expect(await pageB.evaluate(() => localStorage.getItem("device-marker"))).toBe("B");

    const checkpointId = randomUUID();
    const checkpoint = {
      schemaVersion: 1,
      checkpointId,
      workspaceId: fixture.workspaceId,
      deviceSessionId: randomUUID(),
      capturedAt: new Date().toISOString(),
      baseRevision: 0,
      context: {
        route: `/#page=${fixture.pageId}`,
        workspaceId: fixture.workspaceId,
        pageId: fixture.pageId,
        editorDraft: {
          type: "doc",
          content: [{ type: "paragraph", content: [{ type: "text", text: "Recovered editor draft from Device A" }] }],
        },
        filters: { status: ["in progress"] },
        panels: { taskDetails: "api-authentication" },
        scroll: { x: 0, y: 540 },
        workflowStage: "sprint-planning",
      },
      metadata: { deviceLabel: "Device A", deviceClass: "desktop", source: "manual" },
    };

    const saved = await pageA.request.post(`${origin}/api/recovery/checkpoints`, {
      headers: { origin },
      data: checkpoint,
    });
    expect(saved.status()).toBe(201);
    const savedCheckpoint = await saved.json() as { status: string; revision: number };
    expect(savedCheckpoint.status).toBe("synced");
    for (const page of [pageA, pageB]) {
      await page.evaluate(({ userId, workspaceId, revision }) => {
        localStorage.setItem(`unpause:recovery:base:${userId}:${workspaceId}`, String(revision));
      }, { userId: fixture.userId, workspaceId: fixture.workspaceId, revision: savedCheckpoint.revision });
    }

    const listed = await pageB.request.get(`${origin}/api/recovery/checkpoints?limit=10`);
    expect(listed.ok()).toBe(true);
    expect((await listed.json()).checkpoints).toEqual(expect.arrayContaining([
      expect.objectContaining({ checkpointId, deviceLabel: "Device A", status: "synced" }),
    ]));

    const retrieved = await pageB.request.get(`${origin}/api/recovery/checkpoints/${checkpointId}`);
    expect(retrieved.ok()).toBe(true);
    const candidate = await retrieved.json();
    expect(candidate.workspaceAccessible).toBe(true);
    expect(candidate.pageAccessible).toBe(true);
    expect(candidate.checkpoint.context).toMatchObject({
      pageId: fixture.pageId,
      editorDraft: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Recovered editor draft from Device A" }] }],
      },
      filters: { status: ["in progress"] },
      panels: { taskDetails: "api-authentication" },
      scroll: { x: 0, y: 540 },
    });

    // Open the Lab on both contexts before creating a new checkpoint so the
    // second device proves it receives availability without a page reload.
    await pageA.goto(origin);
    await expect(pageA.getByRole("region", { name: "Your work, connected." })).toBeVisible();
    await pageA.screenshot({ path: join(info.outputDir, "unpause-command-center.png") });
    const paletteInputA = pageA.getByLabel("Search or command");
    await expect(async () => {
      if (!(await paletteInputA.isVisible())) await pageA.keyboard.press("ControlOrMeta+k");
      await expect(paletteInputA).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await paletteInputA.fill("> recovery lab");
    await pageA.locator(".palette-option").filter({ hasText: "Recovery Lab" }).click();
    await expect(pageA.locator("#recovery-lab-title")).toBeVisible();
    await pageA.screenshot({ path: join(info.outputDir, "unpause-recovery-lab.png") });

    await pageB.goto(origin);
    const paletteInputB = pageB.getByLabel("Search or command");
    await expect(async () => {
      if (!(await paletteInputB.isVisible())) await pageB.keyboard.press("ControlOrMeta+k");
      await expect(paletteInputB).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await paletteInputB.fill("> recovery lab");
    await pageB.locator(".palette-option").filter({ hasText: "Recovery Lab" }).click();
    await expect(pageB.locator("#recovery-lab-title")).toBeVisible();
    const deviceBCheckpoints = pageB.getByRole("region", { name: "Server checkpoints" }).getByRole("listitem");
    await expect(deviceBCheckpoints.first()).toBeVisible({ timeout: 12_000 });
    const checkpointCountBefore = await deviceBCheckpoints.count();

    await pageA.getByRole("button", { name: "Capture this session" }).click();
    await expect(pageA.getByText("Checkpoint saved locally and confirmed by the server.")).toBeVisible({ timeout: 15_000 });
    await expect.poll(() => deviceBCheckpoints.count(), { timeout: 12_000 }).toBeGreaterThan(checkpointCountBefore);

    // Exercise the actual Device B Resume flow after verifying the API
    // response: open the command, select Device A's checkpoint, and confirm.
    await pageB.goto(origin);
    const paletteInput = pageB.getByLabel("Search or command");
    await expect(async () => {
      if (!(await paletteInput.isVisible())) await pageB.keyboard.press("ControlOrMeta+k");
      await expect(paletteInput).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await paletteInput.fill("> resume");
    const resumeCommand = pageB.locator(".palette-option").filter({ hasText: "Resume your work" });
    await expect(resumeCommand).toBeVisible();
    await resumeCommand.click();
    const deviceCard = pageB.locator(".checkpoint-card").filter({ hasText: "Device A" });
    await expect(deviceCard).toBeVisible();
    await deviceCard.click();
    await expect(pageB.getByText(/Last synced:/)).toBeVisible();
    await pageB.getByRole("button", { name: "Resume", exact: true }).click();
    await pageB.waitForURL(new RegExp(`#page=${fixture.pageId}`));
    await expect(pageB.getByLabel("Document content", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(pageB.locator('[contenteditable="true"]').getByText("Recovered editor draft from Device A")).toBeVisible({ timeout: 20_000 });
  } finally {
    await publicContext.close();
    await deviceA.close();
    await deviceB.close();
    fixture.cleanup();
  }
});
