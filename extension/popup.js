(() => {
  const { api, defaults, key, parse, activeState, expiryId, nextExpiry, pictures } = StreamSieve;
  const $ = selector => document.querySelector(selector);
  const entry = $("#entry");
  const duration = $("#duration");
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const scope = [...document.querySelectorAll('[name="scope"]')];
  const options = {
    categories: {
      input: "Search games or categories",
      hint: "Start typing a name like League to see matching categories.",
      error: "Enter the category name as it appears on Twitch."
    },
    streamers: {
      input: "Username or channel link",
      hint: "Enter a username or channel link. Star a streamer to keep them visible in hidden games.",
      error: "Use a Twitch username, @name or channel link."
    }
  };
  let state = defaults;
  let group = "categories";
  let suggestions = { categories: [], streamers: [] };
  let matches = [];
  let selected = -1;
  let lastEdit = null;
  let expiryTimer;

  // Keep the original Twitch spelling for the filter. Only the search index
  // ignores accents and punctuation, e.g. "counter strike" or "pokemon".
  const searchKey = value => key(value).normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[\p{P}\p{S}\s]+/gu, " ").trim();
  const aliases = new Map([
    ["lol", "League of Legends"], ["wow", "World of Warcraft"],
    ["cs2", "Counter-Strike"], ["csgo", "Counter-Strike"],
    ["gta", "Grand Theft Auto"], ["gta 5", "Grand Theft Auto V"],
    ["gta 6", "Grand Theft Auto VI"], ["cod", "Call of Duty"],
    ["tft", "Teamfight Tactics"], ["poe", "Path of Exile"]
  ]);
  const catalog = new Map();
  function indexCategories(names) {
    for (const name of names) catalog.set(key(name), { name, title: searchKey(name) });
  }
  indexCategories(StreamSieve.categories);

  function findCategories(query, hidden) {
    const term = searchKey(aliases.get(query) || query);
    if (!term || hidden.has(query)) return [];
    const hits = [];
    for (const [id, { name, title }] of catalog) {
      if (hidden.has(id)) continue;
      const index = title.indexOf(term);
      if (index === -1) continue;
      const rank = id === query ? 0 : title === term ? 1 : index === 0 ? 2 :
        title[index - 1] === " " ? 3 : 4;
      hits.push({ name, rank });
    }
    return hits.sort((a, b) => a.rank - b.rank).slice(0, 10).map(hit => hit.name);
  }

  function highlight(index) {
    const choices = $("#choices").children;
    if (choices[selected]) choices[selected].setAttribute("aria-selected", "false");
    selected = index;
    const current = choices[index];
    if (!current) {
      entry.removeAttribute("aria-activedescendant");
      return;
    }
    current.setAttribute("aria-selected", "true");
    entry.setAttribute("aria-activedescendant", current.id);
    current.scrollIntoView({ block: "nearest" });
  }

  function renderMatches(names) {
    const previous = matches[selected];
    matches = names;
    $("#matches").hidden = !names.length;
    $("#choices").replaceChildren(...names.map((name, i) => {
      const item = $("#choice").content.firstElementChild.cloneNode(true);
      item.id = "choice-" + i;
      item.setAttribute("aria-selected", "false");
      item.querySelector(".name").textContent = name;
      item.prepend(pictures.tile(group, name, suggestions.images));
      item.title = name;
      item.addEventListener("click", () => edit(name, "hide"));
      return item;
    }));
    highlight(names.length ? Math.max(0, names.indexOf(previous)) : -1);
    entry.setAttribute("aria-describedby", names.length ? "error keys" : "error");
    if (group === "categories") entry.setAttribute("aria-expanded", String(!!names.length));
  }

  function displayDeadline(time, until) {
    const remaining = until - Date.now();
    const [unit, ms] = remaining > 86400000 ? ["d", 86400000] :
      remaining > 3600000 ? ["h", 3600000] : ["m", 60000];
    time.textContent = Math.max(1, Math.ceil(remaining / ms)) + unit + " left";
    time.dateTime = new Date(until).toISOString();
    time.title = "Hidden until " + new Date(until).toLocaleString();
    time.hidden = false;
  }

  function row(name, kind) {
    const item = $("#row").content.firstElementChild.cloneNode(true);
    const favorite = kind === "favorite";
    const hidden = kind === "hidden";
    const button = item.querySelector(".toggle");
    const star = item.querySelector(".star");
    const title = item.querySelector(".name");
    title.textContent = name;
    title.title = name;
    item.prepend(pictures.tile(group, name, suggestions.images));
    if (group === "streamers") {
      star.hidden = false;
      star.title = favorite ? `Remove ${name} from favorites` : `Always show ${name}`;
      star.setAttribute("aria-label", star.title);
      star.setAttribute("aria-pressed", String(favorite));
      star.addEventListener("click", () => edit(name, favorite ? "unstar" : "star"));
    } else {
      star.remove();
    }
    const until = state.expires[expiryId(group, name)];
    if (hidden && until) displayDeadline(item.querySelector("time"), until);
    const action = favorite ? "Unstar" : hidden ? "Show" : "Hide";
    button.setAttribute("aria-label", `${action} ${name}`);
    button.querySelector("span").textContent = action;
    if (favorite) button.querySelector("svg").remove();
    else button.querySelector("use").setAttribute("href", hidden ? "#eye" : "#crossed");
    button.addEventListener("click", () => edit(name, action.toLowerCase()));
    return item;
  }

  function renderLists() {
    pictures.reset(state);
    const query = group === "categories" ? key(entry.value) : key(parse(group, entry.value) || entry.value).replace(/^@/, "");
    const searching = group === "categories" && query !== "";
    const hidden = new Set(state[group].map(key));
    const stars = group === "streamers" ? state.favorites : [];
    const favorites = stars.filter(name => key(name).includes(query));
    const starred = new Set(stars.map(key));
    const saved = state[group].filter(name => key(name).includes(query));
    const available = searching ? [] : suggestions[group].filter(name =>
      !hidden.has(key(name)) && !starred.has(key(name)) && key(name).includes(query));
    renderMatches(searching ? findCategories(query, hidden) : []);
    $("#add-favorite").hidden = group !== "streamers" || starred.has(query);
    $("#favorites").hidden = !favorites.length;
    $("#saved").hidden = !saved.length;
    $("#suggested").hidden = !available.length;
    $("#favorites ul").replaceChildren(...favorites.map(name => row(name, "favorite")));
    $("#saved ul").replaceChildren(...saved.map(name => row(name, "hidden")));
    $("#suggested ul").replaceChildren(...available.map(name => row(name, "suggestion")));
    $("#empty").hidden = !!(favorites.length || saved.length || available.length || matches.length);
    $("#empty h2").textContent = query ? "No matches" : group === "streamers" ? "No saved streamers" : "No hidden categories";
    $("#empty p").textContent = query
      ? group === "streamers" ? "Choose Favorite to always show this channel, or Hide to filter it." : "You can still hide an exact name by pressing Enter."
      : options[group].hint;
  }

  function render() {
    $("#enabled").checked = state.enabled;
    const area = { sidebar: "Sidebar only", browse: "Browse only", both: "Active" };
    $("#status").textContent = state.enabled ? area[state.scope] : "Paused";
    scope.forEach(input => { input.checked = input.value === state.scope; });
    for (const tab of tabs) {
      tab.setAttribute("aria-selected", String(tab.id === group));
      tab.tabIndex = tab.id === group ? 0 : -1;
      tab.querySelector(".count").textContent = state[tab.id].length + (tab.id === "streamers" ? state.favorites.length : 0);
    }
    $("#panel").setAttribute("aria-labelledby", group);
    entry.placeholder = options[group].input;
    entry.setAttribute("aria-label", options[group].input);
    if (group === "categories") {
      entry.setAttribute("role", "combobox");
      entry.setAttribute("aria-autocomplete", "list");
      entry.setAttribute("aria-controls", "choices");
    } else {
      for (const attr of ["role", "aria-autocomplete", "aria-controls", "aria-expanded"]) {
        entry.removeAttribute(attr);
      }
    }
    renderLists();
    scheduleExpiry();
  }

  function reset() {
    entry.value = "";
    $("#error").textContent = "";
    $("#results").scrollTop = 0;
    duration.value = "0";
    duration.classList.remove("timed");
  }

  async function save(patch, clearEntry = false) {
    try {
      await api.storage.local.set(patch);
      state = { ...state, ...patch };
      if (clearEntry) reset();
      return true;
    } catch {
      $("#error").textContent = "Couldn’t save changes. Reopen the popup and try again.";
      return false;
    } finally {
      render();
    }
  }

  // Keep the name arrays and deadlines together. Dropping only a deadline
  // would turn an expired filter into a permanent one.
  function lists({ categories, streamers, favorites, expires }) {
    return { categories, streamers, favorites, expires };
  }

  function feedback(edit) {
    lastEdit = edit;
    $("#feedback").hidden = !edit;
    $("#feedback span").textContent = edit?.message || "";
    $("#feedback span").title = edit?.message || "";
    $("#notice").textContent = edit ? edit.message + ". Undo available." : "";
  }

  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    const now = Date.now();
    const deadline = nextExpiry(state, now);
    const undoLimit = lastEdit?.until;
    if (deadline || undoLimit) {
      const next = Math.min(deadline || Infinity, undoLimit || Infinity);
      expiryTimer = setTimeout(refreshDeadlines, Math.min(60000, Math.max(0, next - now)));
    }
  }

  async function refreshDeadlines() {
    const now = Date.now();
    if (lastEdit?.until && lastEdit.until <= now) feedback(null);
    const current = activeState(state, now);
    if (Object.keys(current.expires).length !== Object.keys(state.expires).length) {
      state = current;
      await save(lists(state));
    } else {
      for (const time of document.querySelectorAll("time[datetime]")) {
        displayDeadline(time, Date.parse(time.dateTime));
      }
      scheduleExpiry();
    }
  }

  async function edit(value, action) {
    const parsed = parse(group, value);
    const same = item => key(item) === key(parsed);
    const current = activeState(state);
    const existing = current[group].find(same);
    const favorite = group === "streamers" && current.favorites.find(same);
    const name = existing || favorite || suggestions[group].find(same) || parsed;
    let error = "";
    if (!parsed) error = action === "star" ? "Enter a Twitch username or star a streamer below." : options[group].error;
    else if (action === "hide" && existing) error = `${name} is already on your hidden list.`;
    else if (action === "hide" && favorite) error = `Unstar ${name} before hiding them.`;
    if (error) {
      $("#error").textContent = error;
      entry.focus();
      entry.select();
      return;
    }
    const id = expiryId(group, name);
    const next = lists(current);
    next.expires = { ...current.expires };
    delete next.expires[id];
    next[group] = current[group].filter(item => !same(item));
    let message;
    if (action === "hide") {
      const hours = Number(duration.value);
      next[group] = [name, ...next[group]];
      if (hours) next.expires[id] = Date.now() + hours * 3600000;
      message = hours ? `Hidden for ${duration.selectedOptions[0].textContent} · ${name}` : `Hidden · ${name}`;
    } else if (action === "star") {
      next.favorites = [name, ...current.favorites.filter(item => !same(item))];
      message = `Always showing ${name}`;
    } else if (action === "unstar") {
      next.favorites = current.favorites.filter(item => !same(item));
      message = `Removed ${name} from favorites`;
    } else {
      message = `Removed filter · ${name}`;
    }
    if (await save(next, true)) {
      feedback({ before: lists(current), message, until: next.expires[id] || current.expires[id] });
      scheduleExpiry();
      entry.focus();
    }
  }

  $("#undo").addEventListener("click", async () => {
    if (!lastEdit) return;
    // Restore the original deadline, never a fresh 24 hours or seven days.
    if (await save(lists(activeState(lastEdit.before)), true)) {
      feedback(null);
      scheduleExpiry();
      $("#notice").textContent = "Last change undone.";
      entry.focus();
    }
  });
  $("#add-favorite").addEventListener("click", () => edit(entry.value, "star"));
  duration.addEventListener("change", () => duration.classList.toggle("timed", duration.value !== "0"));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshDeadlines();
  });

  function selectTab(tab) {
    group = tab.id;
    reset();
    render();
    tab.focus();
    save({ lastTab: group });
  }

  tabs.forEach(tab => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "Home") selectTab(tabs[0]);
      else if (event.key === "End") selectTab(tabs[1]);
      else selectTab(tabs.find(other => other !== tab));
    });
  });
  $("form").addEventListener("submit", event => {
    event.preventDefault();
    edit(matches[selected] ?? entry.value, "hide");
  });
  entry.addEventListener("keydown", event => {
    if (event.isComposing || !matches.length) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      highlight(-1);
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const start = selected === -1 && step < 0 ? 0 : selected;
    highlight((start + step + matches.length) % matches.length);
  });
  entry.addEventListener("input", () => {
    selected = -1;
    $("#error").textContent = "";
    $("#results").scrollTop = 0;
    renderLists();
  });
  $("#enabled").addEventListener("change", event => save({ enabled: event.target.checked }));
  scope.forEach(input => input.addEventListener("change", () => save({ scope: input.value })));

  async function getSuggestions() {
    try {
      // Reading the active tab's ID doesn't require browsing-history access.
      const [tab] = await api.tabs.query({ currentWindow: true, active: true });
      const names = await api.tabs.sendMessage(tab.id, { type: "stream-sieve-listings" });
      if (names) {
        suggestions = names;
        indexCategories(names.categories);
      }
    } catch {
      // A non-Twitch tab has no content script. Manual entry still works.
    }
  }

  async function start() {
    const page = getSuggestions();
    document.body.inert = true;
    try {
      const { avatarCache, ...settings } = await api.storage.local.get({ ...defaults, lastTab: group, avatarCache: {} });
      pictures.restore(avatarCache);
      state = settings;
      group = state.lastTab;
      await refreshDeadlines();
      document.body.inert = false;
      render();
      await page;
      renderLists();
    } catch {
      $("#error").textContent = "Couldn’t load your filters. Try reopening the popup.";
    }
  }
  start();
})();
