import { chromium } from "playwright";
import { resolve } from "node:path";

export async function launch({ offline = true, profileDirectory = "" } = {}) {
  const path = resolve("extension");
  const useDevTools = /(?:chrome|msedge)\.exe$/i.test(process.env.BROWSER_PATH);
  const context = await chromium.launchPersistentContext(profileDirectory, {
    channel: "chromium",
    executablePath: process.env.BROWSER_PATH || undefined,
    headless: true,
    viewport: { width: 1540, height: 900 },
    ignoreDefaultArgs: ["--disable-extensions"],
    args: useDevTools ? ["--enable-unsafe-extension-debugging"] :
      [`--disable-extensions-except=${path}`, `--load-extension=${path}`]
  });
  try {
    if (offline) await context.route("https://**/*", route => route.abort());
    const popup = context.pages()[0];
    let id;
    if (useDevTools) {
      // The branded browsers don't support --load-extension. Use the private
      // debugging pipe to install in the disposable test profile only.
      const session = await context.browser().newBrowserCDPSession();
      ({ id } = await session.send("Extensions.loadUnpacked", { path }));
      await session.detach();
    } else {
      await popup.goto("chrome://extensions/");
      const extension = popup.locator("extensions-item").filter({ hasText: "Twitch Filter" });
      await extension.waitFor({ state: "attached", timeout: 8000 });
      id = await extension.getAttribute("id");
    }
    const url = `chrome-extension://${id}/popup.html`;
    const twitch = await context.newPage();
    const open = async () => {
      await twitch.bringToFront();
      await popup.goto(url);
      await popup.locator("body:not([inert])").waitFor({ timeout: 4000 });
      await popup.bringToFront();
    };
    return { context, popup, twitch, open };
  } catch (error) {
    console.log(await context.pages()[0].locator("extensions-item").allInnerTexts());
    await context.close();
    throw error;
  }
}
