import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { launch } from "./browser.mjs";

test("favorites, temporary filters and one-step undo", async t => {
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
  const click = name => popup.getByRole("button", { name, exact: true }).click();
  const get = () => popup.evaluate(() => chrome.storage.local.get(null));
  const set = patch => popup.evaluate(values => chrome.storage.local.set(values), patch);
  const wait = (selector, state = "visible") => twitch.locator(selector).waitFor({ state });
  const hide = selector => wait(selector, "hidden");
  const duration = popup.getByLabel("Hide duration", { exact: true });

  await t.test("pre-upgrade lists and category exceptions work on every surface", async () => {
    await set({ categories: ["Just Chatting"], streamers: ["owl"] });
    await open();
    await hide("#side");
    await hide("#stream");
    await hide("#offline");
    await hide("#directory");
    await popup.click("#streamers");
    await click("Always show sunbear");
    await wait("#side");
    await wait("#stream");
    await hide("#game");
    await hide("#directory");
    await popup.fill("#entry", "https://twitch.tv/PUFFIN");
    await click("Favorite");
    await wait("#directory article");
    await twitch.locator("#directory .tw-tower").evaluate(tower => {
      const another = tower.firstElementChild.cloneNode(true);
      another.id = "unstarred";
      another.querySelector("a").href = "/notpuffin";
      tower.append(another);
    });
    await hide("#unstarred");
    await wait("#directory a[href='/puffin']");
    await open();
    assert.equal(await popup.locator("#favorites li").count(), 2);
    await popup.locator("#feedback").waitFor({ state: "hidden" });
    await click("Unstar puffin");
    await hide("#directory");
    await click("Undo");
    await wait("#directory a[href='/puffin']");
    await hide("#unstarred");
    await popup.fill("#entry", "@SUNBEAR");
    await popup.press("#entry", "Enter");
    await popup.getByText(/Unstar sunbear before hiding/).waitFor();
    await click("Unstar sunbear");
    await hide("#stream");
    await hide("#side");
    await click("Undo");
    await wait("#stream");
    await wait("#side");
    await hide("#offline");
  });

  await t.test("favorites replace a streamer hide, and undo restores its exact deadline", async () => {
    await click("Show owl");
    await wait("#offline");
    await duration.selectOption("168");
    await click("Hide owl");
    await hide("#offline");
    const until = (await get()).expires["streamers:owl"];
    assert.ok(Math.abs(until - Date.now() - 7 * 86400000) < 5000);
    assert.equal(await duration.inputValue(), "0");
    assert.match(await popup.locator("#saved time").innerText(), /7d left/);
    await click("Always show owl");
    await wait("#offline");
    assert.equal((await get()).expires["streamers:owl"], undefined);
    await click("Undo");
    await hide("#offline");
    assert.equal((await get()).expires["streamers:owl"], until);
    await click("Show owl");
    await wait("#offline");
    await popup.click("#categories");
    await click("Show Just Chatting");
    await wait("#game");
    await duration.selectOption("24");
    await popup.fill("#entry", "Just ch");
    await popup.press("#entry", "Enter");
    await hide("#game");
    const untilGame = (await get()).expires["categories:just chatting"];
    assert.ok(Math.abs(untilGame - Date.now() - 86400000) < 5000);
    await wait("#side");
    await click("Undo");
    await wait("#game");
    assert.deepEqual((await get()).expires, {});
    await popup.locator("#feedback").waitFor({ state: "hidden" });
  });

  await t.test("expiry takes effect with the popup closed and preserves unrelated filters", async () => {
    await set({
      categories: ["Just Chatting", "Chess"], streamers: ["turtle"],
      favorites: [], expires: { "categories:just chatting": Date.now() + 1400 }
    });
    await hide("#side");
    await hide("#game");
    await hide("#other");
    await hide("#collapsed");
    await popup.goto("about:blank");
    await twitch.bringToFront();
    await wait("#game");
    await wait("#side");
    await wait("#stream");
    await hide("#other");
    await hide("#collapsed");
    await open();
    await popup.locator("#saved").getByText("Chess", { exact: true }).waitFor();
    assert.deepEqual((await get()).categories, ["Chess"]);
    assert.deepEqual((await get()).expires, {});
  });

  await t.test("undo never revives a hide that expired in the meantime", async () => {
    await set({ categories: ["Chess"], expires: { "categories:chess": Date.now() + 1500 } });
    await open();
    await popup.locator("#saved time").waitFor();
    await click("Hide Just Chatting");
    await hide("#game");
    await wait("#other");
    await popup.locator("#saved time").waitFor({ state: "hidden" });
    await click("Undo");
    await wait("#game");
    await wait("#other");
    assert.deepEqual((await get()).categories, []);
    assert.deepEqual(errors, []);
  });
});
