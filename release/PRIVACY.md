# Twitch Filter privacy notice

This notice covers version 1.3.3 of the browser extension.

## What stays in your browser

Twitch Filter reads category names, channel names and listing links on Twitch to hide listings you have chosen to filter. When you open the toolbar popup, it reads suggestions and image links from the active Twitch tab. Search runs locally against those suggestions and a built-in category list. The extension does not send your raw keystrokes or search history anywhere.

Local browser storage holds hidden names, temporary filter deadlines, favorites, filtering area, pause setting and last selected tab. It can also keep public avatar URLs for saved channels for up to 24 hours before refreshing them the next time they are needed. The previous filter list for Undo stays in memory while the popup is open.

To match featured previews, the extension reads channel names in Twitch preview image URLs and remembers games shown on that page in memory. It uses Twitch's Next control to skip a blocked feature. Twitch can process that action as normal carousel navigation.

## How pictures load

For rows in view, the popup requests game covers and avatars from Twitch’s image host, `static-cdn.jtvnw.net`. It prefers image addresses already on the Twitch page. If a profile picture is missing, it can read the start of the streamer’s public page at `www.twitch.tv` to find the image. No scripts from those pages run in the popup.

These requests omit cookies and the referring page. Twitch can receive your IP address, browser request information, image identifiers, and the category or channel names used in those URLs. Images of suggested categories can reveal what names matched your search. The extension never includes whether you hid or starred an item in an image request. If an image fails to load, the popup displays initials. Filtering works without images.

There is no developer server, analytics, browser sync or separate account. Twitch Filter makes no changes to your Twitch account.

## Your controls

Anyone using the same browser profile can see the saved filters. Choose **Show** to delete a filter or **Unstar** to remove a favorite. The extension drops cached avatar links for removed channels. Temporary filters stop applying at their deadlines. The popup clears expired entries from storage when open or next opened. Pausing filtering keeps your saved list. Removing Twitch Filter clears its local extension storage.
