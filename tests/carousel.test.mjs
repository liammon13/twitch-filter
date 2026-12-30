import assert from "node:assert/strict";
import { test } from "node:test";
import { launch } from "./browser.mjs";

const home = "https://www.twitch.tv/";
const league = "League of Legends";

// Only the center slide includes live metadata. Its neighbors expose the
// channel through a preview URL, without a category link or visible name.
function slide(login, game, index, active) {
  const offset = index === active ? 0 : 1;
  const item = index === active ? `data-a-target="featured-item-index-${index}"` : "";
  const content = index === active ? `
    <div data-test-selector="featured-item-video">
      <a href="https://help.twitch.tv/s/article/how-to-customize-content">Hjälp</a>
      <div class="carousel-metadata">
        <a href="/${login}"><strong data-a-target="carousel-display-name" title="${login}">${login}</strong></a>
        <a aria-label="Kategori: ${game}" href="/directory/category/${game.toLowerCase().replaceAll(" ", "-")}">${game}</a>
      </div>
    </div>` : "";
  return `<div id="${login}" class="featured-content-carousel__item-container featured-content-carousel__item-container--offset-${offset}" ${item}>
    <div ${offset ? "" : 'data-a-target="featured-item"'}>
      <div class="featured-content-carousel-featured-item featured-content-carousel-featured-item--offset-${offset}">
        ${content}
        <img width="320" height="180" data-test-selector="featured-item-image"
          src="https://static-cdn.jtvnw.net/previews-ttv/live_user_${login}-320x180.jpg">
      </div>
    </div>
  </div>`;
}

test("the homepage featured carousel follows browse filters", async t => {
  const { context, twitch, popup, open } = await launch();
  t.after(() => context.close());
  context.setDefaultTimeout(5500);
  const errors = [];
  twitch.on("pageerror", e => errors.push(e.message));
  const carousel = twitch.locator("#carousel");
  const center = twitch.locator(".carousel-metadata");
  const next = '<button data-test-selector="featured-content-carousel-right-arrow" data-a-target="featured-item-right-button">Nästa video</button>';
  const set = patch => popup.evaluate(value => chrome.storage.local.set(value), patch);
  const show = selector => twitch.locator(selector).waitFor({ state: "visible" });
  const hide = selector => twitch.locator(selector).waitFor({ state: "hidden" });
  const clicks = () => twitch.evaluate(() => window.clicks);
  await twitch.route(home, route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><meta charset="utf-8">
      <div id="carousel" data-a-target="front-page-carousel" class="front-page-carousel">
        <div class="featured-content-carousel__wrapper"><div class="featured-content-carousel"></div></div>
      </div>
      <div class="side-nav-card"><a class="side-nav-card__link" href="/puffin">
        <div class="side-nav-card__metadata"><p title="${league}">${league}</p></div>
      </a></div>
      <main>Other recommendations</main>`
  }));
  await twitch.goto(home);
  await open();
  await twitch.bringToFront();

  async function populate(games, arrows = true) {
    const slides = games.map((_, active) => games.map((game, i) =>
      slide(["sunbear", "sea_fox", "puffin"][i], game, i, active)).join(""));
    await carousel.evaluate((root, { slides, button }) => {
      const list = root.querySelector(".featured-content-carousel");
      window.clicks = 0;
      let active = 0;
      list.innerHTML = slides[0] + button;
      list.onclick = event => {
        if (!event.target.matches("button")) return;
        window.clicks++;
        active = (active + 1) % slides.length;
        list.querySelector("[data-a-target^=featured-item-index]")?.removeAttribute("data-a-target");
        setTimeout(() => { list.innerHTML = slides[active] + button; }, 250);
      };
    }, { slides, button: arrows ? next : "" });
  }

  await t.test("small previews wait for a known game unless the channel is a favorite", async () => {
    await set({ categories: [league] });
    await hide(".side-nav-card");
    await populate(["Chess", "Chess", league]);
    const neighbor = "#sea_fox img";
    await show("#sunbear .carousel-metadata");
    await hide(neighbor);
    await hide("#puffin img");
    await set({ favorites: ["Sea_Fox"] });
    await show(neighbor);
    await set({ favorites: [] });
    await hide(neighbor);

    // Twitch supplies the game later, exclusively in a recommendation heading.
    await twitch.locator("main").evaluate(main => {
      main.innerHTML = `<div class="find-me">
        <h2>Rekommenderade <a href="/directory/category/chess">Chess</a>-kanaler</h2>
        <div class="tw-tower"><div><article>
          <a data-a-target="preview-card-channel-link" href="/sea_fox">Sea_Fox</a>
        </article></div></div></div>`;
    });
    await show(neighbor);
    const game = twitch.locator("main h2 a");
    await game.evaluate(link => {
      link.href = "/directory/category/league-of-legends";
      link.textContent = "League of Legends";
    });
    await hide(neighbor);
    await game.evaluate(link => {
      link.href = "/directory/category/chess";
      link.textContent = "Chess";
    });
    await show(neighbor);

    await twitch.locator(neighbor).evaluate(img => {
      img.srcset = img.src.replace("live_user_sea_fox-", "live_user_puffin-") + " 2x";
    });
    await hide(neighbor);
    await twitch.waitForTimeout(100);
    assert.ok(await twitch.locator(neighbor).isHidden());
    await twitch.locator(neighbor).evaluate(img => img.removeAttribute("srcset"));
    await show(neighbor);

    // A replacement channel must lose the previous image's clearance before paint.
    const concealed = await twitch.locator(neighbor).evaluate(async img => {
      img.src = img.src.replace("live_user_sea_fox-", "live_user_otter-");
      await new Promise(resolve => setTimeout(resolve, 0));
      return !img.getClientRects().length || getComputedStyle(img).visibility === "hidden";
    });
    assert.ok(concealed);
    await set({ scope: "sidebar" });
    await show(neighbor);
    await set({ scope: "browse" });
    await hide(neighbor);
    await set({ enabled: false });
    await show(neighbor);
    await set({ enabled: true, scope: "both", categories: [], streamers: ["puffin"] });
    await hide("#puffin img");
    await show(neighbor);
    assert.equal(await clicks(), 0);
    await set({ streamers: [] });
    await twitch.locator("main").evaluate(main => { main.textContent = "Other recommendations"; });
  });

  await t.test("skip a hidden game, keep allowed streams and filter image-only neighbors", async () => {
    await populate([league, "Chess", league]);
    await center.waitFor();
    await set({ categories: [league] });
    await show("#sea_fox .carousel-metadata");
    await hide("#puffin img"); // Its game is known from the sidebar.
    assert.equal(await clicks(), 1);
    await set({ streamers: ["SunBear"], categories: [] });
    await hide("#sunbear img");
    await show("#puffin img");
    await show("#sea_fox .carousel-metadata");
    await set({ enabled: false });
    await show("#sunbear img");
  });

  await t.test("no next button, favorites, sidebar-only scope and pause", async () => {
    await populate([league], false);
    await set({ enabled: true, streamers: [], categories: [league], favorites: ["SunBear"] });
    await show("#sunbear .carousel-metadata");
    await set({ favorites: [] });
    await hide("#carousel");
    await show("main");
    await set({ scope: "sidebar" });
    await show("#sunbear .carousel-metadata");
    await hide(".side-nav-card");
    await set({ scope: "browse" });
    await hide("#carousel");
    await show(".side-nav-card");
    await set({ enabled: false });
    await show("#sunbear .carousel-metadata");
    assert.equal(await clicks(), 0);
  });

  await t.test("stop advancing when every channel is filtered", async () => {
    await populate([league, league, league]);
    await set({ enabled: true, scope: "both", categories: [league] });
    await hide("#carousel");
    await twitch.waitForTimeout(3000);
    assert.ok(await clicks() <= 5, "Automatic navigation should stop after a bounded scan");
    assert.ok(await carousel.isHidden());
    await set({ categories: [] });
    await show("#carousel");
    await center.waitFor();
    await show("main");
    assert.deepEqual(errors, []);
  });

  await t.test("a reused slide follows category changes, streamer filters and deadlines", async () => {
    await populate(["Chess"], false);
    await set({ categories: [league] });
    await show("#sunbear .carousel-metadata");
    const category = center.locator('a[href^="/directory/"]');
    await category.evaluate(link => {
      link.href = "/directory/category/league-of-legends";
      link.textContent = "League of Legends";
    });
    await hide("#carousel");
    await category.evaluate(link => {
      link.href = "/directory/category/chess";
      link.textContent = "Chess";
    });
    await show("#carousel");
    await set({
      categories: [], streamers: ["SunBear"],
      expires: { "streamers:sunbear": Date.now() + 1500 }
    });
    await hide("#carousel");
    await show("#carousel");
    assert.equal(await clicks(), 0);
    assert.deepEqual(errors, []);
  });
});
