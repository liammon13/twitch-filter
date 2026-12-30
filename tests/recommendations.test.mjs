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

test("recommended channels inherit the game from their own row's heading", async t => {
  const { context, twitch, popup, open } = await launch();
  t.after(() => context.close());
  context.setDefaultTimeout(5000);
  const home = "https://www.twitch.tv/";
  const card = login => `
    <div class="tw-transition"><div class="shelf-card__impression-wrapper">
      <div data-test-selector="shelf-card-selector"><div><article id="${login}">
        <a data-a-target="preview-card-channel-link" href="/${login}">${login}</a>
        <span>Svenska</span><span>English</span>
      </article></div></div>
    </div></div>`;
  const shelf = (id, title, ...logins) => `
    <div><div class="find-me" id="${id}">
      <div><div><h2 id="title-${id}">${title}</h2></div></div>
      <div aria-labelledby="title-${id}"><div class="tw-transition-group">
        <div class="tw-tower">${logins.map(card).join("")}</div>
      </div></div>
    </div></div>`;
  const league = '<a href="/directory/category/league-of-legends">League of Legends</a>';
  const genre = '<a href="/directory/collection/rpg-adventure-games">Rollspel</a>';
  await twitch.route(home, route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><meta charset="utf-8"><main>
      <section id="front-page-main-content">
        ${shelf("row", `Rekommenderade ${league}-kanaler`, "sunbear", "puffin")}
        ${shelf("other", genre, "owl")}
      </section>
    </main>`
  }));
  await twitch.goto(home);
  await open();
  const suggestions = popup.locator("#suggested .name");
  await suggestions.first().waitFor();
  assert.deepEqual(await suggestions.allTextContents(), ["League of Legends"]);
  await twitch.bringToFront();
  const set = patch => popup.evaluate(value => chrome.storage.local.set(value), patch);
  const show = selector => twitch.locator(selector).waitFor({ state: "visible" });
  const hide = selector => twitch.locator(selector).waitFor({ state: "hidden" });
  await show("#puffin");
  await set({ categories: ["League of Legends", "Rollspel"] });
  await hide("#row");
  await show("#owl");
  await set({ scope: "sidebar" });
  await show("#puffin");
  await set({ scope: "browse" });
  await hide("#row");
  await set({ enabled: false });
  await show("#puffin");
  await set({ enabled: true, favorites: ["SunBear"] });
  await hide("#puffin");
  await show("#sunbear");
  await show("#owl");
  // A fresh viewer count, then the last favorite leaving and coming back.
  await twitch.locator("#puffin span").first().evaluate(el => { el.textContent = "8 tittare"; });
  const favoriteLink = twitch.locator("#sunbear a");
  await favoriteLink.evaluate(link => { link.href = "/another"; });
  await hide("#row");
  await favoriteLink.evaluate(link => { link.href = "/sunbear"; });
  await show("#sunbear");
  await hide("#puffin");

  // Twitch reuses a row and may render its heading separately from the cards.
  const heading = twitch.locator("#row h2");
  await heading.locator("a").evaluate(link => {
    link.href = "/directory/category/league-of-legends-wild-rift";
    link.textContent = "League of Legends: Wild Rift";
  });
  await show("#puffin");
  await heading.evaluate(node => node.replaceChildren());
  await heading.evaluate((node, link) => { node.innerHTML = `Recommended ${link} channels`; }, league);
  await hide("#puffin");
  await show("#sunbear");
  await set({ favorites: [] });
  await hide("#row");
  await heading.evaluate(node => { node.textContent = "Livekanaler"; });
  await show("#puffin");
  await show("#owl");

  // A standalone section may have no aria-labelledby wrapper.
  await twitch.locator("main").evaluate((root, html) => root.insertAdjacentHTML("beforeend", html),
    `<section id="standalone"><h2>Recommended ${league} channels</h2>
      <div class="tw-tower">${card("otter")}</div></section>`);
  await hide("#standalone");
  await show("#owl");
  await set({ categories: [] });
  await show("#otter");
  await heading.evaluate(node => {
    node.innerHTML = 'Rekommenderade <a href="/directory/category/just-chatting">Bara chatta</a>-kanaler';
  });
  await set({ categories: ["Just Chatting"] });
  await hide("#row");
  await show("#otter");
  await show("#owl");
});
