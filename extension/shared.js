// Classic scripts work in both the extension popup and the isolated content world.
globalThis.StreamSieve = (() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const defaults = {
    enabled: true, scope: "both", categories: [], streamers: [], favorites: [], expires: {}
  };
  const clean = text => String(text ?? "").normalize("NFKC").trim().replace(/\s+/gu, " ");
  const key = text => clean(text).toLowerCase();

  function imageUrl(group, value) {
    if (typeof value !== "string" || !value) return "";
    try {
      const url = new URL(value);
      const prefix = group === "categories" ? "/ttv-boxart/" : "/jtv_user_pictures/";
      if (url.origin !== "https://static-cdn.jtvnw.net" || url.username || url.password ||
          !url.pathname.startsWith(prefix)) return "";
      return url.origin + url.pathname;
    } catch {
      return "";
    }
  }

  function channel(value) {
    const name = clean(value).replace(/^@/, "");
    const link = name.match(/^(?:https?:\/\/)?(?:www\.)?twitch\.tv\/([\w]+)\/?(?:[?#].*)?$/i);
    const login = link ? link[1] : name;
    return /^[a-z0-9_]{1,25}$/i.test(login) ? login : "";
  }

  function parse(group, value) {
    if (group === "streamers") return channel(value);
    const name = clean(value);
    return name.length <= 120 && !/^(?:https?:\/\/|(?:www\.)?twitch\.tv\/)/i.test(name) ? name : "";
  }

  // Keep the 1.1 name arrays intact. An absent expiry means "until I show it".
  const expiryId = (group, name) => group + ":" + key(name);

  function activeState(state, now = Date.now()) {
    const expires = {};
    function keep(group) {
      return state[group].filter(name => {
        const id = expiryId(group, name);
        const until = state.expires[id];
        if (until == null) return true;
        if (until <= now) return false;
        expires[id] = until;
        return true;
      });
    }
    return { ...state, categories: keep("categories"), streamers: keep("streamers"), expires };
  }

  function nextExpiry(state, now = Date.now()) {
    let first = 0;
    for (const until of Object.values(state.expires)) {
      if (until > now && (!first || until < first)) first = until;
    }
    return first;
  }

  function matcher(state) {
    const categories = new Set(state.categories.map(key));
    const streamers = new Set(state.streamers.map(key));
    const favorites = new Set(state.favorites.map(key));
    return ({area, category, login}) =>
      state.enabled && (state.scope === "both" || state.scope === area) &&
      !(login && favorites.has(key(login))) &&
      ((login && streamers.has(key(login))) || (category && categories.has(key(category))));
  }

  function onChange(callback) {
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      const patch = {};
      for (const field of Object.keys(defaults)) {
        if (changes[field]) patch[field] = changes[field].newValue ?? defaults[field];
      }
      if (Object.keys(patch).length) callback(patch);
    });
  }

  return { api, defaults, clean, key, parse, imageUrl, expiryId, activeState, nextExpiry, matcher, onChange };
})();
