import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { launch } from "./browser.mjs";

test("the popup uses page covers and profile pictures, including after starring a streamer", async t => {
  const { context, twitch, popup, open } = await launch();
  t.after(() => context.close());
  context.setDefaultTimeout(5000);
  const cdn = "https://static-cdn.jtvnw.net";
  const cover = cdn + "/ttv-boxart/912345-144x192.jpg";
  const avatar = cdn + "/jtv_user_pictures/1a2b3c4d-1234-4321-9999-fea3210a4567-profile_image-70x70.png";
  const other = cdn + "/jtv_user_pictures/98765432-2234-4231-9889-aba3210a4321-profile_image-50x50.png";
  // Distinct local PNGs make it possible to spot a swapped avatar or cover.
  const assets = new Map([[cover, 48], [avatar, 32], [other, 16]]);
  for (const page of [twitch, popup]) {
    await page.route("https://**/*", route => {
      const size = assets.get(route.request().url());
      if (!size) return route.abort();
      return route.fulfill({
        path: resolve(`extension/icons/${size}.png`),
        contentType: "image/png",
        headers: { "Access-Control-Allow-Origin": "*" }
      });
    });
  }
  await twitch.route("https://www.twitch.tv/directory", route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html>
      <div class="game-card">
        <img src="https://static-cdn.jtvnw.net.invalid/ttv-boxart/1-144x192.jpg">
        <a data-a-target="tw-box-art-card-link" href="/directory/category/sky-harbor">
          <img class="tw-image" src="${cover}">
        </a>
        <h2 title="Sky Harbor">Sky Harbor</h2>
      </div>
      <div class="side-nav-card">
        <a href="/SunBear" class="side-nav-card__link">
          <div class="side-nav-card__avatar"><img class="tw-image-avatar" src="${avatar}"></div>
        </a>
      </div>
      <article>
        <a data-a-target="preview-card-image-link" href="/Puffin">
          <img src="${cdn}/previews-ttv/live_user_puffin-640x360.jpg">
        </a>
        <a class="preview-card-avatar" data-test-selector="preview-card-avatar" href="/Puffin">
          <img class="tw-image-avatar" src="${other}">
        </a>
      </article>`
  }));
  await twitch.goto("https://www.twitch.tv/directory");
  await open();
  const images = await popup.evaluate(async () => {
    const [page] = await chrome.tabs.query({ currentWindow: true, active: false });
    const response = await chrome.tabs.sendMessage(page.id, { type: "stream-sieve-listings" });
    return response.images;
  });
  assert.deepEqual(images.categories, { "sky harbor": cover });
  assert.deepEqual(images.streamers, { sunbear: avatar, puffin: other });

  async function checkPicture(section, name, url) {
    const row = popup.locator(`#${section} li`).filter({ hasText: name });
    const image = row.locator(".thumbnail img");
    await image.waitFor({ state: "visible" });
    const width = await image.evaluate(async el => {
      await el.decode();
      return el.naturalWidth;
    });
    assert.ok(width > 0);
    assert.equal(width, assets.get(url));
  }
  await checkPicture("suggested", "Sky Harbor", cover);
  await popup.click("#streamers");
  await checkPicture("suggested", "SunBear", avatar);
  await checkPicture("suggested", "Puffin", other);
  await popup.getByRole("button", { name: "Always show SunBear", exact: true }).click();
  await checkPicture("favorites", "SunBear", avatar);
});

test("saved profiles use anonymous lookups, cache and safe fallbacks", async t => {
  const { context, popup, open } = await launch();
  t.after(() => context.close());
  context.setDefaultTimeout(5000);
  const urls = [];
  const cdn = "https://static-cdn.jtvnw.net/jtv_user_pictures/tide-profile_image-70x70.png";
  await popup.route("https://**/*", route => {
    const url = route.request().url();
    urls.push(url);
    if (url === cdn) return route.fulfill({
      path: resolve("extension/icons/32.png"), contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" }
    });
    const src = url.endsWith("/tide") ? cdn + "?ignored=value#extra" : "https://unrelated.invalid/test.png";
    return route.fulfill({
      contentType: "text/html",
      body: `<head><meta content="${src}" property="og:image"></head>`
    });
  });
  await open();
  await popup.click("#streamers");
  await popup.fill("#entry", "Ti");
  await popup.waitForTimeout(200);
  assert.deepEqual(urls, []);
  await popup.fill("#entry", "@Tide");
  await popup.click("#add-favorite");
  await popup.locator("#favorites .thumbnail img").waitFor();
  assert.deepEqual(urls, ["https://www.twitch.tv/tide", cdn]);
  await open();
  await popup.locator("#favorites .thumbnail img").waitFor();
  assert.equal(urls.filter(url => url.endsWith("/tide")).length, 1);
  await popup.getByRole("button", { name: "Unstar Tide", exact: true }).click();
  await popup.waitForFunction(async () => !(await chrome.storage.local.get("avatarCache")).avatarCache.tide);
  await popup.fill("#entry", "Cloud");
  await popup.press("#entry", "Enter");
  await popup.waitForResponse("https://www.twitch.tv/cloud");
  await popup.waitForTimeout(200);
  assert.equal(await popup.locator("#saved .thumbnail").textContent(), "C");
  assert.equal(urls.at(-1), "https://www.twitch.tv/cloud");
  assert.equal(await popup.locator("#saved .thumbnail img").count(), 0);
});
