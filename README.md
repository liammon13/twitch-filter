# <img src="extension/icons/48.png" width="36" alt=""> Twitch Filter

Hide games, categories and streamers from the Twitch sidebar and Browse pages. Keep your favorite channels visible, even when they play a game you’ve hidden. Everything is controlled from one toolbar popup.

**[Download Twitch Filter for desktop (.zip)](https://github.com/liammon13/twitch-filter/releases/latest/download/Twitch-Filter.zip)** · [Release notes](https://github.com/liammon13/twitch-filter/releases/latest) · [Other browsers](#other-desktop-browsers) · [Privacy](release/PRIVACY.md)

![Category search and favorite streamers in Twitch Filter](release/twitch-filter.png)

*The examples use illustrated thumbnails. The extension loads the actual covers and profile pictures from Twitch when available.*

## Install in Brave

1. Download **Twitch-Filter.zip** above and extract it to a folder you’ll keep.
2. Open `brave://extensions` in Brave and switch on **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`. If you downloaded the full source code, select the **extension** folder inside it.
4. Pin **Twitch Filter** from the puzzle-piece menu. Refresh any Twitch tabs you already had open.

**Updating an existing install** — GitHub downloads require manual updates. Replace the files in the same folder, click **Reload** on the extensions page and refresh Twitch. Keeping the same folder preserves your existing filters, favorites and deadlines.

## Use the popup

Open [Twitch Browse](https://www.twitch.tv/directory) and click the purple chat bubble with the white block symbol. Choose **Categories** or **Streamers**.

- **Categories** searches a built-in list and the names on your current Twitch page. Type `League` to see League of Legends, League of Legends: Wild Rift and Rocket League. Click a result or use ↑ and ↓ to choose one. **Enter** or **Hide** saves the highlighted game's full name.
- To use a category outside the list, enter its exact name. Press **Esc** to clear any highlighted suggestion, then press **Enter**. Only the name you save will be hidden. The list is a set of common titles, so newer games, renamed categories and translations may be missing.
- **Streamers** accepts a Twitch username, `@username` or a channel link. Capitalization and extra spaces don't matter.
- Look for the game cover or the streamer's round profile picture next to each name. If Twitch has no image or you're offline, you'll see initials.
- With the search field empty, **On this page** shows suggestions from your active Twitch tab. Click **Hide** beside an item.
- To hide something temporarily, set **Hide duration** to **24 hours** or **7 days** before you click **Hide** or pick a suggestion. The menu resets to **Until I show it** after an edit or tab change. The remaining time appears under the name. Hover over the time for the exact deadline.
- Under **Streamers**, click the star beside a name or enter a username and click **Favorite**. A favorite stays visible in hidden games. Starring a hidden streamer replaces their individual hide. **Unstar** returns them to normal category filtering. Favorites here are separate from Twitch follows.
- **Undo** reverses the last hide, show, favorite or unstar while the popup is open. It preserves any original deadline. You can still use **Show** or **Unstar** after closing the popup.
- **Both** filters the sidebar, Browse and homepage recommendations. It's the default. Choose **Sidebar** or **Browse** to limit all filters to one area. The popup shows **Sidebar only** or **Browse only** when you do this. Your selection persists across browser restarts.
- **Browse** and **Both** also filter recommendations that name a game only in the row heading. A hidden game’s row disappears unless a favorite is playing. In that case you’ll still see your favorite.
- At the top of the homepage, the featured carousel skips hidden games and channels. With a game filter active, the small previews on either side stay hidden until Twitch shows which game the channel is playing. Favorites still appear. If every available slide is blocked, the carousel hides.
- **Show** removes a filter. The switch at the top pauses filtering without losing your lists. If a listing still matches another filter it stays hidden.

A category filter follows the game. A streamer filter applies across games. Timers keep running while the popup is closed, including when you pause filtering. Expired filters stop applying on open Twitch tabs and are rechecked when sleeping tabs wake up.

## Other desktop browsers

| Browser | How to load the same files |
| --- | --- |
| [Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world) or [Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading) | Use the Brave steps at `chrome://extensions` or `edge://extensions`. Other Chromium browsers that support unpacked extensions can use the same folder. |
| [Firefox](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/) | In `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select `manifest.json` or the ZIP. This unsigned install lasts until Firefox restarts. A permanent release requires Mozilla signing. |
| [Safari on macOS](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension) | On versions with **Settings → Developer → Add Temporary Extension**, select the folder or ZIP. Allow access to Twitch. Apple limits temporary installs to 24 hours or until Safari quits. Safari hasn't been tested here. |

## Privacy and coverage

The extension reads listings on `www.twitch.tv` and `twitch.tv`. Filtering and search run locally. For visible rows, the popup can request Twitch cover art, public channel pages and avatars without cookies. Twitch can see the names or identifiers in those requests. The extension sends no data to the developer, has no analytics and makes no changes to your Twitch account.

This hides listings locally. You can still open a channel directly. Live chat, individual channel players and native mobile apps are outside its scope. Twitch must expose the username or game for matching to work. A collapsed sidebar can omit game details. The extension checks small previews against other listings on the page and checks again when a slide moves to the center. You may see fewer previews while game names are unavailable.

Favorites keep matching streams visible among the listings Twitch loads. They don't fetch extra streams or unhide a category tile. Coverage on the Twitch Search results page is unverified.

See the [release notes and test coverage](release/README.md) and [privacy notice](release/PRIVACY.md). To [report a problem](https://github.com/liammon13/twitch-filter/issues/new), include your browser, extension version and the type of Twitch page. Please remove private information from screenshots.

Twitch Filter is an independent project. Twitch Interactive, Inc. does not sponsor or endorse it.

## Development

The files in `extension/` run directly. No build is needed. To run the complete test suite with Node.js 22.4+ and Playwright, use the project root and run

```sh
npm ci
npx playwright install --no-shell chromium firefox webkit
npm run test:all
```

Tests use disposable profiles with local Twitch fixtures. `npm test` runs the Chromium suite. To test an installed Windows Chromium browser, set `BROWSER_PATH` to its executable in the test shell. Use `npm run test:firefox` for the Firefox add-on and `npm run test:webkit` for the engine test with simulated extension APIs. To rebuild the PNG icons from the vector mark, run `node tools/icons.mjs`.
