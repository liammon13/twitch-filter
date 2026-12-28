# Twitch Filter 1.3.2

**[Download the extension ZIP](https://github.com/liammon13/twitch-filter/releases/latest/download/Twitch-Filter.zip)** · [Installation](../README.md#install-in-brave) · [Privacy](PRIVACY.md)

## What's new

The featured carousel at the top of the Twitch homepage now skips blocked games and streamers. Favorites still appear. If all the available slides are blocked, the carousel hides instead of cycling indefinitely.

Choose **Browse** or **Both** to include featured streams. **Sidebar only** leaves the carousel alone. Smaller previews may show up before Twitch reveals the game. The extension checks again when a slide moves to the center. No additional permissions are needed.

![Category search](../docs/autocomplete.png) ![Hidden category](../docs/popup.png) ![Favorites](../docs/favorites.png)

*These examples use original sample art. Twitch supplies the pictures in the live popup.*

## Installation and permissions

Extract the ZIP and use **Load unpacked** in Brave, Chrome or Edge. Firefox can load the unsigned release temporarily. If you're upgrading, replace the files in the same folder and reload the extension. Refresh open Twitch tabs. Your saved filters, favorites and deadlines carry over.

- **Storage** keeps preferences, lists, deadlines and a short-lived cache of public avatar links in your browser profile.
- **Twitch website access** lets the extension read and filter Twitch listings. The popup can read public channel metadata from www.twitch.tv to find missing profile pictures. Requests for artwork omit cookies. No separate browsing history permission is needed.

## Test coverage

| Environment | Checks |
| --- | --- |
| Brave on Windows | Live homepage checks verified skipping a blocked game, keeping a favorite and restoring the carousel when paused. Local tests also cover restarts, reused slides, filter expiry and a carousel with no eligible streams. |
| Chrome and Edge on Windows | The unpacked extension passed local tests for browser restarts, sidebar category titles, autocomplete, scope, pause, changing cards, favorite exceptions, expiry, Undo, image selection and fallbacks. |
| Firefox on Windows | A temporary add-on passed local tests for keyboard autocomplete, persistence, sidebar and directory filtering, favorites and Undo with both timer durations. |
| WebKit on Windows | Popup, thumbnail and filtering tests passed with simulated extension APIs. Safari installation and permissions remain unverified. |

Twitch can change its page structure and public image URLs. If a listing slips through, [open an issue](https://github.com/liammon13/twitch-filter/issues/new) with the browser version and page type. Omit private account details.
