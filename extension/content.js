(() => {
  const { api, defaults, clean, key, matcher, onChange, activeState, nextExpiry, imageUrl } = StreamSieve;
  const hidden = "data-stream-sieve-hidden";
  const side = '.side-nav-card, .side-nav-card__link, [data-a-target="side-nav-card"], [data-test-selector="recommended-category"]';
  const game = '.game-card, [data-a-target="game-card"]';
  const preview = 'article, .preview-card, [data-a-target="preview-card"]';
  const result = '.search-result-card, [data-a-target="search-result-channel"]';
  const directory = '#directory-game-main-content [data-target="directory-container"]';
  const heading = '#directory-game-main-content h1';
  const card = [side, game, preview, result].join(", ");
  const watch = [card, directory, heading, `[${hidden}]`].join(", ");
  const channelLink = [
    'a[data-a-target="preview-card-channel-link"]',
    'a[data-a-target="preview-card-image-link"]',
    'a[data-test-selector="preview-card-avatar"]',
    'a.preview-card-channel-link',
    'a.preview-card-image-link'
  ].join(", ");
  const gameLink = [
    '[data-a-target="preview-card-game-link"]',
    '[data-test-selector="GameLink"]',
    'a[href^="/directory/category/"]',
    'a[href^="/directory/game/"]'
  ].join(", ");

  function label(element) {
    return clean(element?.getAttribute("title") || element?.textContent);
  }

  function loginOf(anchor) {
    if (!anchor?.href || anchor.origin !== location.origin) return "";
    return anchor.pathname.match(/^\/([a-z0-9_]{1,25})\/?$/i)?.[1] || "";
  }

  function sidebarGame(link, title) {
    if (link?.origin !== location.origin) return "";
    const path = link.pathname.match(/^\/directory\/(?:category|game)\/([^/]+)/i);
    if (!path) return "";
    if (title && !title.endsWith("...")) return title;
    // Collapsed rows may contain only a cover. Prefer the saved spelling
    // when the category URL uses hyphens in place of spaces or punctuation.
    let name;
    try { name = clean(decodeURIComponent(path[1])); } catch { return ""; }
    const slug = text => key(text).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    const id = slug(name);
    return (id && state.categories.find(item => slug(item) === id)) || clean(name.replaceAll("-", " "));
  }

  function readCard(root) {
    if (root.matches(side)) {
      const link = root.matches("a") ? root : root.querySelector("a[href]");
      const title = label(root.querySelector('[data-a-target="side-nav-title"]'));
      // On recommended game rows the second line is a genre. The first
      // line is the category, and there is no streamer to hide or favorite.
      const gameTitle = sidebarGame(link, title);
      if (gameTitle) return { area: "sidebar", category: gameTitle };
      const login = loginOf(link) || title;
      // Collapsed navigation exposes the game in a screen-reader label such as
      // "Live, Just Chatting". Preserve any further commas in the game's name.
      const status = label(link?.querySelector(":scope > p"));
      const metadata = root.querySelector(".side-nav-card__metadata");
      const category = label(metadata?.querySelector("p[title]") || metadata)
        || clean(status.match(/^[^,，、]+[,，、]\s*(.+)$/u)?.[1]);
      return { area: "sidebar", login, category };
    }

    if (root.matches(game)) {
      const title = root.querySelector('h2[title], h3[title], [data-a-target="tw-card-title"] [title]')
        || root.querySelector('[data-a-target="tw-card-title"]');
      return { area: "browse", category: label(title) };
    }

    const search = root.matches(result);
    const link = root.querySelector(channelLink) || (search && root.querySelector("a[href]"));
    // Twitch also uses articles for descriptions, announcements and other text.
    if (!link) return null;
    return { area: "browse", login: loginOf(link), category: label(root.querySelector(gameLink)) };
  }

  // Match the grid cell so the next item moves into its space. A sidebar
  // anchor can have the same class as the surrounding card when collapsed.
  function container(root) {
    return root.closest(".tw-tower > *") || root.closest(".side-nav-card:not(a)") || root;
  }

  function listings(roots = document.querySelectorAll(card)) {
    const items = new Map();
    for (const root of roots) {
      const node = container(root);
      if (items.has(node)) continue;
      const data = readCard(root);
      if (data) items.set(node, data);
    }
    return items;
  }

  // Category pages omit the game on individual cards. Keep only the branches
  // containing favorites, leaving the infinite-scroll trigger hidden as well.
  function showFavoritesOnly(grid, hide) {
    const favorites = new Set(state.favorites.map(key));
    const keep = new Set();
    const parents = new Set();
    for (const link of grid.querySelectorAll(channelLink)) {
      if (!favorites.has(key(loginOf(link)))) continue;
      const root = link.closest(preview);
      if (!root) continue;
      let node = container(root);
      if (!grid.contains(node)) continue;
      while (node !== grid && !keep.has(node)) {
        keep.add(node);
        parents.add(node.parentElement);
        node = node.parentElement;
      }
    }
    if (!keep.size) return hide(grid);
    for (const parent of parents) {
      for (const child of parent.children) {
        if (!keep.has(child)) hide(child);
      }
    }
  }

  // Read only the artwork already referenced by a listing. Never use a stream
  // preview, an external host, or URL parameters from the page as a picture.
  function collectImage(images, group, name, root) {
    const id = key(name);
    if (images[group][id] || !root) return;
    for (const img of root.querySelectorAll("img")) {
      if (img.closest('a[data-a-target="preview-card-image-link"], a.preview-card-image-link')) continue;
      if (root.id === "directory-game-main-content" && key(img.alt) !== id) continue;
      for (const src of [img.getAttribute("src"), img.currentSrc, img.getAttribute("data-src")]) {
        const url = src && imageUrl(group, src);
        if (url) {
          images[group][id] = url;
          return;
        }
      }
    }
  }

  function pageNames() {
    const categories = new Map();
    const streamers = new Map();
    const images = { categories: Object.create(null), streamers: Object.create(null) };
    const items = [...listings()];
    const categoryName = label(document.querySelector(heading));
    if (categoryName) {
      categories.set(key(categoryName), categoryName);
      collectImage(images, "categories", categoryName, document.getElementById("directory-game-main-content"));
    }
    const preferred = state.scope === "sidebar" ? "sidebar" : "browse";
    items.sort(([, a], [, b]) => Number(b.area === preferred) - Number(a.area === preferred));
    for (const [node, { category, login }] of items) {
      // Include channels behind a category filter so they can be starred.
      if (category) categories.set(key(category), category);
      if (login) {
        streamers.set(key(login), login);
        collectImage(images, "streamers", login, node);
      } else if (category) {
        collectImage(images, "categories", category, node);
      }
    }
    return { categories: [...categories.values()], streamers: [...streamers.values()], images };
  }

  let raw = defaults;
  let state = defaults;
  let favoritesGrid = null;
  let expiryTimer;
  let expiresAt = 0;
  let timer;
  const dirty = new Set();
  function refresh(full = true) {
    clearTimeout(timer);
    timer = undefined;
    const active = state.enabled && (state.categories.length || state.streamers.length);
    const matches = matcher(state);
    const grid = document.querySelector(directory);
    const category = grid && label(document.querySelector(heading));
    const blocked = category && matches({ area: "browse", category });
    const exceptions = blocked && state.favorites.length ? grid : null;
    // Reconcile all old marks when Twitch reuses a grid for another game.
    if (exceptions !== favoritesGrid) full = true;
    favoritesGrid = exceptions;
    let updateGrid = full;
    const stale = full ? new Set(document.querySelectorAll(`[${hidden}]`)) : new Set();
    const roots = [];
    if (!full) {
      for (const cell of dirty) {
        if (!cell.isConnected) continue;
        if (favoritesGrid?.contains(cell)) {
          updateGrid = true;
          continue;
        }
        if (cell.hasAttribute(hidden)) stale.add(cell);
        const root = cell.matches(card) ? cell : cell.querySelector(card);
        if (root) roots.push(root);
      }
      if (grid?.hasAttribute(hidden) && (!favoritesGrid || updateGrid)) stale.add(grid);
    }
    dirty.clear();
    if (active) {
      const hide = node => {
        if (!stale.delete(node)) node.setAttribute(hidden, "");
      };
      if (favoritesGrid && updateGrid) {
        if (!full) {
          for (const node of grid.querySelectorAll(`[${hidden}]`)) stale.add(node);
        }
        showFavoritesOnly(grid, hide);
      } else if (blocked && !favoritesGrid) {
        hide(grid);
      }
      for (const [node, data] of listings(full ? undefined : roots)) {
        if (!favoritesGrid?.contains(node) && matches(data)) hide(node);
      }
    }
    for (const node of stale) node.removeAttribute(hidden);
    if (!full) return;
    if (!active) observer.disconnect();
    else observer.observe(document.documentElement, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ["href", "title", "data-a-target", "data-test-selector", "data-target"]
    });
  }

  // Only re-read changed cells. A chat message or a viewer count update
  // mustn't force a scan of hundreds of unrelated listings.
  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      const target = change.target.nodeType === 1 ? change.target : change.target.parentElement;
      const parent = target?.closest(watch);
      if (parent) dirty.add(container(parent));
      for (const node of change.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(watch)) dirty.add(container(node));
        for (const child of node.querySelectorAll(watch)) dirty.add(container(child));
      }
    }
    if (dirty.size && timer === undefined) timer = setTimeout(() => refresh(false), 50);
  });
  api.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type === "stream-sieve-listings") reply(pageNames());
  });
  // Timeouts can be throttled while a tab is asleep. Always derive filters
  // from wall-clock deadlines, even when the popup is closed.
  function applyFilters() {
    clearTimeout(expiryTimer);
    const now = Date.now();
    state = activeState(raw, now);
    expiresAt = nextExpiry(raw, now);
    if (expiresAt) expiryTimer = setTimeout(applyFilters, Math.min(expiresAt - now, 2147483647));
    refresh();
  }
  function wake() {
    if (expiresAt && Date.now() >= expiresAt) applyFilters();
  }
  async function load() {
    raw = await api.storage.local.get(defaults);
    applyFilters();
  }
  onChange(patch => {
    raw = { ...raw, ...patch };
    applyFilters();
  });
  window.addEventListener("focus", wake);
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("pageshow", event => {
    if (event.persisted) load();
  });
  load();
})();
