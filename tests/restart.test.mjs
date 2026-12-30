import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { launch } from "./browser.mjs";

test("permanent hides work after restarting the browser without reopening the popup", async t => {
  const base = resolve(tmpdir());
  const profileDirectory = await mkdtemp(join(base, "twitch-filter-restart-"));
  t.after(async () => {
    assert.equal(dirname(profileDirectory), base);
    await rm(profileDirectory, { recursive: true, force: true, maxRetries: 5 });
  });
  const fixture = (await readFile(new URL("twitch.html", import.meta.url), "utf8"))
    .replaceAll("Just Chatting", "League of Legends")
    .replaceAll("just-chatting", "league-of-legends");
  const home = "https://www.twitch.tv/";
  const row = await readFile(new URL("recommended-row.html", import.meta.url), "utf8");

  const first = await launch({ profileDirectory });
  try {
    first.context.setDefaultTimeout(5000);
    await first.twitch.route(home, route => route.fulfill({ contentType: "text/html", body: fixture }));
    await first.twitch.goto(home);
    await first.twitch.locator("#side").waitFor();
    await first.open();
    await first.popup.fill("#entry", "League");
    await first.popup.press("#entry", "Enter");
    await first.popup.getByRole("button", { name: "Show League of Legends", exact: true }).waitFor();
    assert.deepEqual(await first.popup.evaluate(() => chrome.storage.local.get(["categories", "expires"])),
      { categories: ["League of Legends"], expires: {} });
    await first.twitch.locator("#side").waitFor({ state: "hidden" });
  } finally {
    await first.context.close();
  }

  const { context, twitch } = await launch({ profileDirectory });
  try {
    context.setDefaultTimeout(5000);
    // Hold back the recommendation until after the initial filters have applied.
    await twitch.route(home, route => route.fulfill({
      contentType: "text/html",
      body: fixture + '<script>window.lateCard = document.getElementById("stream"); lateCard.remove();</script>'
    }));
    await twitch.goto(home);
    for (const id of ["side", "game"]) {
      await twitch.locator("#" + id).waitFor({ state: "attached" });
      await twitch.locator("#" + id).waitFor({ state: "hidden" });
    }
    await twitch.locator("#other").evaluate(other => other.before(window.lateCard));
    await twitch.locator("#stream").waitFor({ state: "attached" });
    await twitch.locator("#stream").waitFor({ state: "hidden" });
    await twitch.locator("main").evaluate((el, html) => el.insertAdjacentHTML("beforeend", html), row);
    await twitch.locator("#league-row").waitFor({ state: "attached" });
    await twitch.locator("#league-row").waitFor({ state: "hidden" });
    for (const id of ["other", "collapsed", "chat"]) assert.ok(await twitch.locator("#" + id).isVisible());
  } finally {
    await context.close();
  }
});
