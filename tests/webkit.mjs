// WebKit engine smoke test. Playwright cannot install a Safari Web Extension.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { webkit } from "playwright";

test("WebKit with simulated extension APIs hides and restores the selected game", async t => {
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const context = await browser.newContext();
  context.setDefaultTimeout(5000);
  const errors = [];
  context.on("page", page => page.on("pageerror", e => errors.push(e.message)));
  const fixture = await readFile("tests/twitch.html", "utf8");
  const row = await readFile("tests/recommended-row.html", "utf8");
  const covers = new Map();
  await context.route(/^https?:\/\//, route => {
    const url = new URL(route.request().url());
    if (url.origin === "https://static-cdn.jtvnw.net" && url.pathname.startsWith("/ttv-boxart/")) {
      covers.set(decodeURIComponent(url.pathname), route.request().headers());
      return route.fulfill({
        path: "extension/icons/32.png",
        contentType: "image/png",
        headers: { "Access-Control-Allow-Origin": "*" }
      });
    }
    if (url.origin !== "https://sieve.test") return route.abort();
    if (url.pathname === "/directory") {
      return route.fulfill({
        contentType: "text/html",
        body: fixture.replaceAll("Just Chatting", "League of Legends") + row
      });
    }
    return route.fulfill({ path: "extension" + url.pathname });
  });

  // Use two pages on the same local origin to simulate storage change events.
  // Deliberately omit page suggestions to exercise the offline game catalog.
  await context.addInitScript(() => {
    globalThis.browser = {
      runtime: { onMessage: { addListener() {} } },
      tabs: {
        query: async () => [{ id: 1 }],
        sendMessage: async () => ({ categories: [], streamers: [] })
      },
      storage: {
        local: {
          get: async defaults => ({ ...defaults, ...JSON.parse(localStorage.settings ?? "{}") }),
          async set(patch) {
            localStorage.settings = JSON.stringify({ ...await this.get({}), ...patch });
          }
        },
        onChanged: {
          addListener(listener) {
            addEventListener("storage", event => {
              const changes = {};
              for (const [field, newValue] of Object.entries(JSON.parse(event.newValue))) {
                changes[field] = { newValue };
              }
              listener(changes, "local");
            });
          }
        }
      }
    };
  });

  const twitch = await context.newPage();
  await twitch.goto("https://sieve.test/directory");
  await twitch.addStyleTag({ path: "extension/content.css" });
  await twitch.addScriptTag({ path: "extension/shared.js" });
  await twitch.addScriptTag({ path: "extension/content.js" });
  const listings = ["#game", "#side", "#stream", "#league-row", "#league-row a[href='/sunbear']"]
    .map(selector => twitch.locator(selector));
  for (const listing of listings) await listing.waitFor({ state: "visible" });
  const popup = await context.newPage();
  await popup.goto("https://sieve.test/popup.html");
  const entry = popup.locator("#entry");
  await popup.selectOption("#duration", "24");
  await entry.fill("League");
  const options = popup.locator("#choices [role=option] .name");
  assert.equal(await options.first().textContent(), "League of Legends");
  assert.ok((await options.allTextContents()).includes("Rocket League"));
  await popup.waitForFunction(() => {
    const cover = document.querySelector("#choices [role=option] .thumbnail img");
    return cover?.src.startsWith("blob:") && cover.naturalWidth > 0;
  });
  const request = covers.get("/ttv-boxart/League of Legends-52x72.jpg");
  assert.ok(request, "Expected the selected game's cover request");
  assert.equal(request.referer, undefined);
  assert.equal(request.cookie, undefined);
  await entry.press("Enter");
  for (const listing of listings) await listing.waitFor({ state: "hidden" });
  assert.ok(await twitch.locator("#other").isVisible());
  const timer = popup.locator("#saved time");
  assert.equal(await timer.textContent(), "24h left");
  const deadline = await timer.getAttribute("datetime");

  await popup.click("#streamers");
  await entry.fill("sunbear");
  await popup.click("#add-favorite");
  await popup.locator("#favorites").getByText("sunbear", { exact: true }).waitFor();
  for (const stream of listings.slice(1)) await stream.waitFor({ state: "visible" });
  assert.ok(await twitch.locator("#league-row a[href='/puffin']").isHidden());
  assert.equal(await twitch.locator("#game").isVisible(), false);
  await popup.click("#undo");
  await popup.locator("#favorites").waitFor({ state: "hidden" });
  for (const listing of listings) await listing.waitFor({ state: "hidden" });
  await popup.click("#categories");
  assert.equal(await timer.getAttribute("datetime"), deadline);
  await popup.getByRole("button", { name: "Show League of Legends", exact: true }).click();
  for (const listing of listings) await listing.waitFor({ state: "visible" });
  assert.deepEqual(errors, []);
});
