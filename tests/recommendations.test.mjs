import assert from "node:assert/strict";
import { test } from "node:test";
import { launch } from "./browser.mjs";

test("recommended categories use game titles, not genres or streamer names", async t => {
  const { context, twitch, popup, open } = await launch();
  t.after(() => context.close());
  context.setDefaultTimeout(5000);
  const category = (slug, title) => `
    <div class="side-nav-card" id="${slug}">
      <a class="side-nav-card__link" href="/directory/category/${slug}">
        <div data-a-target="side-nav-card-metadata">
          <p data-a-target="side-nav-title" title="${title}">${title.slice(0, 12)}…</p>
          <div class="side-nav-card__metadata"><p title="Rollspel">Rollspel</p></div>
        </div>
      </a>
    </div>`;
  const home = "https://www.twitch.tv/";
  await twitch.route(home, route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><meta charset="utf-8"><aside>
      <h2>Rekommenderade kategorier</h2>
      ${category("league-of-legends", "League of Legends")}
      ${category("league-of-legends-wild-rift", "League of Legends: Wild Rift")}
      ${category("chess", "Chess")}
    </aside>
    <main>
      <h2>Livekanaler vi tror du kommer att gilla</h2>
      <div class="tw-tower"><div id="rec"><article>
        <a data-a-target="preview-card-channel-link" href="/sunbear">SunBear</a>
        <a data-test-selector="GameLink" href="/directory/category/league-of-legends">League of Legends</a>
      </article></div></div>
    </main>`
  }));
  await twitch.goto(home);
  await open();
  const suggestions = popup.locator("#suggested .name");
  await suggestions.first().waitFor();
  assert.deepEqual((await suggestions.allTextContents()).sort(), [
    "Chess", "League of Legends", "League of Legends: Wild Rift"
  ]);
  await popup.click("#streamers");
  assert.deepEqual(await suggestions.allTextContents(), ["sunbear"]);
  await popup.click("#categories");
  const game = twitch.locator("#league-of-legends");
  const stream = twitch.locator("#rec");
  const choose = name => popup.getByText(name, { exact: true }).click();
  await choose("Sidebar");
  await popup.getByRole("button", { name: "Hide League of Legends", exact: true }).click();
  await game.waitFor({ state: "hidden" });
  assert.ok(await stream.isVisible());
  assert.equal(await popup.locator("#status").textContent(), "Sidebar only");
  await choose("Browse");
  await stream.waitFor({ state: "hidden" });
  assert.ok(await game.isVisible());
  await choose("Both");
  await game.waitFor({ state: "hidden" });
  assert.ok(await stream.isHidden());
  assert.ok(await twitch.locator("#league-of-legends-wild-rift").isVisible());
  assert.ok(await twitch.locator("#chess").isVisible());
  // Twitch can collapse the sidebar to links and later reuse those rows.
  await twitch.locator("aside").evaluate(el => {
    el.innerHTML = '<a class="side-nav-card" href="/directory/game/League%20of%20Legends">Cover</a>';
  });
  const collapsed = twitch.locator("aside a");
  await collapsed.waitFor({ state: "hidden" });
  await collapsed.evaluate(link => { link.href = "/directory/category/chess"; });
  await collapsed.waitFor({ state: "visible" });
  await collapsed.evaluate(link => { link.href = "/directory/category/league-of-legends"; });
  await collapsed.waitFor({ state: "hidden" });
  await popup.getByRole("button", { name: "Show League of Legends", exact: true }).click();
  await collapsed.waitFor({ state: "visible" });
  await stream.waitFor({ state: "visible" });
});
