import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { launch } from "./browser.mjs";

test("the popup controls a real extension on a simulated Twitch tab", async t => {
  const { context, twitch, popup, open } = await launch();
  t.after(() => context.close());
  context.setDefaultTimeout(5000);
  const errors = [];
  for (const page of [popup, twitch]) page.on("pageerror", e => errors.push(e.message));
  await twitch.route("https://www.twitch.tv/**", route => route.fulfill({
    path: resolve("tests/twitch.html"), contentType: "text/html"
  }));
  await twitch.goto("https://www.twitch.tv/directory");
  await open();
  assert.equal(await popup.title(), "Twitch Filter");
  assert.equal(await popup.locator("h1").textContent(), "Twitch Filter");
  assert.ok(await popup.locator("header img").evaluate(img => img.complete && img.naturalWidth > 0));
  assert.equal(await popup.evaluate(() => chrome.runtime.getManifest().action.default_title), "Twitch Filter");
  const byName = name => popup.getByRole("button", { name, exact: true });
  async function add(text) {
    await popup.fill("#entry", text);
    await popup.press("#entry", "Enter");
  }
  async function check(hiddenIds) {
    await twitch.waitForFunction(ids => {
      const actual = [...document.querySelectorAll("[data-stream-sieve-hidden]")]
        .filter(el => getComputedStyle(el).display === "none").map(el => el.id);
      return actual.length === ids.length && ids.every(id => actual.includes(id));
    }, hiddenIds, { polling: 25 });
    for (const id of ["chat", "info", "other"]) assert.ok(await twitch.locator("#" + id).isVisible());
  }
  await t.test("category autocomplete works beyond the current page with mouse and keyboard", async () => {
    const entry = popup.getByRole("combobox", { name: "Search games or categories" });
    const options = popup.locator("#choices").getByRole("option");
    await entry.fill("LeAGue");
    assert.deepEqual(await options.locator(".name").allTextContents(), [
      "League of Legends", "League of Legends: Wild Rift", "Rocket League"
    ]);
    assert.equal(await entry.getAttribute("aria-activedescendant"), "choice-0");
    await entry.press("ArrowDown");
    assert.equal(await entry.getAttribute("aria-activedescendant"), "choice-1");
    await entry.press("ArrowUp");
    await entry.press("Enter");
    await byName("Show League of Legends").waitFor();
    assert.equal(await entry.inputValue(), "");
    await entry.fill("League");
    assert.equal(await options.getByText("League of Legends", { exact: true }).count(), 0);
    await options.filter({ hasText: "Rocket League" }).click();
    await byName("Show Rocket League").click();
    await byName("Show League of Legends").click();
    await entry.fill("counter strike");
    assert.equal(await options.first().locator(".name").textContent(), "Counter-Strike");
    await entry.fill("LoL");
    await popup.locator("form .primary").click();
    await byName("Show League of Legends").click();
    await entry.fill("Uncatalogued category");
    assert.equal(await options.count(), 0);
    await entry.press("Enter");
    await byName("Show Uncatalogued category").click();
    await entry.fill("Just ch");
    assert.equal(await options.filter({ hasText: "Just Chatting" }).count(), 1);
    await entry.press("Escape");
    assert.equal(await entry.getAttribute("aria-activedescendant"), null);
    await popup.click("#streamers");
    await popup.fill("#entry", "League");
    assert.equal(await options.count(), 0);
    assert.equal(await entry.count(), 0);
    await popup.click("#categories");
    await check([]);
  });
  await t.test("exact matches from suggestions, duplicate protection and persistence", async () => {
    await check([]);
    await byName("Hide Just Chatting").click();
    await check(["game", "side", "stream", "directory"]);
    await add(" JUST   chatting ");
    await popup.getByText(/already on your hidden list/).waitFor();
    assert.equal(await popup.locator("#saved li").count(), 1);
    await open();
    await byName("Show Just Chatting").waitFor();
    await twitch.reload();
    await check(["game", "side", "stream", "directory"]);
  });
  await t.test("scope, pause and restore apply to open tabs immediately", async () => {
    await popup.getByText("Sidebar", { exact: true }).click();
    await check(["side"]);
    await popup.getByText("Browse", { exact: true }).click();
    await check(["game", "stream", "directory"]);
    await popup.click("#enabled");
    await check([]);
    await popup.getByText("Both", { exact: true }).click();
    await popup.click("#enabled");
    await check(["game", "side", "stream", "directory"]);
    await byName("Show Just Chatting").click();
    await check([]);
  });
  await t.test("collapsed sidebar games, channel links, invalid input and overlapping filters", async () => {
    await add("animals, aquariums, and zoos");
    await check(["collapsed"]);
    await popup.click("#streamers");
    await add("https://example.com/sunbear");
    await popup.getByText(/Use a Twitch username/).waitFor();
    await add("https://www.twitch.tv/SunBear?ref=hello");
    await check(["collapsed", "side", "stream"]);
    await add("@turtle");
    await popup.click("#categories");
    await byName("Show Animals, Aquariums, and Zoos").click();
    await check(["collapsed", "side", "stream"]);
    await popup.click("#streamers");
    await byName("Show turtle").click();
    await check(["side", "stream"]);
  });
  await t.test("late and reused cards track changes to the game and channel", async () => {
    await twitch.evaluate(() => {
      const copy = document.querySelector("#stream").cloneNode(true);
      copy.id = "new";
      document.querySelector("main .tw-tower").append(copy);
    });
    await check(["side", "stream", "new"]);
    await twitch.locator("#new a").first().evaluate(el => { el.href = "/fox"; });
    await check(["side", "stream"]);
    await popup.click("#categories");
    await add("Just Chatting");
    await check(["side", "game", "stream", "directory", "new"]);
    await twitch.locator("#new a").last().evaluate(el => { el.firstChild.data = "Just Chatting 2"; });
    await check(["side", "game", "stream", "directory"]);
    await popup.click("#streamers");
    await byName(/^Show sunbear$/i).click();
    await twitch.locator("#side .side-nav-card__metadata p").evaluate(el => {
      el.title = "Chess";
      el.textContent = "Chess";
    });
    await check(["game", "stream", "directory"]);
    await twitch.locator("#stream").evaluate(el => el.replaceChildren("No longer a stream"));
    await check(["game", "directory"]);
    await popup.click("#enabled");
    await check([]);
    assert.deepEqual(errors, []);
  });
});
