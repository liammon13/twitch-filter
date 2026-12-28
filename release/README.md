# Twitch Filter 1.3.1

**[Download the extension ZIP](https://github.com/liammon13/twitch-filter/releases/latest/download/Twitch-Filter.zip)** · [Installation](../README.md#install-in-brave) · [Privacy](PRIVACY.md)

## What's new

Recommended categories in the sidebar now match the game title even when Twitch shows a genre underneath. Game names no longer appear as suggested streamers. The filter can also recognize a collapsed category by its Twitch link.

The popup now says **Sidebar only** or **Browse only** when filtering is limited to one area. Select **Both** to hide listings in the sidebar, Browse and homepage recommendations. This update keeps your saved area and filters.

![Category search](../docs/autocomplete.png) ![Hidden category](../docs/popup.png) ![Favorites](../docs/favorites.png)

*These examples use original sample art. Twitch supplies the pictures in the live popup.*

## Installation and permissions

Extract the ZIP and use **Load unpacked** in Brave, Chrome or Edge. Firefox can load the unsigned release temporarily. If you're upgrading, replace the files in the same folder and reload the extension. Refresh open Twitch tabs. Your saved filters, favorites and deadlines carry over.

- **Storage** keeps preferences, lists, deadlines and a short-lived cache of public avatar links in your browser profile.
- **Twitch website access** lets the extension read and filter Twitch listings. The popup can read public channel metadata from www.twitch.tv to find missing profile pictures. Requests for artwork omit cookies. No separate browsing history permission is needed.

## Test coverage

| Environment | Checks |
| --- | --- |
| Brave on Windows | The installed extension passed local tests including a complete browser restart. A live check verified that a hidden category disappeared from both sidebar and homepage recommendations while other categories stayed visible. |
| Chrome and Edge on Windows | The unpacked extension passed local tests for browser restarts, sidebar category titles, autocomplete, scope, pause, changing cards, favorite exceptions, expiry, Undo, image selection and fallbacks. |
| Firefox on Windows | A temporary add-on passed local tests for keyboard autocomplete, persistence, sidebar and directory filtering, favorites and Undo with both timer durations. |
| WebKit on Windows | Popup, thumbnail and filtering tests passed with simulated extension APIs. Safari installation and permissions remain unverified. |

Twitch can change its page structure and public image URLs. If a listing slips through, [open an issue](https://github.com/liammon13/twitch-filter/issues/new) with the browser version and page type. Omit private account details.
