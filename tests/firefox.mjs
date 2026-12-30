import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { firefox } from "playwright";

const extension = fileURLToPath(new URL("../extension", import.meta.url));
const manifest = JSON.parse(await readFile(join(extension, "manifest.json"), "utf8"));

// Firefox exposes add-on installation and moz-extension pages through WebDriver
// BiDi. Use sequential commands and the random local port of this test profile.
async function connect(profile, t) {
  const file = join(profile, "WebDriverBiDiServer.json");
  const { ws_port } = JSON.parse(await readFile(file, "utf8"));
  const socket = new WebSocket(`ws://127.0.0.1:${ws_port}/session`);
  t.after(() => socket.close());
  await once(socket, "open", { signal: AbortSignal.timeout(5000) });
  let sequence = 0;
  async function send(method, params = {}) {
    const id = ++sequence;
    socket.send(JSON.stringify({ id, method, params }));
    const signal = AbortSignal.timeout(10000);
    for (;;) {
      const [event] = await once(socket, "message", { signal });
      const message = JSON.parse(event.data);
      if (message.id !== id) continue;
      if (message.error) throw new Error(`${method}: ${message.message}`);
      return message.result;
    }
  }
  await send("session.new", { capabilities: {} });
  return send;
}

test("Firefox suggests whole categories and hides and restores matching Twitch listings", async t => {
  const base = resolve(tmpdir());
  const profile = await mkdtemp(join(base, "stream-sieve-firefox-"));
  const id = manifest.browser_specific_settings.gecko.id;
  const uuid = randomUUID();
  let browser;
  t.after(async () => {
    try {
      await browser?.close();
    } finally {
      assert.equal(dirname(profile), base);
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    }
  });
  browser = await firefox.launchPersistentContext(profile, {
    headless: true,
    args: ["--remote-debugging-port=0"],
    // Let WebDriver exercise the extension page in this disposable process only.
    env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1" },
    firefoxUserPrefs: {
      "extensions.webextensions.uuids": JSON.stringify({ [id]: uuid }),
      // Privileged add-on requests can bypass the tab's Playwright routes.
      // Give this temporary profile no upstream HTTP or HTTPS connection.
      "network.proxy.type": 1,
      "network.proxy.http": "127.0.0.1", "network.proxy.http_port": 1,
      "network.proxy.ssl": "127.0.0.1", "network.proxy.ssl_port": 1,
      "network.proxy.failover_direct": false
    }
  });
  browser.setDefaultTimeout(5000);
  const send = await connect(profile, t);
  const installed = await send("webExtension.install", { extensionData: { type: "path", path: extension } });
  assert.equal(installed.extension, id);
  const { contexts: [{ context }] } = await send("browsingContext.getTree");

  const twitch = await browser.newPage();
  const fixture = await readFile(new URL("twitch.html", import.meta.url), "utf8");
  const row = await readFile(new URL("recommended-row.html", import.meta.url), "utf8");
  await twitch.route("https://www.twitch.tv/**", route => route.fulfill({
    contentType: "text/html",
    body: fixture.replaceAll("Just Chatting", "League of Legends").replaceAll("just-chatting", "league-of-legends") + row
  }));
  await twitch.goto("https://www.twitch.tv/directory");
  // Serve thumbnail requests locally and reject all profile lookups.
  await browser.route(/^https?:\/\//, route => {
    if (!route.request().url().startsWith("https://static-cdn.jtvnw.net/")) return route.abort();
    return route.fulfill({
      path: join(extension, "icons", "48.png"), contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" }
    });
  });
  const listings = async (state, categoryState = state) => {
    await twitch.locator("#game").waitFor({ state: categoryState });
    for (const selector of ["#side", "#stream", "#league-row", "#league-row a[href='/sunbear']"]) {
      await twitch.locator(selector).waitFor({ state });
    }
    await twitch.locator("#league-row a[href='/puffin']").waitFor({ state: categoryState });
    assert.ok(await twitch.locator("#other").isVisible());
  };
  await listings("visible");

  const url = `moz-extension://${uuid}/${manifest.action.default_popup}`;
  // Firefox accepts activate on a normal tab, before it becomes an add-on page.
  await send("browsingContext.activate", { context });
  await send("browsingContext.navigate", { context, url, wait: "complete" });
  async function evaluate(expression) {
    const r = await send("script.evaluate", { target: { context }, expression, awaitPromise: true });
    assert.equal(r.type, "success", r.exceptionDetails?.text);
    return r.result.value;
  }
  async function waitFor(expression) {
    const end = Date.now() + 5000;
    while (!await evaluate(expression)) {
      if (Date.now() > end) assert.fail("Timed out waiting for " + expression);
      await sleep(50);
    }
  }
  const type = text => send("input.performActions", {
    context,
    actions: [{
      type: "key", id: "keyboard",
      actions: [...text].flatMap(value => [{ type: "keyDown", value }, { type: "keyUp", value }])
    }]
  });
  const click = selector => evaluate(`document.querySelector("${selector}").click()`);
  const expiry = () => evaluate(`browser.storage.local.get("expires")
    .then(({ expires }) => expires?.["categories:league of legends"])`);
  await waitFor('!document.body.inert && document.querySelector("#entry").role === "combobox"');
  assert.equal(await evaluate('document.querySelector("#duration").value'), "0");
  await evaluate('document.querySelector("#entry").focus()');
  await type("League");
  await waitFor('document.querySelector("#entry").getAttribute("aria-expanded") === "true"');
  const names = await evaluate(`Array.from(document.querySelectorAll('#choices [role=option] .name'), e => e.textContent)`);
  const choices = names.map(item => item.value);
  assert.equal(choices[0], "League of Legends");
  assert.ok(choices.includes("Rocket League"));
  await type("\uE007"); // WebDriver Enter
  await listings("hidden");
  assert.equal(await expiry(), undefined, "Permanent filters should have no deadline");
  await send("browsingContext.reload", { context, wait: "complete" });
  await waitFor('document.querySelector("#saved .name")?.textContent === "League of Legends"');

  await click("#streamers");
  await evaluate('document.querySelector("#entry").focus()');
  await type("sunbear");
  await click("#add-favorite");
  await listings("visible", "hidden");
  await waitFor('document.querySelector("#favorites").innerText.toLowerCase().includes("sunbear")');
  await click("#undo");
  await listings("hidden");
  await waitFor('document.querySelector("#favorites").hidden');

  await click("#categories");
  await click("#saved button");
  await listings("visible");
  await waitFor('document.querySelector("#saved").hidden');

  for (const hours of [24, 168]) {
    await evaluate(`{
      const duration = document.querySelector("#duration");
      duration.value = "${hours}";
      duration.dispatchEvent(new Event("change", { bubbles: true }));
      document.querySelector("#entry").focus();
    }`);
    const start = Date.now();
    await type("League\uE007");
    await listings("hidden");
    const deadline = await expiry();
    assert.ok(Number.isInteger(deadline), "Expected an expiration timestamp in milliseconds");
    const added = deadline - hours * 3600000;
    assert.ok(added >= start - 100 && added <= Date.now() + 100, `Expected a ${hours}-hour filter`);
    await click("#saved button");
    await listings("visible");
    assert.equal(await expiry(), undefined, "Show should clear the deadline");
    await click("#undo");
    await listings("hidden");
    assert.equal(await expiry(), deadline, "Undo should preserve the original deadline");
    await click("#saved button");
    await listings("visible");
  }
});
