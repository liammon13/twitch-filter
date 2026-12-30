# Twitch Filter 1.3.3

**[Download the extension ZIP](https://github.com/liammon13/twitch-filter/releases/latest/download/Twitch-Filter.zip)** · [Installation](../README.md#install-in-brave) · [Privacy](PRIVACY.md)

## What's new

Twitch sometimes puts the game name only in a recommendation heading, such as “Recommended League of Legends channels”. Twitch Filter now reads that game link and hides the entire row when the game is blocked. If you starred a channel in the row, you’ll still see it. The game also appears in **On this page** suggestions.

Small previews beside the featured stream now stay hidden while the game is unknown if you have a game filter active. This can temporarily hide allowed games too. Favorites still appear. Choose **Browse** or **Both** for these homepage filters. **Sidebar only** leaves the homepage feed alone. No additional permissions are needed.

![Category search](../docs/autocomplete.png) ![Hidden category](../docs/popup.png) ![Favorites](../docs/favorites.png)

*These examples use original sample art. Twitch supplies the pictures in the live popup.*

## Installation and permissions

Extract the ZIP and use **Load unpacked** in Brave, Chrome or Edge. Firefox can load the unsigned release temporarily. If you're upgrading, replace the files in the same folder and reload the extension. Refresh open Twitch tabs. Your saved filters, favorites and deadlines carry over.

- **Storage** keeps preferences, lists, deadlines and a short-lived cache of public avatar links in your browser profile.
- **Twitch website access** lets the extension read and filter Twitch listings. The popup can read public channel metadata from www.twitch.tv to find missing profile pictures. Requests for artwork omit cookies. No separate browsing history permission is needed.

## Test coverage

| Environment | Checks |
| --- | --- |
| Brave on Windows | Live checks on Twitch’s Swedish homepage covered single-game recommendations, small previews, favorites and pausing. Local tests cover the League of Legends row, changing headings, browser restarts and reused previews. |
| Chrome and Edge on Windows | Local tests cover the unpacked extension, recommendations, sidebar category titles, autocomplete, scope, pause, changes to previews, favorites, expiry, Undo and restarts. |
| Firefox on Windows | A temporary add-on was tested with recommendation rows, autocomplete, persistence, sidebar and directory filtering, favorites and Undo with both timer durations. |
| WebKit on Windows | Tests cover recommendation rows, the popup, thumbnails and filtering with simulated extension APIs. Safari installation and permissions remain unverified. |

Twitch can change its page structure and public image URLs. If a listing slips through, [open an issue](https://github.com/liammon13/twitch-filter/issues/new) with the browser version and page type. Omit private account details.
