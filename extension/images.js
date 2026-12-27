// Only the popup fetches artwork. Filtering and matching work without a network.
StreamSieve.pictures = (() => {
  const { api, imageUrl, key } = StreamSieve;
  const pictures = new Map();
  const profiles = new Map();
  const pending = new WeakMap();
  let saved = new Set();
  let cache = new Map();
  const request = url => fetch(url, {
    credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
    signal: AbortSignal.timeout(6000)
  });

  // Twitch puts the public avatar in the channel page's social preview tags.
  // Read only the beginning of the response. Never inject the page into the popup.
  async function lookup(login) {
    if (!/^[a-z0-9_]{1,25}$/.test(login)) return "";
    const response = await request("https://www.twitch.tv/" + login);
    if (!response.ok || !response.body) return "";
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let head = "";
    try {
      while (head.length < 32768) {
        const { value, done } = await reader.read();
        if (done) break;
        head += decoder.decode(value, { stream: true });
        for (const [tag] of head.matchAll(/<meta\s[^>]*>/gi)) {
          if (!/\b(?:property|name)=["'](?:og|twitter):image["']/i.test(tag)) continue;
          const src = tag.match(/\bcontent=["']([^"']+)["']/i)?.[1];
          const url = imageUrl("streamers", src);
          if (url) return url;
        }
        if (/<\/head>/i.test(head)) break;
      }
      return "";
    } finally {
      reader.cancel().catch(() => {});
    }
  }

  function persist() {
    api.storage.local.set({ avatarCache: Object.fromEntries(cache) }).catch(() => {});
  }

  function reset(state) {
    observer.disconnect();
    saved = new Set([...state.streamers, ...state.favorites].map(key));
    const size = cache.size;
    for (const [id, entry] of cache) {
      if (!saved.has(id) || entry.until <= Date.now()) cache.delete(id);
    }
    if (size !== cache.size) persist();
  }

  async function source(group, name, pageUrl) {
    const id = key(name);
    const current = imageUrl(group, pageUrl);
    if (group === "categories") {
      return current || "https://static-cdn.jtvnw.net/ttv-boxart/" + encodeURIComponent(name) + "-52x72.jpg";
    }
    const cached = imageUrl(group, cache.get(id)?.url);
    if (current) profiles.set(id, Promise.resolve(current));
    if (!current && cached) return cached;
    if (!profiles.has(id)) profiles.set(id, lookup(id).catch(() => ""));
    const url = await profiles.get(id);
    if (url && saved.has(id) && cached !== url) {
      cache.set(id, { url, until: Date.now() + 86400000 });
      persist();
    }
    return url;
  }

  async function download(url) {
    const response = await request(url);
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) return "";
    // Object URLs are scoped to this popup and released when it closes.
    return URL.createObjectURL(await response.blob());
  }

  async function load(tile) {
    const { group, name, pageUrl } = pending.get(tile);
    const url = await source(group, name, pageUrl);
    if (!url || !tile.isConnected) return;
    if (!pictures.has(url)) pictures.set(url, download(url).catch(() => ""));
    const src = await pictures.get(url);
    if (!src || !tile.isConnected) return;
    const img = new Image();
    img.alt = "";
    img.src = src;
    await img.decode();
    if (tile.isConnected) tile.replaceChildren(img);
  }

  // Wait for scrolling or typing to settle. Skip offscreen rows and any
  // suggestion that has already been replaced by the next search.
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const item = pending.get(target);
      clearTimeout(item.timer);
      if (!isIntersecting) continue;
      item.timer = setTimeout(() => {
        observer.unobserve(target);
        if (target.isConnected) load(target).catch(() => {}); // Keep initials on failure.
      }, 100);
    }
  }, { root: document.getElementById("results") });

  function tile(group, name, pageImages) {
    const avatar = group === "streamers";
    const el = document.createElement("span");
    el.className = avatar ? "thumbnail avatar" : "thumbnail";
    el.setAttribute("aria-hidden", "true");
    const id = key(name);
    const hue = [...id].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 0);
    el.style.setProperty("--hue", hue);
    el.textContent = name.split(/\s+/).slice(0, avatar ? 1 : 2)
      .map(word => [...word][0]).join("").toUpperCase();
    pending.set(el, { group, name, pageUrl: pageImages?.[group]?.[id] });
    observer.observe(el);
    return el;
  }

  return { tile, reset, restore(entries) { cache = new Map(Object.entries(entries)); } };
})();
