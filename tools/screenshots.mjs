import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import { launch } from "../tests/browser.mjs";

// Illustrative covers and avatars for the public screenshots only.
function sampleArt(name) {
  const art = {
    "League of Legends": ["#135175", '<circle cx="32" cy="33" r="20" stroke="#fecd68" stroke-width="3" fill="#163056"/><path fill="#fff3bc" d="M32 6 39 19 35 46H29L25 19Z"/><path fill="#f3ab43" d="M14 37 32 41 50 37 42 46 35 47 35 57 29 57 29 47 22 46Z"/>'],
    "League of Legends: Wild Rift": ["#057a99", '<path fill="#30ebf4" d="M-5 60 49 1 32 37 69 14 29 68Z"/><path fill="#fff3c0" d="M42 4 14 35 30 35 20 60 54 25 36 25Z"/>'],
    "Rocket League": ["#3b4ba3", '<path fill="#ff9636" d="M-5 40 22 34 15 50 68 18V69H-5Z"/><circle cx="36" cy="27" r="17" fill="#fbfaff"/><path fill="#192956" d="M27 25 35 18 44 24 41 34 30 34ZM21 25l2 9 4-5ZM46 35l6-10-6 2Z"/>'],
    sunbear: ["#ffd681", '<g fill="#894631"><circle cx="15" cy="20" r="10"/><circle cx="49" cy="20" r="10"/><ellipse cx="32" cy="34" rx="24" ry="22"/></g><ellipse cx="32" cy="42" rx="12" ry="9" fill="#ffdaa3"/><g fill="#251729"><circle cx="22" cy="32" r="3"/><circle cx="42" cy="32" r="3"/><ellipse cx="32" cy="39" rx="5" ry="4"/></g>'],
    sunbear2: ["#8684ef", '<circle cx="38" cy="22" r="12" fill="#ffbe74"/><path fill="#efe9ff" d="M-5 61 24 15 52 64Z"/><path fill="#362669" d="M-1 48 17 30 24 39 31 30 39 42 47 30 70 52V70H-1Z"/>'],
    puffin: ["#65cabe", '<path fill="#152245" d="M8 70V33a22 22 0 1 1 44 0V70Z"/><path fill="white" d="M17 68V36a15 15 0 1 1 30 0V68Z"/><circle cx="35" cy="31" r="4" fill="#10152e"/><path fill="#ff733b" d="M44 30q18 4 17 16l-20-4Z"/>']
  };
  const [bg, motif] = art[name] || ["#7040b1", '<path fill="white" d="M11 14H53V42H30L19 52V42H11Z"/><path stroke="#7040b1" stroke-width="5" d="M20 26H44M20 34H33"/>'];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}"/>${motif}</svg>`;
}

// Use the installed popup against local examples. The store preview contains
// no personal lists, browsing history, photos or third-party screenshots.
await mkdir("docs", { recursive: true });
await mkdir("release", { recursive: true });
const { context, twitch, popup, open } = await launch();
try {
  context.setDefaultTimeout(5000);
  const click = name => popup.getByRole("button", { name, exact: true }).click();
  const capture = async name => {
    await popup.mouse.move(0, 0);
    await popup.waitForFunction(() => {
      const { top, bottom } = document.querySelector("#results").getBoundingClientRect();
      return [...document.querySelectorAll(".thumbnail")].every(tile => {
        const box = tile.getBoundingClientRect();
        return box.top >= bottom || box.bottom <= top || tile.querySelector("img")?.naturalWidth;
      });
    });
    const body = popup.locator("body");
    await body.screenshot({ path: `docs/${name}.png`, caret: "hide" });
    await body.evaluate(el => { el.style.zoom = "1.15"; });
    const png = await body.screenshot({ caret: "hide" });
    await body.evaluate(el => { el.style.zoom = ""; });
    return "data:image/png;base64," + png.toString("base64");
  };
  await twitch.route("https://www.twitch.tv/**", route => route.fulfill({
    path: resolve("tests/twitch.html"), contentType: "text/html"
  }));
  await popup.route("https://www.twitch.tv/**", route => {
    const login = new URL(route.request().url()).pathname;
    return route.fulfill({
      contentType: "text/html",
      body: `<meta property="og:image" content="https://static-cdn.jtvnw.net/jtv_user_pictures${login}.png">`
    });
  });
  await popup.route("https://static-cdn.jtvnw.net/**", route => {
    const path = new URL(route.request().url()).pathname;
    const name = decodeURIComponent(path.split("/").pop()).replace(/(-52x72\.jpg|\.png)$/, "");
    return route.fulfill({
      contentType: "image/svg+xml", body: sampleArt(name), headers: { "Access-Control-Allow-Origin": "*" }
    });
  });
  await twitch.goto("https://www.twitch.tv/directory");
  await open();
  await popup.fill("#entry", "League");
  await popup.selectOption("#duration", "24");
  await popup.focus("#entry");
  const left = await capture("autocomplete");
  await popup.press("#entry", "Enter");
  await popup.getByRole("button", { name: "Show League of Legends" }).waitFor();
  await capture("popup");
  await popup.click("#streamers");
  await click("Always show sunbear");
  await popup.locator("#favorites li").waitFor();
  const right = await capture("favorites");

  await twitch.setViewportSize({ width: 1280, height: 800 });
  await twitch.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box} body{margin:0;background:#e8e1f7;color:#241934;font-family:"Segoe UI",sans-serif}
    h1{text-align:center;font-size:52px;line-height:1.15;letter-spacing:-2px;margin:37px 0 25px;font-weight:700}
    main {display:flex;justify-content:center;gap:94px}
    figure{margin:0}div{height:596px;display:grid;place-items:center}
    img{display:block;border-radius:16px;box-shadow:0 12px 25px -10px #41266150}
    figcaption{text-align:center;font-size:24px;line-height:1.2;font-weight:600;letter-spacing:-.4px;margin-top:16px}
  </style><h1>Choose what shows up on Twitch</h1>
    <main>
      <figure><div><img src="${left}"></div><figcaption>Hide a game for a day or a week</figcaption></figure>
      <figure><div><img src="${right}"></div><figcaption>Keep your favorites in view</figcaption></figure>
    </main>`);
  await twitch.screenshot({ path: "release/twitch-filter.png" });
} finally {
  await context.close();
}
