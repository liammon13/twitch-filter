# Twitch Filter 1.3.0

**[Download the extension ZIP](https://github.com/liammon13/twitch-filter/releases/download/v1.3.0/Twitch-Filter.zip)** · [Installation](../README.md#install-in-brave) · [Privacy](PRIVACY.md)

## What's new

Search for a category and its game cover appears next to the name. The Streamers tab shows public profile pictures next to suggestions, hidden channels and favorites. Images load only for rows in view. Initials keep the list usable when an image is unavailable.

Hide a game or channel in the sidebar, in Browse, or in both. Choose a day, a week or an indefinite hide. Star favorite channels to make exceptions and use **Undo** to reverse the last change while the popup is open.

![Category search](../docs/autocomplete.png) ![Hidden category](../docs/popup.png) ![Favorites](../docs/favorites.png)

*These examples use original sample art. Twitch supplies the pictures in the live popup.*

## Installation and permissions

Extract the ZIP and use **Load unpacked** in Brave, Chrome or Edge. Firefox can load the unsigned release temporarily. If you're upgrading, replace the files in the same folder and reload the extension. Refresh open Twitch tabs. Your saved filters, favorites and deadlines carry over.

- **Storage** keeps preferences, lists, deadlines and a short-lived cache of public avatar links in your browser profile.
- **Twitch website access** lets the extension read and filter Twitch listings. The popup can read public channel metadata from www.twitch.tv to find missing profile pictures. Requests for artwork omit cookies. No separate browsing history permission is needed.

## Test coverage

| Environment | Checks |
| --- | --- |
| Brave on Windows | The installed extension passed the local tests. Live checks verified real game covers for a League search, a saved streamer's public profile picture and reopening the popup. |
| Chrome and Edge on Windows | The unpacked extension passed local tests for autocomplete, scope, pause, changing cards, favorite exceptions, expiry, Undo, image selection and fallbacks. |
| Firefox on Windows | A temporary add-on passed local tests for keyboard autocomplete, persistence, sidebar and directory filtering, favorites and Undo with both timer durations. |
| WebKit on Windows | Popup, thumbnail and filtering tests passed with simulated extension APIs. Safari installation and permissions remain unverified. |

Twitch can change its page structure and public image URLs. If a listing slips through, [open an issue](https://github.com/liammon13/twitch-filter/issues/new) with the browser version and page type. Omit private account details.
