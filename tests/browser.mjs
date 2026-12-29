import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const html = readFileSync(".next/server/app/index.html", "utf8");
assert.match(html, /<h1.*project draft/);
assert.doesNotMatch(html, /fonts.googleapis.com/);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: {width, height: 844} });
    page.setDefaultTimeout(6000);
    const errors = [];
    const statusCalls = [];
    page.on("pageerror", error => errors.push(error.message));
    let session = { user: null };
    const writes = [];
    const reads = [];
    const checklist = {};
    let reports = 0;
    let recovered;
    const cloud = { id: "cloud", title: "Study", chapters: {1: {title: "Introduction", content: "Original"}}, references: [], supervisorNotes: [], frontMatter: {} };
    await page.route("**/*", route => {
      const request = route.request();
      const {pathname} = new URL(request.url());
      if (pathname === "/api/generate-topics") {
        const body=request.postDataJSON();
        assert.equal(body.department,"Economics");
        assert.equal(body.consent,true);
        return route.fulfill({json:{suggestions:[1,2,3].map(i=>({
          title:"Student spending "+i,problemStatement:"Question",aim:"Investigate",objectives:["Compare"],researchQuestions:["How?"],feasibilityChecks:["Access"]
        }))}});
      }
      if (pathname === "/api/api-status") statusCalls.push(pathname);
      if (pathname === "/api/beta/feedback") {
        reports++;
        return reports === 1
          ? route.fulfill({status:503,json:{error:"Please retry"}})
          : route.fulfill({status:201,json:{saved:true}});
      }
      if (pathname === "/api/beta/checklist") {
        if (request.method() === "PATCH") {
          const {task,state} = request.postDataJSON();
          checklist[task] = state;
        }
        return route.fulfill({json:checklist});
      }
      if (request.method() === "POST" && pathname === "/") {
        return route.fulfill({contentType: "text/x-component", body: '0:{"a":"$@1","f":"","b":"mock"}\n1:' + JSON.stringify(session) + '\n'});
      }
      if (pathname === "/api/projects") {
        if (request.method() === "PUT") {
          writes.push(request.postDataJSON());
          if (writes.at(-1).revision === null) {
            recovered = writes.at(-1).project;
            return route.fulfill({json: {revision: "new"}});
          }
          return route.fulfill({status: 503, json: {error: "Offline"}});
        }
        reads.push(new URL(request.url()).search);
        const project = recovered || cloud;
        return route.fulfill({json: {projects: [{id: project.id, title: project.title}], latest: {project, revision: "v1"}}});
      }
      if (pathname === "/") return route.fulfill({contentType: "text/html", body: html});
      if (pathname.startsWith("/_next/static/")) return route.fulfill({path: ".next/" + pathname.slice(7)});
      return route.fulfill({json: {}});
    });
    await page.goto("http://localhost:" + (process.env.TEST_PORT || 3000) + "/");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button",{name:"Generate project topics"}).first().click();
    await page.locator("#account-name").fill("Test Student");
    await page.locator("#account-email").fill("test@example.com");
    await page.locator('input[name="password"]').fill("Test-fixture-521!");
    session={user:{id:"topic-test",name:"Test Student"}};
    await page.locator('form button[type="submit"]:visible').first().click();
    await page.getByLabel("Academic department",{exact:true}).fill("Economics");
    assert.equal(await page.locator("#student-name").count(),0);
    await page.locator("#topic-interest").fill("Student spending habits");
    await page.locator(".project-setup-modal .consent-label input").check();
    await page.getByRole("button",{name:"Suggest 3 topic ideas"}).click();
    await page.getByRole("button",{name:"Use this topic and continue"}).nth(1).click();
    await page.locator("#student-name").waitFor();
    assert.equal(await page.locator('textarea[placeholder*="Fraud Detection"]').inputValue(),"Student spending 2");
    assert.equal(await page.getByLabel("Academic department",{exact:true}).inputValue(),"Economics");
    assert.deepEqual(reads.splice(0), ["?include=latest"]);
    session={user:null};
    await page.reload();
    await page.waitForLoadState("networkidle");
    assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").some(r => r.name.includes("fonts.googleapis.com"))), false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const beta = page.getByRole("button",{name:"Feedback and testing checklist"});
    const checks = page.getByRole("button",{name:"Testing checklist",exact:true});
    const loginCheck = page.getByLabel("Sign out and back in");
    await beta.click();
    await page.locator('select[name="feature"]').selectOption("Account");
    await page.locator('select[name="rating"]').selectOption("4");
    await page.locator('textarea[name="message"]').fill("Testing sign in");
    const send = page.getByRole("button",{name:"Send feedback"});
    await send.click();
    await page.getByText("Please retry").waitFor();
    assert.equal(await page.locator('textarea[name="message"]').inputValue(),"Testing sign in");
    await send.click();
    await page.getByText("Your feedback reached the team.").waitFor();
    await checks.click();
    await loginCheck.selectOption("Passed");
    await page.keyboard.press("Escape");
    await beta.click();
    await checks.click();
    assert.equal(await loginCheck.inputValue(),"Passed");
    assert.deepEqual(checklist,{});
    await page.keyboard.press("Escape");
    await page.getByRole("button", {name: "How to use ProjectPilot"}).click();
    const guide = page.locator("#how-it-works");
    assert.equal(await guide.locator(".step-card").count(), 4);
    await guide.getByRole("button", {name: "Start a project"}).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)));
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await page.locator(".account-menu-trigger").click();
    await page.getByRole("menuitem", {name: /sign in/i}).click();
    await dialog.locator('input[type="password"]').waitFor();
    assert.equal(await dialog.getByText("Forgot password?").getAttribute("href"),"/forgot-password");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await page.getByRole("button", {name: "Student Dashboard", exact: true}).last().click();
    await page.locator(".dashboard-wrapper").waitFor();
    await page.locator(".logo-brand").first().click();
    await page.getByRole("button", {name: "Chapter Studio", exact: true}).last().click();
    await page.getByRole("heading", {name: "Chapter Studio"}).waitFor();
    assert.equal(await page.locator(".editor-textarea").count(), 0);
    if (width === 1440) {
      session = {user: {id: "student", name: "Test"}};
      await page.evaluate(() => localStorage.setItem("projectpilot_project", JSON.stringify({id: "guest", title: "Guest draft", chapters: {}, references: []})));
      const prompts = [];
      page.on("dialog", async dialog => {
        prompts.push(dialog.message());
        if (/Sign out anyway|Recover unsaved/.test(dialog.message())) await dialog.accept();
        else await dialog.dismiss();
      });
      await page.reload();
      await page.waitForLoadState("networkidle");
      assert.match(prompts[0] || "", /Import the guest project/);
      assert.equal(writes.length, 0);
      assert.deepEqual(reads, ["?include=latest"]);
      await beta.click();
      await checks.click();
      assert.equal(await loginCheck.inputValue(),"Untested");
      await loginCheck.selectOption("Failed");
      await page.getByText(/1 of 34 tested/).waitFor();
      assert.equal(checklist.login,"Failed");
      await page.keyboard.press("Escape");
      await page.getByRole("button", {name: "Chapter Studio", exact: true}).last().click();
      const editor = page.locator(".editor-textarea");
      await editor.waitFor();
      assert.equal(await editor.inputValue(), "Original");
      await page.context().setOffline(true);
      await editor.fill("Changed");
      await page.getByText(/Offline. Keep this tab/).waitFor();
      assert.equal(writes.length,0);
      await page.context().setOffline(false);
      await page.getByText(/Cloud save failed/).first().waitFor();
      assert.equal(writes[0].revision, "v1");
      assert.equal(writes[0].project.id, "cloud");
      assert.match(await page.evaluate(() => sessionStorage.getItem("projectpilot_pending_student")), /Changed/);
      session = {user: null};
      await page.locator(".account-menu-trigger").click();
      await page.getByRole("menuitem", {name: /sign out/i}).click();
      await page.getByLabel("Open account menu").waitFor();
      assert.match(prompts.at(-1), /Sign out anyway/);
      assert.match(await page.evaluate(() => localStorage.getItem("projectpilot_project")), /Guest draft/);
      session = {user: {id: "student", name: "Test"}};
      await page.reload();
      await page.waitForLoadState("networkidle");
      assert.notEqual(recovered.id, cloud.id);
      assert.equal(recovered.chapters[1].content, "Changed");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("projectpilot_pending_student")), null);
    }
    assert.equal(await page.locator(".nav-key-status").count(), 0);
    assert.deepEqual(statusCalls, []);
    assert.deepEqual(errors, []);
    console.log("Passed at", width, "px");
    await page.close();
  }
} finally {
  await browser.close();
}
