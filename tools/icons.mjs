import { chromium } from "playwright";
import { readFile, mkdir } from "node:fs/promises";

const svg = await readFile(new URL("mark.svg", import.meta.url), "utf8");
await mkdir("extension/icons", { recursive: true });
const browser = await chromium.launch({ channel: "chromium", executablePath: process.env.BROWSER_PATH });
try {
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 64, 128]) {
    await page.setViewportSize({ width: size, height: size });
    // The Chrome Web Store uses a 96px mark centered inside its 128px icon.
    let artwork = svg;
    if (size === 128) artwork = svg.replace('viewBox="0 0 128 128"', 'viewBox="2 2 124 124"');
    // At 16px, thicken the white slash and ring so they survive antialiasing.
    if (size === 16) artwork = svg.replace('stroke-width="10"', 'stroke-width="13"');
    const width = size === 128 ? 96 : size;
    await page.setContent(`<style>body{margin:0;display:grid;place-items:center;height:100vh}
      svg{width:${width}px;height:${width}px}</style>${artwork}`);
    await page.screenshot({ path: `extension/icons/${size}.png`, omitBackground: true });
  }
} finally {
  await browser.close();
}
